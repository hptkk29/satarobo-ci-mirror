import "server-only";
/**
 * LEAD CỦA MỘT TÀI KHOẢN CHƯA CÓ SỐ (Owner 30/12/2026): phụ huynh vào bằng Google, bấm nhận quà ⇒ đúng MỘT lead cho mỗi tài khoản, dù nhận cả ba bộ.
 *
 *  - `eventId` suy từ `userId`. KHÔNG dùng `taoLeadTuCong` với số rỗng: mã của nó băm theo số ⇒ hai phụ huynh chưa có số rơi chung một lead.
 *  - Mức TÀI LIỆU: không nhận tin, không tư vấn ⇒ không chia, không báo Sale.
 *  - Trùng SỐ hay trùng EMAIL với hồ sơ khác ⇒ KHÔNG gộp, KHÔNG sửa hồ sơ kia; chỉ một ghi chú trên lead này.
 *  - Ghi chú / hoạt động / nhật ký chỉ có tên bộ quà và tên trường: không SĐT, email, kết quả DISC hay sức khỏe.
 *  - KHÔNG đặt `createdById` = phụ huynh: `lib/auth/gop-google.ts` coi mọi cột trỏ tới tài khoản là dữ liệu chặn gộp.
 *
 * Khoá: LUÔN khoá tài khoản trước, khoá số sau (`ggd-tao-lead:<số>`, cùng khoá với `taoLeadTuCong`).
 */
import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { logLeadAudit } from "@/lib/audit/log";
import { tachTokenTuCookie } from "@/lib/affiliate/cookie-gioi-thieu";
import { ghiSauKhiGui, type GioiThieuDaChuanBi } from "@/lib/affiliate/gioi-thieu-bieu-mau";
import { chuanBiReferral } from "@/lib/affiliate/nhan-referral";
import { docCoTheoDoi } from "@/lib/affiliate/theo-doi-cong-khai";
import { GOOGLE } from "@/lib/auth/google-ph";
import type { TinHieuGioiThieuGui } from "@/lib/cong-thong-tin/tao-lead";
import { maLoiAnToan } from "@/lib/disc/crm";
import { recordLeadActivity } from "@/lib/lead/activity-write";
import { SYSTEM_ACTIVITY_META } from "@/lib/lead/activity-clock";
import { chuanBiQuyNguon, ghiQuyNguonLeadMoi } from "@/lib/nguon/noi-day";
import { KHONG_CO_TIN_HIEU_NGUON } from "@/lib/nguon/tin-hieu";
import { canonicalPhone, phoneVariants } from "@/lib/phone";
import { NHAN_NGUON_QUA } from "../bao-cao/lead";
import { NGUON_QUA, type NguonQua } from "../hop-dong";
import { boQuaDangBat } from "../qua/catalog";
import { PHIEN_BAN_NHAN_BANG_TAI_KHOAN, TIEN_TO_LEAD_TAI_KHOAN, VAN_BAN_NHAN_BANG_TAI_KHOAN } from "../qua-tai-khoan-hop-dong";
import { cotLeadMoi, ghiVetDongY, type DongYGhi } from "./dong-y";
import { ghiDauKhiDoiSo } from "./ke-thua-bac";

type Tx = Prisma.TransactionClient;
const NGUOI_GHI = "Hệ thống (Góc gia đình)";

export const eventIdLeadTaiKhoan = (userId: string): string => `${TIEN_TO_LEAD_TAI_KHOAN}${createHash("sha256").update(`tai-khoan|${userId}`).digest("hex").slice(0, 32)}`;

/** Lời đồng ý in trên nút «Nhận quà vào tài khoản»: chỉ xử lý dữ liệu để ghi nhận quà. */
export function dongYNhanBangTaiKhoan(n: NguonQua): DongYGhi {
  return {
    nhanTin: false,
    tuVan: false,
    nguon: n,
    boQua: { nguon: n, phienBan: boQuaDangBat(n)?.phienBan ?? "" },
    vanBan: { phienBan: PHIEN_BAN_NHAN_BANG_TAI_KHOAN, xuLy: VAN_BAN_NHAN_BANG_TAI_KHOAN.xuLy, nhanTin: "", tuVan: "" },
  };
}

