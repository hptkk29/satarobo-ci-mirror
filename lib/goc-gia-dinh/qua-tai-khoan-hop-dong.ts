/**
 * HỢP ĐỒNG «bộ quà thuộc về TÀI KHOẢN phụ huynh» (Owner 27/12/2026) — THUẦN, trình duyệt và máy chủ cùng import.
 *
 *   POST /api/goc-gia-dinh/tai-khoan
 *     { viec: "nhan", loai }  → cấp một bộ quà cho tài khoản đang đăng nhập (một lần bấm, không nhập gì)
 *     { viec: "gan-the" }     → gắn các bộ trong thẻ `sr_qua` của máy này vào tài khoản (KHÔNG gắn bộ mở bằng link chuyển tiếp)
 *
 *  - Danh tính CHỈ từ phiên đăng nhập; body không có userId, SĐT hay email (khoá lạ bị gỡ).
 *  - Trả lời giống hệt nhau dù bộ đã có từ trước hay vừa cấp, dù số của tài khoản đã có hồ sơ hay chưa, dù CRM ghi được hay lỗi.
 */
import { z } from "zod";
import { NGUON_QUA, type NguonQua } from "./hop-dong";

/** Đầu `Lead.eventId` của lead gắn với TÀI KHOẢN chưa có số lúc nhận quà (ghi ở `server/lead-tai-khoan.ts`, đọc ở khối lead + báo cáo). */
export const TIEN_TO_LEAD_TAI_KHOAN = "ggd-tk:";

export const DUONG_DAN_API_QUA_TAI_KHOAN = "/api/goc-gia-dinh/tai-khoan";

export const yeuCauQuaTaiKhoanSchema = z.discriminatedUnion("viec", [z.object({ viec: z.literal("nhan"), loai: z.enum(NGUON_QUA) }), z.object({ viec: z.literal("gan-the") })]);
export type YeuCauQuaTaiKhoan = z.input<typeof yeuCauQuaTaiKhoanSchema>;

export type MaLoiQuaTaiKhoan =
  /** Chưa đăng nhập / phiên đã chết / không phải tài khoản phụ huynh thuần / đang ở cổng học sinh — cùng MỘT mã, không nói lý do. */
  "CHUA_DANG_NHAP" | "QUA_NHIEU_LAN" | "DU_LIEU_SAI" | "CHUA_GHI_DUOC";

export type PhanHoiQuaTaiKhoan = { ok: true } | { ok: false; ma: MaLoiQuaTaiKhoan; thongBao: string };

/** Câu Owner chốt NGUYÊN VĂN 27/12/2026 — không sửa chữ. */
export const LOI_MOI_TAI_KHOAN =
  "Hành trình cùng con chỉ mới bắt đầu. SataRobo dành tặng gia đình bạn một tài khoản miễn phí để lưu giữ những kết quả này và tiếp tục đồng hành cùng con mỗi ngày.";

/** Đứng NGAY DƯỚI câu trên: nói đúng thứ tài khoản đang giữ. Sức khỏe và Tủ sách không gửi kết quả đi đâu; bài DISC chỉ rời máy khi ba mẹ tự bấm lưu vào Sổ gia đình (`/api/disc/vao-so`) hoặc nhận hồ sơ qua email (`/api/disc/luu`). */
export const NOI_THAT_VE_KET_QUA: Readonly<Record<NguonQua, string>> = {
  disc: "Bài DISC chỉ nằm trong tab vừa làm bài. Ba mẹ đăng nhập xong ngay trong tab đó rồi bấm «Lưu vào Sổ gia đình» ở màn kết quả là giữ được, không phải làm lại. Đóng tab, để quá 2 giờ, hoặc mở liên kết trong thư ở tab khác thì bài không theo sang.",
  "suc-khoe": "Kết quả Sức khỏe hiện chỉ nằm trên máy này; tài khoản giữ bộ quà.",
  "tu-sach": "Kết quả chơi ở Tủ sách hiện chỉ nằm trên máy này; tài khoản giữ bộ quà.",
};

export const NUT_NHAN_VAO_TAI_KHOAN = "Nhận quà vào tài khoản";

/**
 * Đổi chữ ⇒ PHẢI đổi phiên bản (máy chủ ghi phiên bản + hash của `xuLy` vào vết đồng ý). Chỉ nói về việc quản lý bộ quà: KHÔNG thay lời đồng ý lưu bài DISC,
 * lưu số liệu sức khỏe hay nhận tin, mỗi việc đó có văn bản và nút riêng.
 */
export const PHIEN_BAN_NHAN_BANG_TAI_KHOAN = "ggd-nhan-bang-tai-khoan-2026-12-31";
/** Câu nêu mục đích, có mặt nguyên văn ở cả hai nơi: cạnh nút đăng nhập (trong {@link CAU_DANG_NHAP_GOOGLE}) và cạnh nút nhận quà của người đã đăng nhập. */
export const VAN_BAN_NHAN_BANG_TAI_KHOAN = {
  xuLy: "SataRobo ghi nhận tên, email và số điện thoại (nếu có) trên tài khoản của ba mẹ để quản lý bộ quà.",
} as const;
/** Cạnh mọi nút đăng nhập Google của ba món quà. Câu Owner chốt NGUYÊN VĂN 31/12/2026 — không sửa chữ. */
export const CAU_DANG_NHAP_GOOGLE = `Đăng nhập để lưu bộ quà và tiếp tục khám phá Góc gia đình. ${VAN_BAN_NHAN_BANG_TAI_KHOAN.xuLy}` as const;
