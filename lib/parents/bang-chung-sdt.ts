import "server-only";
import { db } from "@/lib/db";
import { normalizeOtpTarget, type OtpPurposeKey } from "@/lib/otp/service";

/**
 * HF6 W4 — phần OTP dùng chung của hai luồng PH: tự đăng ký (`tu-dang-ky-prisma.ts`) và xác minh SĐT nhận quà (`xac-minh-sdt-prisma.ts`).
 * Sửa theo review bảo mật độc lập trên 973c8625d (CAO-1, TRUNG-2, THAP-4).
 */

/**
 * CAO-1, lớp hai — mã vừa tiêu có THẬT là bằng chứng giữ SĐT không?
 *
 * `verifyAndConsumeOtp` chỉ so (target, purpose, mã) nên mã của MỘT `OtpRequest` cho số X — dù được phát ở luồng KHÁC còn dự phòng email
 * (vd «Đổi số» `phone-change.ts` gửi `CHANGE_CONTACT` có `userId` ⇒ email của người gọi) — vẫn tiêu được ở luồng của W4. Lớp một
 * (`requestOtp({ khongDuPhongEmail: true })`) chỉ bịt luồng của W4. Lớp này đòi: chính `OtpRequest` đã tiêu có ít nhất một lượt gửi
 * kênh ZALO trạng thái SENT tới ĐÚNG số đó. Thiếu ⇒ coi như mã không hợp lệ (fail-closed). Mã cấp tại quầy / email dự phòng KHÔNG được tính.
 */
export async function maDaGuiQuaZaloToiSo(otpId: string, sdt: string): Promise<boolean> {
  const n = await db.otpDeliveryLog.count({
    where: { otpRequestId: otpId, channel: "ZALO", status: "SENT", target: normalizeOtpTarget(sdt) },
  });
  return n > 0;
}

/**
 * THAP-4 — trần theo định danh/số KHÔNG được trừ lượt trước khi biết có gửi được không (nếu trừ trước, kẻ xấu bấm liên tục vào cooldown
 * 60 s là khoá được người thật 24 h). Đếm `OtpRequest` hôm nay của (target, purpose) có lượt gửi SENT — cùng cách `requestOtp` đếm hạn mức
 * ngày (§3.5), cùng mốc «đầu ngày» theo giờ máy chủ. Mục đích dùng chung với đường khác (ACTIVATION ↔ /kich-hoat, CHANGE_CONTACT ↔ «Đổi số»)
 * ⇒ đếm chung, chỉ có thể CHẶT hơn.
 */
export async function soLanGuiThanhCongHomNay(target: string, purpose: OtpPurposeKey): Promise<number> {
  const dauNgay = new Date();
  dauNgay.setHours(0, 0, 0, 0);
  return db.otpRequest.count({
    where: { target: normalizeOtpTarget(target), purpose, createdAt: { gte: dauNgay }, deliveries: { some: { status: "SENT" } } },
  });
}

/** TRUNG-2 — mỗi luồng PH chỉ được dùng PHẦN NÀY của trần chung `otp.globalDailyCap` (hai luồng cộng lại 50% < 100%). */
export const PHAN_TRAN_CHUNG_MOI_LUONG = 0.25;

/**
 * Trần ngày của một luồng = ⌊globalDailyCap × 25%⌋ (≥ 1). Env (số nguyên dương) chỉ được HẠ xuống, không nâng quá phần đó — để cầu chì của
 * luồng công khai không bao giờ ăn hết trần chung và làm NGỪNG mọi OTP (kích hoạt, quên mật khẩu) của cả hệ thống.
 */
export function tranLuongTheoTranChung(globalDailyCap: number, envGhiDe?: string): number {
  const phan = Math.max(1, Math.floor(globalDailyCap * PHAN_TRAN_CHUNG_MOI_LUONG));
  const n = Number(envGhiDe);
  return Number.isInteger(n) && n > 0 ? Math.min(n, phan) : phan;
}