/** Các bộ đã BẤM nhận bằng tài khoản, bộ nhận sớm nhất đứng đầu (ba lượt chạy cùng lúc thì lượt tới trước chưa chắc là bộ đầu tiên). */
async function docQuaDaNhan(client: Pick<Tx, "familyGiftEntitlement">, userId: string): Promise<NguonQua[]> {
  const dong = await client.familyGiftEntitlement.findMany({ where: { userId, source: "ACCOUNT" }, orderBy: [{ claimedAt: "asc" }, { id: "asc" }], select: { giftSet: true } });
  return dong.flatMap((d) => NGUON_QUA.filter((n) => n === d.giftSet));
}

/** Như `chuanBiGioiThieuKhiGui` nhưng đưa EMAIL đã xác minh vào phép chặn tự giới thiệu: khách này chưa có số để so. Không ném. */
async function chuanBiGioiThieu(tinHieu: TinHieuGioiThieuGui, email: string | null, idempotencyKey: string, now: Date): Promise<GioiThieuDaChuanBi | null> {
  const token = tachTokenTuCookie(tinHieu?.cookieGioiThieu ?? null);
  if (token === null) return null;
  try {
    if (!(await docCoTheoDoi())) return null;
    const cb = await chuanBiReferral({ token, clickId: null, khach: { phone: null, email }, origin: tinHieu?.origin ?? null, idempotencyKey, now });
    return cb.ok ? cb : null;
  } catch (e) {
    console.error("[lead-tai-khoan] chuan bi gioi thieu:", maLoiAnToan(e));
    return null;
  }
}

/** Một ghi chú máy ghi; đã có dòng y hệt thì thôi (gọi lại không lặp). */
async function ghiChuMotLan(tx: Tx, leadId: string, content: string): Promise<void> {
  if ((await tx.leadActivity.count({ where: { leadId, content } })) > 0) return;
  await recordLeadActivity({ tx, leadId, actorName: NGUOI_GHI, type: "NOTE", content, metadata: SYSTEM_ACTIVITY_META });
}

