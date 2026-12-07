/**
 * Tên ngắn của ba bộ quà. Ở tệp THUẦN (không "use client") vì cả server component (hub) lẫn trình duyệt (menu, trang chủ) cùng đọc:
 * lấy một HẰNG từ module "use client" vào server component thì giá trị ra `undefined` (chỉ lộ khi chạy thật, vitest không thấy).
 */
import { DUONG_DAN_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

export const NHAN_BO_QUA: Readonly<Record<NguonQua, string>> = { disc: "DISC", "suc-khoe": "Sức khỏe", "tu-sach": "Tủ sách" };

/** Trang chính của ba tính năng. */
export const DUONG_DAN_TINH_NANG: Readonly<Record<NguonQua, string>> = { disc: "/disc", "suc-khoe": "/suc-khoe", "tu-sach": "/tu-sach" };

/** Trang liệt kê các bộ quà MÁY NÀY đang mở được (Figma 227:225764). */
export const DUONG_DAN_QUA_DA_NHAN = "/goc-gia-dinh/qua";

/**
 * Màn mở quà riêng, CHỈ dành cho lúc vừa gửi phiếu xong. Mọi lối mở lại quà dùng `DUONG_DAN_QUA` (vào thẳng bộ quà).
 * Người không có thẻ gõ đường này vẫn gặp đúng phiếu nhận quà như đường gốc (cổng thẻ ở `page.tsx`).
 */
export const THAM_SO_MAN = "man";
export const MAN_MO_QUA = "mo-qua";
export const DUONG_DAN_MAN_MO_QUA = (nguon: NguonQua) => `${DUONG_DAN_QUA(nguon)}?${THAM_SO_MAN}=${MAN_MO_QUA}`;

/** HF4 D3: thanh `ThanhQuaDaNhan` đầu trang tính năng đã gỡ ⇒ lối còn lại là mục trong menu (`LoiVaoQuaTrongMenu`, đọc thẻ `sr_qua`). Tham số giữ cho nơi gọi. */
export const cauLoiMoLai = (_nguon: NguonQua) => "Cũng mở lại được bằng «Mở quà đã nhận» trong mục «Góc gia đình» trên menu.";

/**
 * Màn rộng: nút «Nhận quà» trong khối kết quả dẫn sang trang phiếu hai cột. `tu=ket-qua` chỉ để phiếu giữ đúng ngữ cảnh «ket-qua» (ghi chú
 * lead) như khi mở tại chỗ; trang chỉ nhận đúng giá trị này, giá trị khác coi như không có.
 */
export const THAM_SO_TU = "tu";
export const TU_KET_QUA = "ket-qua";
export const DUONG_DAN_PHIEU_TU_KET_QUA = (nguon: NguonQua) => `${DUONG_DAN_QUA(nguon)}?${THAM_SO_TU}=${TU_KET_QUA}`;

/** «Máy này giữ quyền mở quà …» — một câu cho trang bộ quà và trang liệt kê. `ngay` = số ngày thẻ còn lại trên máy này. */
export const cauHanMay = (ngay: number) => `Máy này giữ quyền mở quà ${ngay < 1 ? "chưa tới 1 ngày nữa" : `tối đa ${ngay} ngày`}`;
