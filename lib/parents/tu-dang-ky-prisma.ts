import "server-only";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { requestOtp, verifyAndConsumeOtp } from "@/lib/otp/service";
import { phoneVariants } from "@/lib/phone";
import { getSetting } from "@/lib/settings/service";
import { logUserAudit } from "@/lib/audit/log";
import { publishEvent } from "@/lib/events/publish";
import { maDaGuiQuaZaloToiSo, soLanGuiThanhCongHomNay, tranLuongTheoTranChung } from "./bang-chung-sdt";
import { TRAN_OTP_DANG_KY_MOI_DICH_MOI_NGAY, type DangKyDeps, type DinhDanh, type TaiKhoanDangKy } from "./tu-dang-ky";

/**
 * Nối `tu-dang-ky.ts` (thuần) với DB + OTP + giới hạn thật. `db` trần có chủ đích: tra/tạo `User` theo định danh công khai trước khi có phiên
 * (cùng cách `app/(auth)/kich-hoat/_actions.ts`, `lib/disc/nhan-prisma.ts`, `lib/parents/provision.ts`). Không ghi bảng nào khác `User`.
 */

const MOT_NGAY_MS = 24 * 60 * 60_000;
/**
 * Cầu chì toàn cục (lượt xin OTP đăng ký / ngày) = 25% trần chung `otp.globalDailyCap` (review TRUNG-2: 200 cố định từng VƯỢT trần chung 300
 * ⇒ kẻ xấu làm ngừng mọi OTP). Env `PH_DANG_KY_OTP_TRAN_NGAY` chỉ được hạ.
 */
export function tranOtpDangKyToanCuc(globalDailyCap: number, env: Record<string, string | undefined> = process.env): number {
  return tranLuongTheoTranChung(globalDailyCap, env.PH_DANG_KY_OTP_TRAN_NGAY);
}

/** Gửi thành công tới định danh này hôm nay (mục đích ACTIVATION) — đọc, KHÔNG trừ lượt (review THAP-4). */
async function daGuiHomNay(d: DinhDanh): Promise<number> {
  return soLanGuiThanhCongHomNay(d.giaTri, "ACTIVATION");
}

function trangThai(s: string): TaiKhoanDangKy["trangThai"] {
  return s === "ACTIVE" ? "ACTIVE" : s === "PENDING_ACTIVATION" ? "PENDING_ACTIVATION" : "KHAC";
}

export function taoDangKyDeps(now: Date = new Date()): DangKyDeps {
  return {
    now,
    timTaiKhoan: async (d) => {
      // SĐT: MỌI dạng (N11) — tra đúng-bằng sẽ tạo User thứ HAI cho người còn lưu dạng 0…. Email: không phân biệt hoa thường.
      // KHÔNG lọc `deletedAt`: bản ghi xoá mềm vẫn giữ unique ⇒ coi là "có" (KHAC) ⇒ không gửi, không ghi.
      const u = await db.user.findFirst({
        where: d.kenh === "SDT" ? { phone: { in: phoneVariants(d.giaTri) } } : { email: { equals: d.giaTri, mode: "insensitive" } },
        orderBy: { createdAt: "asc" },
        select: { id: true, accountStatus: true, deletedAt: true, role: true, roles: true },
      });
      if (!u) return null;
      return {
        id: u.id,
        trangThai: u.deletedAt ? "KHAC" : trangThai(u.accountStatus),
        laPhuHuynhThuan: u.role === "PARENT" && u.roles.every((r) => r === "PARENT"),
      };
    },
    choPhepGuiTheoDich: async (d) => (await daGuiHomNay(d)) < TRAN_OTP_DANG_KY_MOI_DICH_MOI_NGAY,
    choPhepGuiToanCuc: async () => {
      const r = await rateLimit({ key: "otp:ph-dang-ky:toan-cuc:ngay", max: tranOtpDangKyToanCuc(await getSetting("otp.globalDailyCap")), windowMs: MOT_NGAY_MS });
      return r.success;
    },
    otp: {
      gui: async (d, userId) => {
        // CAO-1: đăng ký bằng SĐT ⇒ mã đúng là bằng chứng GIỮ SỐ ⇒ KHÔNG dự phòng email (email của tài khoản PENDING không phải của chủ số).
        const r = await requestOtp({ target: d.giaTri, purpose: "ACTIVATION", userId, khongDuPhongEmail: d.kenh === "SDT" });
        return r.ok ? { ok: true } : { ok: false, error: r.error, systemHalt: r.systemHalt };
      },
      xacMinh: async (d, code) => {
        const v = await verifyAndConsumeOtp({ target: d.giaTri, purpose: "ACTIVATION", code });
        if (!v.ok) return { ok: false };
        // CAO-1 lớp hai: mã cho SĐT phải ĐÃ đi qua Zalo tới đúng số (mã ACTIVATION phát ở /kich-hoat còn dự phòng email ⇒ không tính).
        if (d.kenh === "SDT") return { ok: await maDaGuiQuaZaloToiSo(v.otpId, d.giaTri) };
        return { ok: true };
      },
    },
    taoPhuHuynh: async ({ dinhDanh, matKhauHash, now: t, hoTen }) =>
      db.user.create({
        data: {
          ...(dinhDanh.kenh === "SDT" ? { phone: dinhDanh.giaTri, phoneVerifiedAt: t } : { email: dinhDanh.giaTri, emailVerified: t }),
          ...(hoTen ? { name: hoTen } : {}),
          password: matKhauHash,
          role: "PARENT",
          roles: ["PARENT"],
          accountStatus: "ACTIVE",
          isActive: true,
        },
        select: { id: true },
      }),
    kichHoatPending: async ({ userId, kenh, matKhauHash, now: t }) => {
      // Điều kiện trong phép ghi: VẪN chờ kích hoạt ∧ chưa xoá ∧ vai chính PARENT (đua với /kich-hoat, DISC). «PH thuần» đã xét ở lõi.
      const r = await db.user.updateMany({
        where: { id: userId, accountStatus: "PENDING_ACTIVATION", deletedAt: null, role: "PARENT" },
        data: { password: matKhauHash, accountStatus: "ACTIVE", isActive: true, ...(kenh === "SDT" ? { phoneVerifiedAt: t } : { emailVerified: t }) },
      });
      return r.count === 1;
    },
    bamMatKhau: (m) => bcrypt.hash(m, 10),
    // Giống activateAccount (/kich-hoat): PENDING→ACTIVE phát account.activated (dedupe theo userId). KHÔNG gửi thư chào mừng (HF6: không email thật).
    sauKichHoatPending: (userId) => publishEvent("account.activated", { userId }, { dedupeKey: `account.activated:${userId}` }),
    ghiNhatKy: ({ userId, viec, kenh, coHoTen }) =>
      logUserAudit({
        userId,
        action: viec === "TAO_MOI" ? "CREATE" : "ENABLE",
        actorId: userId,
        actorName: "Phụ huynh (tự đăng ký)",
        // Chỉ TÊN trường, không bao giờ giá trị (họ tên là PII).
        changedFields: viec === "TAO_MOI" ? ["role", "accountStatus", "password", ...(coHoTen ? ["name"] : [])] : ["accountStatus", "password"],
        reason: `Phụ huynh tự đăng ký qua OTP ${kenh === "SDT" ? "Zalo (SĐT)" : "email"}`,
      }),
  };
}
