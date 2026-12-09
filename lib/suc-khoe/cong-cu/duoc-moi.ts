/**
 * MỘT chỗ quyết «sau kết quả sức khỏe này có được MỜI không» — khối quà và mọi lời mời mua / đăng ký học đứng cạnh kết quả. THUẦN.
 * Chỉ quyết phần MỜI; cách bày gợi ý (cờ đỏ thì thu gọn) không nằm ở đây. Cờ đỏ và khung hỗ trợ của động cơ LUÔN chặn.
 *
 * ⚠️ `CHINH_SACH_TAM` là QUYẾT ĐỊNH TẠM (29/11/2026, theo luật «chưa chắc ⇒ mức CHẶT hơn»), chờ chuyên gia / Owner:
 *  - `mucKhongMoi`: mức thẻ của động cơ không được mời — `gap` là nhãn «Nên gặp chuyên gia»;
 *  - `chanKhiWhoKhuyenBacSi`: khung so bảng WHO đang nói nên gặp bác sĩ (có nhãn phân loại, hoặc số nằm ngoài ±3 SD) cũng không mời.
 * Nới hay siết thì sửa đúng hằng này.
 */
export const CHINH_SACH_TAM: { readonly mucKhongMoi: readonly string[]; readonly chanKhiWhoKhuyenBacSi: boolean } = {
  mucKhongMoi: ["gap"],
  chanKhiWhoKhuyenBacSi: true,
};

/** Mọi trường BẮT BUỘC: đường kết quả mới quên khai một dấu hiệu thì không biên dịch được. */
export type DauHieuKetQua = {
  /** Cờ đỏ của động cơ («dấu hiệu cần lưu ý ngay»). */
  coDo: boolean;
  /** Khung «cần người lắng nghe» (sàng lọc tâm trạng) — có số khẩn cấp. */
  canHoTro: boolean;
  /** Mức của các thẻ kết quả đang bày. */
  muc: readonly string[];
  /** Khung WHO đang bày câu khuyên gặp bác sĩ (`whoKhuyenBacSi`). */
  whoKhuyenBacSi: boolean;
};

/** Đúng hai nhánh mà `KhungWho` viết câu «… bác sĩ»: có nhãn phân loại, hoặc ngoài ±3 SD (không quy đổi phân vị). */
export const whoKhuyenBacSi = (d: { nhan: unknown; phanVi: unknown } | null): boolean => !!d && (d.nhan !== null || d.phanVi === null);

export function duocMoiSauKetQua(d: DauHieuKetQua): boolean {
  if (d.coDo || d.canHoTro) return false;
  if (CHINH_SACH_TAM.chanKhiWhoKhuyenBacSi && d.whoKhuyenBacSi) return false;
  return !d.muc.some((m) => CHINH_SACH_TAM.mucKhongMoi.includes(m));
}
