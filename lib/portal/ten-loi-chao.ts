/**
 * Tên trong «Chào {tên}!» của PH CHƯA có bé (Owner 03/12). THUẦN.
 * Phiên JWT giữ tên lúc đăng nhập (với tài khoản gia đình mới = email) và chỉ đổi khi đăng nhập lại, nên ngay sau «Lưu hồ sơ gia đình»
 * lời chào vẫn là email. Ưu tiên họ tên ba/mẹ đã lưu ở hồ sơ (User.name đọc từ DB), rồi mới tới tên phiên, cuối cùng «Phụ huynh».
 */
export function tenLoiChao(p: { hoTenHoSo: string | null | undefined; tenPhien: string | null | undefined }): string {
  const a = p.hoTenHoSo?.trim();
  if (a) return a;
  const b = p.tenPhien?.trim();
  return b || "Phụ huynh";
}
