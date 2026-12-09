import "server-only";
import { sendEmail } from "@/lib/email/send";
import { kiemTraDuocGui } from "./email-cho-phep-gui";
import type { CongGuiThu } from "./email-ho-so";

/**
 * Cổng gửi THẬT DÙNG CHUNG cho ba thư của Góc gia đình (E01 hồ sơ DISC · E02 cẩm nang Sức khỏe · E03 bộ tài liệu Tủ sách): MỘT đường gửi, MỘT cách nói thật.
 * Gửi đồng bộ qua `sendEmail` (Resend): `ok:true` CHỈ khi nhà cung cấp trả thành công. Không xếp `EmailQueue` — dòng hàng đợi lưu `bodyHtml` nguyên văn nên
 * liên kết bearer sẽ nằm plaintext trong DB; `EmailLog` được ghi bằng `mauLog` (liên kết đã che). Không log email/token ra console.
 */
export const guiThuThat: CongGuiThu = async (e) => {
  // Lớp phòng thủ thứ hai (nơi gọi đã hỏi `kiemTraDuocGui` trước khi giành lượt): thiếu cấu hình / ngoài allowlist ⇒ KHÔNG chạm nhà cung cấp, KHÔNG ghi EmailLog.
  if (!kiemTraDuocGui(e.to).ok) return { ok: false, lyDo: "CHUA_CAU_HINH" };
  const r = await sendEmail({
    to: e.to,
    subject: e.mau.tieuDe,
    bodyText: e.mau.text,
    bodyHtml: e.mau.html,
    logBodyText: e.mauLog.text,
    logBodyHtml: e.mauLog.html,
    contextType: e.context.type,
    contextId: e.context.id,
    triggerType: "USER_ACTION",
    idempotencyKey: e.idempotencyKey,
  });
  if (r.ok) return { ok: true };
  // `sendEmail` không ném và không có mã lỗi cấu trúc: thiếu khoá ⇒ chuỗi cố định "Email service không khả dụng …".
  return { ok: false, lyDo: /không khả dụng|API key/i.test(r.error) ? "CHUA_CAU_HINH" : "NHA_CUNG_CAP" };
};
