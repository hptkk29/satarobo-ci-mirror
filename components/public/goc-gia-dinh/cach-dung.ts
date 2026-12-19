import type { LoaiMonQua } from "@/lib/goc-gia-dinh/hop-dong";

/** Mỗi món nói rõ mở ra để làm gì — dùng ở bộ sưu tập và thanh trình xem. */
export const CACH_DUNG: Record<LoaiMonQua, string> = { xem: "Đọc trên web", in: "Xem trên web", anh: "Xem trên web", choi: "Chơi trên web" };

// HF4 (Owner 02/12): Public Site không còn In/«Lưu thành PDF» ⇒ đã gỡ lời dặn in (`CAU_HOP_IN`, khối «In ở nhà cho đẹp»).
