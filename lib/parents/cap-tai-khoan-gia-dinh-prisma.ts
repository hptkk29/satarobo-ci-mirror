import "server-only";
import bcrypt from "bcryptjs";
import { createHash, createHmac, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { phoneVariants } from "@/lib/phone";
import { logUserAudit } from "@/lib/audit/log";
import { getSigningSecret } from "@/lib/security/signing-key";
import { giaiMaBiMat, maHoaBiMat } from "@/lib/security/hop-bi-mat";
import { GIA_DINH_TK_KEY, GIA_DINH_TK_PHIEN_BAN } from "@/lib/legal/gia-dinh-tai-khoan-content";
import { gopIpChoGioiHan } from "@/lib/disc/phone-key";
import {
  HAN_LIEN_KET_XAC_NHAN_PHUT,
  TRAN_THU_MOI_EMAIL_MOI_NGAY,
  TRAN_TOAN_CUC_MOI_NGAY,
  TRAN_XAC_NHAN_MOI_IP_MOI_GIO,
  TRAN_YEU_CAU_MOI_IP_MOI_GIO,
  sinhMatKhauKhoiTao,
  type CapDeps,
  type YeuCauDaTieu,
} from "./cap-tai-khoan-gia-dinh";
import { ghiVeMatKhauKhoiTao } from "./mat-khau-khoi-tao";
import { tienToTimVe } from "./mat-khau-khoi-tao-luat";
import { cauHinhGuiTaiKhoanGiaDinh, guiThuDaCoTaiKhoan, guiThuMatKhauTaiKhoan, guiThuXacNhanTaiKhoan } from "./thu-cap-tai-khoan";

/**
 * Nối `cap-tai-khoan-gia-dinh.ts` (thuần) với DB + giới hạn + thư thật. `db` trần có chủ đích: tra/tạo `User` theo định danh công khai TRƯỚC khi có phiên
 * (cùng cách `tu-dang-ky-prisma.ts`, `provision.ts`). Bảng ghi: `User`, `SitePolicyAcceptance`, `VerificationToken` (phương án B — không migration).
 *
 * Yêu cầu chờ xác nhận = MỘT dòng `VerificationToken`:
 *   · `identifier` = `fa-req:<khoá HMAC của cặp (SĐT,email)>:<phong bì AES-256-GCM chứa SĐT/email/đồng ý>` — khoá HMAC cho phép TÌM + THAY yêu cầu cũ
 *     của đúng cặp mà không cần giải mã; phong bì giữ PII đã mã hoá (AAD = khoá cặp ⇒ chép sang dòng khác thì không giải được);
 *   · `token` = sha256(token thô trong liên kết) — unique; token thô KHÔNG bao giờ lưu;
 *   · `expires` = hạn liên kết (60 phút). Tiêu = `deleteMany` count = 1 (một lượt thắng).
 */

const TIEN_TO_YEU_CAU = "fa-req:";
const MUC_DICH_PHONG_BI = "fa.yeu-cau";
const MOT_NGAY_MS = 24 * 60 * 60_000;
const MOT_GIO_MS = 60 * 60_000;

const sha256 = (s: string): string => createHash("sha256").update(s).digest("hex");
const hmac = (nhan: string, giaTri: string): string => createHmac("sha256", getSigningSecret()).update(`${nhan}|${giaTri}`).digest("hex");
const khoaCap = (phone: string, email: string): string => hmac("fa-req", `${phone}|${email}`);
/** Khoá giới hạn tần suất: băm HMAC, không đưa SĐT/email thô vào Redis. */
const khoaGioiHan = (nhan: string, giaTri: string): string => hmac(nhan, giaTri).slice(0, 32);

type Client = Prisma.TransactionClient;
const dbThuong = (): Client => db as unknown as Client;

/** Cầu chì toàn cục (thư/ngày) — env CHỈ được HẠ, không nâng quá `TRAN_TOAN_CUC_MOI_NGAY`. */
export function tranToanCucTaiKhoanGiaDinh(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.FA_TAI_KHOAN_TRAN_NGAY);
  return Number.isInteger(n) && n > 0 ? Math.min(n, TRAN_TOAN_CUC_MOI_NGAY) : TRAN_TOAN_CUC_MOI_NGAY;
}

