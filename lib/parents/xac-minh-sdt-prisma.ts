import "server-only";
import { createHmac } from "crypto";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { requestOtp, verifyAndConsumeOtp } from "@/lib/otp/service";
import { phoneVariants } from "@/lib/phone";
import { getSigningSecret } from "@/lib/security/signing-key";
import { logUserAudit } from "@/lib/audit/log";
import { getSetting } from "@/lib/settings/service";
import { maDaGuiQuaZaloToiSo, soLanGuiThanhCongHomNay, tranLuongTheoTranChung } from "./bang-chung-sdt";
import {
  TRAN_OTP_XAC_MINH_SDT_MOI_NGUOI_MOI_NGAY,
  TRAN_OTP_XAC_MINH_SDT_MOI_SO_MOI_NGAY,
  cheSdt,
  trangThaiXacMinh,
  type TrangThaiXacMinh,
  type XacMinhSdtDeps,
} from "./xac-minh-sdt";

/**
 * Nối `xac-minh-sdt.ts` với DB + OTP + giới hạn thật. Ở `lib/` vì `app/(portal)/**` không được import `@/lib/db` trần (AUTH-01) mà việc này
 * phải tra `User` của NGƯỜI KHÁC để kiểm trùng số (ngoài phạm vi `portalDb`) — cùng lý do `lib/parents/phone-change.ts`.
 * Chỉ GHI `User.phone`/`phoneVerifiedAt` của chính `userId` (lấy từ phiên ở tầng action/trang).
 */

const MOT_NGAY_MS = 24 * 60 * 60_000;
/** Cầu chì toàn cục = 25% trần chung `otp.globalDailyCap` (review TRUNG-2). Env `PH_XAC_MINH_SDT_OTP_TRAN_NGAY` chỉ được hạ. */
export function tranOtpXacMinhSdtToanCuc(globalDailyCap: number, env: Record<string, string | undefined> = process.env): number {
  return tranLuongTheoTranChung(globalDailyCap, env.PH_XAC_MINH_SDT_OTP_TRAN_NGAY);
}

function khoa(s: string): string {
  return createHmac("sha256", getSigningSecret()).update(`ph-xac-minh-sdt:${s}`).digest("hex").slice(0, 32);
}

/** Cho trang: trạng thái + số ĐÃ CHE (không đưa số đầy đủ xuống máy khách). */
export async function docTrangThaiSdtCuaToi(userId: string): Promise<{ trangThai: TrangThaiXacMinh; soChe: string | null } | null> {
  const u = await db.user.findFirst({ where: { id: userId, deletedAt: null }, select: { phone: true, phoneVerifiedAt: true } });
  if (!u) return null;
  return { trangThai: trangThaiXacMinh(u), soChe: u.phone ? cheSdt(u.phone) : null };
}

export function taoXacMinhSdtDeps(now: Date = new Date()): XacMinhSdtDeps {
  return {
    now,
    docCuaToi: async (userId) => db.user.findFirst({ where: { id: userId, deletedAt: null }, select: { phone: true, phoneVerifiedAt: true } }),
    coTaiKhoanKhacGiuSo: async (sdtChuan, userId) => {
      // Mọi dạng (N11), KHÔNG lọc deletedAt (bản ghi xoá mềm vẫn giữ unique).
      const n = await db.user.count({ where: { phone: { in: phoneVariants(sdtChuan) }, id: { not: userId } } });
      return n > 0;
    },
    choPhepGuiTheoNguoi: async (userId) =>
      (await rateLimit({ key: `otp:ph-xac-minh-sdt:nguoi:${khoa(userId)}`, max: TRAN_OTP_XAC_MINH_SDT_MOI_NGUOI_MOI_NGAY, windowMs: MOT_NGAY_MS })).success,
    // Theo SỐ: đọc lượt gửi THÀNH CÔNG hôm nay, không trừ trước (review THAP-4 — tránh người khác khoá số của chủ thật).
    choPhepGuiTheoSo: async (sdtChuan) => (await soLanGuiThanhCongHomNay(sdtChuan, "CHANGE_CONTACT")) < TRAN_OTP_XAC_MINH_SDT_MOI_SO_MOI_NGAY,
    choPhepGuiToanCuc: async () =>
      (
        await rateLimit({
          key: "otp:ph-xac-minh-sdt:toan-cuc:ngay",
          max: tranOtpXacMinhSdtToanCuc(await getSetting("otp.globalDailyCap")),
          windowMs: MOT_NGAY_MS,
        })
      ).success,
    otp: {
      gui: async (sdtChuan, userId) => {
        // CAO-1: KHÔNG dự phòng email — email dự phòng là của TÀI KHOẢN người gọi, không phải của chủ số.
        const r = await requestOtp({ target: sdtChuan, purpose: "CHANGE_CONTACT", userId, khongDuPhongEmail: true });
        return r.ok ? { ok: true } : { ok: false, error: r.error, systemHalt: r.systemHalt };
      },
      xacMinh: async (sdtChuan, code) => {
        const v = await verifyAndConsumeOtp({ target: sdtChuan, purpose: "CHANGE_CONTACT", code });
        // CAO-1 lớp hai: mã CHANGE_CONTACT của «Đổi số» (phone-change.ts) còn dự phòng email ⇒ chỉ tin mã đã đi qua Zalo tới đúng số.
        return { ok: v.ok && (await maDaGuiQuaZaloToiSo(v.otpId, sdtChuan)) };
      },
    },
    ghiXacMinh: async ({ userId, phoneCu, sdtChuan, now: t }) => {
      // Điều kiện trong phép ghi: số hiện tại KHÔNG đổi (null vẫn null / số cũ vẫn là số cũ) ∧ chưa xác minh ∧ chưa xoá.
      const r = await db.user.updateMany({
        where: { id: userId, phone: phoneCu, phoneVerifiedAt: null, deletedAt: null },
        data: { phone: sdtChuan, phoneVerifiedAt: t },
      });
      return r.count === 1;
    },
    ghiNhatKy: ({ userId, ganSoMoi }) =>
      logUserAudit({
        userId,
        action: "UPDATE",
        actorId: userId,
        actorName: "Phụ huynh (xác minh SĐT)",
        changedFields: ganSoMoi ? ["phone", "phoneVerifiedAt"] : ["phoneVerifiedAt"],
        reason: "Phụ huynh xác minh SĐT qua OTP CHANGE_CONTACT (nhận quà theo SĐT)",
      }),
  };
}
