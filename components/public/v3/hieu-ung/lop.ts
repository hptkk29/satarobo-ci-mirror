/**
 * PS-v3 — MỘT điểm nối cho hiệu ứng (ADR-PS-02 D-08, §4.3). Khối không tự gắn lớp hiệu ứng, chỉ gọi `hieuUng()`.
 *
 * ⚠️ CHƯA QUYẾT (thẻ PS-OD-01 còn mở). Bản này là chỗ nối RỖNG: trả chuỗi rỗng, không nối `fx.js`, không nối `three`.
 * Đừng đọc chuỗi rỗng là «đã chọn A».
 *   A · Figma thay hẳn: giữ chuỗi rỗng; chuyển động chỉ bằng CSS, tối đa 600ms; cuối kỳ gỡ `PubFx`, `fx.js`, `Linh3D`, `three`.
 *   B · Giữ lớp hiệu ứng ở nơi Figma không nói: trả lớp móc của artifact (`sv a-up`…), `fx.js` giữ nguyên văn;
 *       `Linh3D` thành khối `pub.hieu-ung.linh-vat-3d` (ADR viết `pub.linh-vat-3d`, nhưng key khối đòi ≥ 2 đoạn sau «pub.»).
 * Dù chọn gì: `fx.js` vẫn sống khi trang nằm trong `PubRoot` và nó bám theo THẺ (`section`, `h1`, `h2`…), không chỉ theo lớp
 * (phép thử S-1 của ADR §8).
 */
export type TenHieuUng = "hien-dan";

export function hieuUng(ten: TenHieuUng): string {
  void ten;
  return "";
}