type NoiDungPhongBi = { p: string; e: string; c: number; i: string | null; v: string };

/** Giải phong bì trong `identifier` của yêu cầu chờ; sai khuôn / sai khoá / sai AAD ⇒ null. KHÔNG ghi gì. */
function giaiPhongBi(identifier: string): NoiDungPhongBi | null {
  const rest = identifier.slice(TIEN_TO_YEU_CAU.length);
  const i = rest.indexOf(":");
  if (i !== 64) return null;
  const khoa = rest.slice(0, i);
  let nd: NoiDungPhongBi;
  try {
    nd = JSON.parse(giaiMaBiMat(rest.slice(i + 1), { cacKhoaGoc: [getSigningSecret()], mucDich: MUC_DICH_PHONG_BI, nguCanh: khoa })) as NoiDungPhongBi;
  } catch {
    return null;
  }
  if (typeof nd.p !== "string" || typeof nd.e !== "string" || typeof nd.c !== "number" || typeof nd.v !== "string") return null;
  if (khoaCap(nd.p, nd.e) !== khoa) return null;
  return nd;
}

export const khoYeuCauThat = {
  /** L5-2 — XEM (không tiêu, không xoá) yêu cầu chờ để trang xác nhận hiện 4 số cuối SĐT. Hết hạn / không có ⇒ null. */
  async xemYeuCau(token: string, now: Date = new Date()): Promise<{ phone: string } | null> {
    const dong = await dbThuong().verificationToken.findUnique({ where: { token: sha256(token) } });
    if (!dong || !dong.identifier.startsWith(TIEN_TO_YEU_CAU) || dong.expires.getTime() <= now.getTime()) return null;
    const nd = giaiPhongBi(dong.identifier);
    return nd ? { phone: nd.p } : null;
  },

  async datYeuCau(y: { phone: string; email: string; consentAt: Date; consentIp: string | null }, now: Date = new Date()): Promise<{ token: string }> {
    const khoa = khoaCap(y.phone, y.email);
    const phongBi = maHoaBiMat(JSON.stringify({ p: y.phone, e: y.email, c: y.consentAt.getTime(), i: y.consentIp, v: GIA_DINH_TK_PHIEN_BAN } satisfies NoiDungPhongBi), {
      khoaGoc: getSigningSecret(),
      mucDich: MUC_DICH_PHONG_BI,
      nguCanh: khoa,
    });
    const token = randomBytes(32).toString("base64url");
    const c = dbThuong();
    // Dọn cơ hội: dòng yêu cầu đã hết hạn (không ai mở) không được nằm lại — chúng mang PII mã hoá.
    await c.verificationToken.deleteMany({ where: { identifier: { startsWith: TIEN_TO_YEU_CAU }, expires: { lt: now } } });
    // Thay yêu cầu cũ của ĐÚNG cặp này (token cũ chết).
    await c.verificationToken.deleteMany({ where: { identifier: { startsWith: `${TIEN_TO_YEU_CAU}${khoa}:` } } });
    await c.verificationToken.create({
      data: {
        identifier: `${TIEN_TO_YEU_CAU}${khoa}:${phongBi}`,
        token: sha256(token),
        expires: new Date(now.getTime() + HAN_LIEN_KET_XAC_NHAN_PHUT * 60_000),
      },
    });
    return { token };
  },

  async huyYeuCau(token: string): Promise<void> {
    await dbThuong().verificationToken.deleteMany({ where: { token: sha256(token), identifier: { startsWith: TIEN_TO_YEU_CAU } } });
  },

  async tieuYeuCau(token: string, now: Date = new Date()): Promise<YeuCauDaTieu | null> {
    const c = dbThuong();
    const tokenHash = sha256(token);
    const dong = await c.verificationToken.findUnique({ where: { token: tokenHash } });
    if (!dong || !dong.identifier.startsWith(TIEN_TO_YEU_CAU)) return null;
    // Hết hạn: xoá luôn (không để PII mã hoá nằm lại) rồi coi như không có.
    if (dong.expires.getTime() <= now.getTime()) {
      await c.verificationToken.deleteMany({ where: { token: tokenHash, identifier: dong.identifier } });
      return null;
    }
    const nd = giaiPhongBi(dong.identifier);
    if (!nd) return null;
    // CAS: hai lượt bấm cùng lúc ⇒ đúng MỘT lượt xoá được dòng này.
    const xoa = await c.verificationToken.deleteMany({ where: { token: tokenHash, identifier: dong.identifier } });
    if (xoa.count !== 1) return null;
    return { phone: nd.p, email: nd.e, consentAt: new Date(nd.c), consentIp: nd.i ?? null, consentVersion: nd.v };
  },
};

