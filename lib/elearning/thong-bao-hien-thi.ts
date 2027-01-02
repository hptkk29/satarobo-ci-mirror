// Phần THUẦN của trang Thông báo khu học tập (Figma 310:3548 / 310:3915): chọn icon theo loại, gom «Hôm nay» / «Trước đó», nhãn giờ.
//
// ⚠️ `NotificationItem` KHÔNG mang khoá loại (chỉ `groupKey` 5 nhóm + tiêu đề). Để vẽ icon riêng cho «đã chấm / trả về / chứng nhận /
// nới hạn» mà KHÔNG sửa service dùng chung (admin + site GV), loại được nhận từ (1) `href` của chứng nhận, (2) mảnh tiêu đề do CHÍNH
// `noiDungKetQuaCham` / `thongBaoGiaHan` (chữ nằm trong mã, lưới đọc thẳng tệp) sinh ra — lưới `[TBH-*]` neo thẳng vào hàm sinh nên đổi chữ ở đó là đỏ ngay.
// Không nhận ra ⇒ rơi về icon theo NHÓM, không bịa.

export type LoaiBieuTuong = "dong-ho" | "sach" | "dau-tich" | "tra-ve" | "chung-nhan" | "lich" | "chuong";

export type MauBieuTuong = "warning" | "primary" | "success" | "info";

export function bieuTuongThongBao(i: { groupKey: string; title: string; href: string | null }): { loai: LoaiBieuTuong; mau: MauBieuTuong } {
  if (i.href && /\/chung-nhan-cua-toi\//.test(i.href)) return { loai: "chung-nhan", mau: "success" };
  if (/được trả về để sửa/.test(i.title)) return { loai: "tra-ve", mau: "warning" };
  if (/đã được chấm/.test(i.title)) return { loai: "dau-tich", mau: "success" };
  if (/được nới đến/.test(i.title)) return { loai: "lich", mau: "info" };
  if (i.groupKey === "due_date") return { loai: "dong-ho", mau: "warning" };
  if (i.groupKey === "new_task") return { loai: "sach", mau: "primary" };
  return { loai: "chuong", mau: "info" };
}

const ngayVN = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);

/** «08:00» nếu cùng ngày VN với `now`, ngược lại «02/11». */
export function nhanGio(iso: string, now: Date): string {
  const d = new Date(iso);
  const vn = new Date(d.getTime() + 7 * 3600_000).toISOString();
  return ngayVN(d) === ngayVN(now) ? vn.slice(11, 16) : `${vn.slice(8, 10)}/${vn.slice(5, 7)}`;
}

/** Gom giữ NGUYÊN thứ tự đầu vào (đã theo thời gian giảm dần): «Hôm nay» rồi «Trước đó». Nhóm rỗng không xuất hiện. */
export function gomTheoNgay<T extends { createdAt: string }>(ds: T[], now: Date): { nhan: "Hôm nay" | "Trước đó"; muc: T[] }[] {
  const hn = ds.filter((x) => ngayVN(new Date(x.createdAt)) === ngayVN(now));
  const truoc = ds.filter((x) => ngayVN(new Date(x.createdAt)) !== ngayVN(now));
  return [
    ...(hn.length ? [{ nhan: "Hôm nay" as const, muc: hn }] : []),
    ...(truoc.length ? [{ nhan: "Trước đó" as const, muc: truoc }] : []),
  ];
}
