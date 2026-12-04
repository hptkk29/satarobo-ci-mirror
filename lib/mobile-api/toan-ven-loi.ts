import type { MaToanVen } from "./toan-ven-bai-nop";
import { LoiApiMobile } from "./xac-thuc/dich-vu";

/**
 * MOBILE-11 — ba lỗi toàn vẹn, đều HTTP 409 và đều có nghĩa «bản bạn vừa gửi CHƯA được lưu». App rẽ nhánh theo `error.code`, KHÔNG theo câu chữ;
 * `error.chiTiet` chỉ mang mốc đối chiếu (revision/số phiên bản), không mang nội dung bài — muốn xem bản đang lưu thì gọi đường ĐỌC TRẠNG THÁI.
 */
export const THONG_BAO_TOAN_VEN: Record<MaToanVen, string> = {
  IDEMPOTENCY_CONFLICT: "Khoá gửi lại này đã dùng cho một nội dung khác. Bản bạn vừa gửi CHƯA được lưu — hãy tải lại bản đang lưu rồi gửi bằng khoá mới.",
  REVISION_CONFLICT: "Bài đã thay đổi ở nơi khác sau lần bạn mở. Bản bạn vừa gửi CHƯA được lưu — hãy tải lại bản mới nhất rồi gửi lại.",
  BASE_REVISION_REQUIRED: "Đã có bản lưu trước đó nên bản bạn vừa gửi CHƯA được lưu. Hãy cập nhật ứng dụng, tải lại bản đang lưu rồi gửi lại.",
};

export function loiToanVen(ma: MaToanVen, chiTiet?: Record<string, unknown>): LoiApiMobile {
  const e = new LoiApiMobile(ma, 409, THONG_BAO_TOAN_VEN[ma]);
  if (chiTiet) e.chiTiet = chiTiet;
  return e;
}