export async function timTheoSdt(phone: string) {
  // MỌI dạng SĐT (84…/0…); KHÔNG lọc `deletedAt` (bản ghi xoá mềm vẫn giữ unique ⇒ tính là CÓ).
  const u = await db.user.findFirst({ where: { phone: { in: phoneVariants(phone) } }, orderBy: { createdAt: "asc" }, select: { id: true, email: true, emailVerified: true } });
  return u ? { id: u.id, emailChuan: u.email ? u.email.trim().toLowerCase() : null, emailDaXacMinh: u.emailVerified !== null } : null;
}

async function timTheoEmail(email: string) {
  const u = await db.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, orderBy: { createdAt: "asc" }, select: { id: true, email: true, emailVerified: true } });
  return u ? { id: u.id, emailChuan: u.email ? u.email.trim().toLowerCase() : null, emailDaXacMinh: u.emailVerified !== null } : null;
}

export function taoCapDeps(opts: { ip: string | null; now?: Date }): CapDeps {
  const now = opts.now ?? new Date();
  const ip = gopIpChoGioiHan(opts.ip ?? "unknown");
  return {
    now,
    cauHinhGuiDuoc: () => cauHinhGuiTaiKhoanGiaDinh(),
    choPhepTheoIp: async (loai) =>
      (
        await rateLimit({
          key: `fa:${loai}:ip:${ip}`,
          max: loai === "yeu-cau" ? TRAN_YEU_CAU_MOI_IP_MOI_GIO : TRAN_XAC_NHAN_MOI_IP_MOI_GIO,
          windowMs: MOT_GIO_MS,
        })
      ).success,
    choPhepGui: async ({ phone, email }) => {
      // F-C (W6b) — gọi ĐÚNG MỘT LẦN, ngay trước khi gửi, theo thứ tự CÓ DỪNG: cooldown cặp → email/ngày → toàn cục. Một cổng từ chối thì các cổng SAU
      // KHÔNG bị tiêu (trước đây cả bốn luôn bị tiêu ⇒ kẻ gõ số/email người khác đốt hạn mức của họ).
      // Không còn trần theo SĐT: số do KẺ GỌI gõ nên kẻ chiếm đốt được hạn mức của chủ số thật (khoá chủ số 24 giờ); mức bơm thư đã bị chặn bởi trần EMAIL
      // (người nhận thật), trần IP và cầu chì toàn cục. Trần toàn cục là CẦU CHÌ chi phí: chạm ⇒ ghi mã lý do (không PII) để vận hành thấy.
      const cooldown = await rateLimit({ key: `fa:cap:cap:${khoaGioiHan("fa-cap", `${phone}|${email}`)}`, max: 1, windowMs: 60_000 });
      if (!cooldown.success) return false;
      const theoEmail = await rateLimit({ key: `fa:cap:email:${khoaGioiHan("fa-email", email)}`, max: TRAN_THU_MOI_EMAIL_MOI_NGAY, windowMs: MOT_NGAY_MS });
      if (!theoEmail.success) return false;
      const toanCuc = await rateLimit({ key: "fa:cap:toan-cuc:ngay", max: tranToanCucTaiKhoanGiaDinh(), windowMs: MOT_NGAY_MS });
      if (!toanCuc.success) {
        console.warn("[fa:cap] cau-chi-toan-cuc-cham-tran");
        return false;
      }
      return true;
    },
    timTheoSdt,
    timTheoEmail,
    kho: {
      datYeuCau: (y) => khoYeuCauThat.datYeuCau(y, now),
      huyYeuCau: (t) => khoYeuCauThat.huyYeuCau(t),
      tieuYeuCau: (t) => khoYeuCauThat.tieuYeuCau(t, now),
    },
    thu: { guiXacNhan: guiThuXacNhanTaiKhoan, guiDaCo: guiThuDaCoTaiKhoan, guiMatKhau: guiThuMatKhauTaiKhoan },
    tai: {
      taoTaiKhoan: async (p) =>
        db.$transaction(async (txRaw) => {
          const tx = txRaw as unknown as Client;
          // `phoneVerifiedAt` KHÔNG được set (luật 2). `emailVerified` = email vừa chứng minh bằng liên kết. `mustChangePassword` = đổi mật khẩu ở lần đầu.
          const u = await tx.user.create({
            data: {
              phone: p.phone,
              email: p.email,
              emailVerified: p.now,
              password: p.hashMatKhau,
              role: "PARENT",
              roles: ["PARENT"],
              accountStatus: "ACTIVE",
              isActive: true,
              mustChangePassword: true,
            },
            select: { id: true },
          });
          // Dấu BỀN «do luồng gia đình cấp» + bằng chứng đồng ý (giờ đồng ý THẬT, không phải giờ tạo).
          await tx.sitePolicyAcceptance.create({ data: { userId: u.id, policyKey: GIA_DINH_TK_KEY, version: p.consentVersion, acceptedAt: p.consentAt, ip: p.consentIp, userAgent: null } });
          const { hetHan } = await ghiVeMatKhauKhoiTao(tx, { userId: u.id, hashDaBam: p.hashMatKhau, now: p.now });
          return { userId: u.id, hanDung: hetHan };
        }),
      xoaTaiKhoanVuaTao: async (userId) => {
        try {
          await db.$transaction(async (txRaw) => {
            const tx = txRaw as unknown as Client;
            await tx.sitePolicyAcceptance.deleteMany({ where: { userId, policyKey: GIA_DINH_TK_KEY } });
            await tx.verificationToken.deleteMany({ where: { identifier: { startsWith: tienToTimVe(userId) } } });
            const r = await tx.user.deleteMany({ where: { id: userId, lastLoginAt: null, role: "PARENT", mustChangePassword: true } });
            if (r.count !== 1) throw new Error("FA: không xoá được tài khoản vừa tạo");
          });
        } catch {
          // Không xoá được ⇒ ít nhất KHÔNG để tài khoản ACTIVE mà không ai biết mật khẩu.
          await db.user.updateMany({ where: { id: userId, lastLoginAt: null }, data: { password: null, isActive: false } });
        }
      },
      ghiNhatKy: ({ userId }) =>
        logUserAudit({
          userId,
          action: "CREATE",
          actorId: userId,
          actorName: "Phụ huynh (tài khoản gia đình)",
          // Chỉ TÊN cột, không giá trị (không hash, không mật khẩu, không SĐT/email).
          changedFields: ["role", "accountStatus", "password", "phone", "email", "mustChangePassword"],
          reason: "Phụ huynh tạo tài khoản gia đình — email đã xác nhận bằng liên kết một lần",
        }),
    },
    sinhMatKhau: () => sinhMatKhauKhoiTao(),
    bam: (m) => bcrypt.hash(m, 10),
  };
}