/** Điền số vào CHÍNH lead này khi ô số còn trống. Số do phụ huynh tự khai, chưa qua OTP. */
async function dienSo(tx: Tx, leadId: string, sdt: string, now: Date): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ggd-tao-lead:${sdt}`}))`;
  const khac = await tx.lead.findFirst({
    where: { id: { not: leadId }, deletedAt: null, phone: { in: phoneVariants(sdt) } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (khac) {
    await ghiChuMotLan(tx, leadId, `Phụ huynh vừa bổ sung số điện thoại, nhưng số này đang thuộc hồ sơ /leads/${khac.id}. Hệ thống chưa gộp và chưa sửa hồ sơ kia: nhân viên kiểm tra rồi quyết định.`);
    return;
  }
  // Số chưa xác minh không được tràn sang hồ sơ học viên (ô SĐT là ô chung, CRM-02). Dòng lead đang bị khoá nên không ai nối thêm học viên lúc này.
  if ((await tx.student.count({ where: { leadId, deletedAt: null } })) > 0) {
    await ghiChuMotLan(tx, leadId, "Phụ huynh vừa bổ sung số điện thoại trên tài khoản. Hồ sơ này đã nối học viên nên hệ thống không tự điền: nhân viên xác nhận số rồi cập nhật.");
    return;
  }
  const { count } = await tx.lead.updateMany({ where: { id: leadId, phone: "" }, data: { phone: sdt, lastInboundAt: now } });
  if (count === 0) return;
  await logLeadAudit({ leadId, action: "UPDATE", actorId: null, actorName: NGUOI_GHI, changedFields: ["phone"], reason: "Phụ huynh bổ sung số điện thoại trên tài khoản (chưa xác thực chủ số)", tx });
  await ghiDauKhiDoiSo(tx, { leadId, sdtCu: null, sdtMoi: sdt, actorId: null, actorName: NGUOI_GHI, now });
  await ghiChuMotLan(tx, leadId, "Phụ huynh đã bổ sung số điện thoại (chưa xác thực chủ số). Mức đồng ý không đổi.");
}

/** Cộng các bộ mới vào lead sẵn có và điền số nếu nay đã có. */
async function capNhat(tx: Tx, leadId: string, eventId: string, qua: readonly NguonQua[], sdt: string | null, now: Date): Promise<void> {
  await tx.$queryRaw`SELECT 1 FROM "Lead" WHERE "id" = ${leadId} FOR UPDATE`;
  const lead = await tx.lead.findUniqueOrThrow({ where: { id: leadId }, select: { phone: true, familyGifts: true, familyConsentStage: true } });
  const them = qua.filter((n) => !lead.familyGifts.includes(n));
  if (them.length > 0) {
    await tx.lead.update({ where: { id: leadId }, data: { familyGifts: [...lead.familyGifts, ...them], lastInboundAt: now } });
    const bac = lead.familyConsentStage;
    for (const n of them) {
      await ghiVetDongY(tx, { leadId, dongY: dongYNhanBangTaiKhoan(n), luot: { kenh: "nhan-bang-tai-khoan", maLuot: eventId }, giaiDoanTruoc: bac, giaiDoanSau: bac, laLeadMoi: false });
    }
    await ghiChuMotLan(tx, leadId, `Phụ huynh nhận thêm quà bằng tài khoản: ${them.map((n) => NHAN_NGUON_QUA[n]).join(", ")}.`);
  }
  if (sdt && lead.phone === "") await dienSo(tx, leadId, sdt, now);
}

type KetQua = "DA_GHI" | "DUNG_DUONG_THEO_SO" | "BO_QUA";

/**
 * Ghi nhận các bộ quà của tài khoản vào lead-tài-khoản. Trả:
 *  - `DA_GHI`: đã nằm trong lead của tài khoản;
 *  - `DUNG_DUONG_THEO_SO`: tài khoản có số và chưa có lead riêng ⇒ nơi gọi đi đường cũ theo số;
 *  - `BO_QUA`: không có gì để ghi (chưa nhận bộ nào, tài khoản đã xoá, hoặc nhân viên đã xoá lead của tài khoản chưa có số: không dựng lại).
 */
export async function ghiVaoLeadTaiKhoan(p: { userId: string; hoTen: string; soDienThoai: string | null }, tinHieu: TinHieuGioiThieuGui, bayGio: () => Date = () => new Date()): Promise<KetQua> {
  const eventId = eventIdLeadTaiKhoan(p.userId);
  const [daCo, u, quaTruoc] = await Promise.all([
    db.lead.findUnique({ where: { eventId }, select: { id: true } }),
    db.user.findFirst({ where: { id: p.userId, deletedAt: null }, select: { email: true, emailVerified: true, accounts: { where: { provider: GOOGLE }, select: { id: true }, take: 1 } } }),
    docQuaDaNhan(db, p.userId),
  ]);
  const quaDau = quaTruoc[0];
  if (!u || !quaDau) return "BO_QUA";
  const email = u.email && u.emailVerified ? u.email.trim().toLowerCase() : null;

  // Chuẩn bị quy nguồn + giới thiệu đứng TRƯỚC giao dịch, chỉ khi có khả năng phải tạo lead.
  const seTao = !daCo && !p.soDienThoai;
  const gioiThieu = seTao ? await chuanBiGioiThieu(tinHieu, email, eventId, bayGio()) : null;
  const nguon = seTao
    ? (await chuanBiQuyNguon(db, [
        {
          bayGio: bayGio(),
          duongVao: "web",
          conversionEntry: quaDau,
          nhanKhai: null,
          laNhapExcel: false,
          sdtKhach: p.soDienThoai, // `seTao` ⇒ đang là null: không có số để kế thừa nguồn
          maNvNguoiNhap: null,
          nguoiNhapUserId: null,
          nhanSuGioiThieuEmployeeId: null,
          phuHuynhGioiThieu: null,
          affiliate: gioiThieu?.tinHieu ?? null,
          ref: null,
          refSau: [],
          quangCao: { ...KHONG_CO_TIN_HIEU_NGUON.quangCao },
          utm: { ...KHONG_CO_TIN_HIEU_NGUON.utm },
          pageId: null,
          orgUnitId: null,
          centerId: null,
        },
      ]))[0]
    : undefined;

  const kq = await db.$transaction(
    async (tx): Promise<{ ket: KetQua; leadMoiId?: string }> => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`ggd-lead-tai-khoan:${p.userId}`}))`;
      const now = bayGio();
      // Đọc lại số TRONG khoá: phụ huynh có thể vừa điền số ở màn hồ sơ sau lúc lượt này bắt đầu.
      const so = await tx.user.findUnique({ where: { id: p.userId }, select: { phone: true, contactPhone: true } });
      const sdt = canonicalPhone(p.soDienThoai ?? so?.phone ?? so?.contactPhone);
      const lead = await tx.lead.findUnique({ where: { eventId }, select: { id: true, deletedAt: true } });
      const qua = await docQuaDaNhan(tx, p.userId);
      if (lead && !lead.deletedAt) {
        await capNhat(tx, lead.id, eventId, qua, sdt, now);
        return { ket: "DA_GHI" };
      }
      if (sdt) return { ket: "DUNG_DUONG_THEO_SO" };
      if (lead || !nguon) return { ket: "BO_QUA" };

      const cot = cotLeadMoi(dongYNhanBangTaiKhoan(quaDau), now);
      const familyGifts = [quaDau, ...qua.filter((n) => n !== quaDau)];
      const moi = await tx.lead.create({
        data: {
          parentName: p.hoTen || "Phụ huynh",
          phone: "",
          email,
          lastInboundAt: now,
          source: "web",
          status: "MOI",
          landingPage: `/${quaDau}`,
          eventId,
          consentMarketing: false,
          note: `Góc gia đình — nhận quà (${quaDau}). ${u.accounts.length > 0 ? "Đăng nhập Google" : "Đăng nhập bằng email"}, lúc tạo hồ sơ chưa có số điện thoại. CHƯA đồng ý được tư vấn — không gọi, trừ khi lịch sử có ghi đồng ý sau đó.`,
          ...cot,
          familyGifts,
        },
        select: { id: true },
      });
      await ghiQuyNguonLeadMoi(tx, moi.id, nguon, null);
      for (const [i, n] of familyGifts.entries()) {
        await ghiVetDongY(tx, {
          leadId: moi.id,
          dongY: dongYNhanBangTaiKhoan(n),
          luot: { kenh: "nhan-bang-tai-khoan", maLuot: eventId },
          giaiDoanTruoc: i === 0 ? null : cot.familyConsentStage,
          giaiDoanSau: cot.familyConsentStage,
          laLeadMoi: i === 0,
        });
      }
      if (email) {
        // `insensitive` của Prisma là ILIKE (dấu «_» khớp mọi ký tự) ⇒ so lại bằng JS.
        const trung = (await tx.lead.findMany({ where: { id: { not: moi.id }, deletedAt: null, email: { equals: email, mode: "insensitive" } }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, email: true } })).find(
          (l) => l.email?.trim().toLowerCase() === email,
        );
        if (trung) await ghiChuMotLan(tx, moi.id, `Có thể là khách cũ: email của tài khoản này cũng nằm ở hồ sơ /leads/${trung.id}. Hệ thống không gộp vì email trên hồ sơ kia chưa rõ đã xác minh hay chưa.`);
      }
      return { ket: "DA_GHI", leadMoiId: moi.id };
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
  if (kq.leadMoiId) await ghiSauKhiGui({ gioiThieu, leadId: kq.leadMoiId, laLeadMoi: true, centerId: null, now: bayGio(), nhanLog: "lead-tai-khoan" });
  return kq.ket;
}
