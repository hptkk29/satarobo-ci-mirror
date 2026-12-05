/**
 * Bốn ảnh gốc CHƯA RÕ NGUỒN (báo cáo nghiệm thu PUBLIC-MEDIA-AUDIT-0412 mục 11). Owner 05/12:
 *  - «không dùng làm nội dung được phê duyệt» ⇒ Admin KHÔNG cho đưa ảnh gốc này trở lại trang (actions*.ts);
 *  - «không chỉ chặn trong Admin trong khi trang công khai vẫn hiển thị ảnh mặc định» ⇒ `PubAnh` và `Anh` (khoá học) vẽ ô giữ chỗ
 *    TRUNG TÍNH thay cho ảnh gốc ở MỌI chỗ (V3 lẫn khung V2 dự phòng) khi chỗ đó chưa có ảnh đã duyệt do admin xuất bản.
 * Tệp gốc + dữ liệu + lịch sử + AuditLog giữ nguyên cho kiểm toán (không xoá).
 */
export const ANH_NGHI_CHUA_DUYET: ReadonlySet<string> = new Set([
  "f71e84fb731737f008e409125c96e7d5",
  "0e5b07ed475d8ff299cd1364c7d6c4f6",
  "13da897c33250d37f7f5ee9047ef2b1b",
  "c677879211312a5ef81bc9af29c69e92",
]);

/**
 * Ô giữ chỗ: nói đúng là CHƯA CÓ ẢNH — không phải ảnh cơ sở / học sinh / sự kiện. SVG tĩnh (không qua `/_next/image` ⇒ `unoptimized`),
 * tỉ lệ 3:2, nội dung ở giữa nên khung vuông hay ngang (object-fit: cover) đều thấy đủ biểu tượng + chữ.
 */
export const ANH_GIU_CHO = { src: "/images/anh-dang-cap-nhat.svg", alt: "Ảnh đang được cập nhật" } as const;
