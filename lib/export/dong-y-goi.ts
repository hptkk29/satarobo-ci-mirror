/**
 * Tệp xuất lead là danh sách người ta cầm đi gọi (W13/F8). Phụ huynh CHƯA đồng ý tư vấn (chỉ nhận quà / chỉ nhận tin) thì số của họ
 * KHÔNG vào tệp — mức chặt tạm thời, chờ Owner (`docs/goc-gia-dinh/nghiem-thu/05-quyet-dinh-cho-xac-nhan.md`). Cùng một vị từ với cổng
 * chia Sale (`duocVaoTuyenSinh`), áp theo DỮ LIỆU nên không phụ thuộc cờ.
 */
import { duocVaoTuyenSinh } from "@/lib/goc-gia-dinh/hop-dong";
import { docDuongVao } from "@/lib/nguon/chu-tu-do-an-toan";

export const COT_DONG_Y = "Đồng ý tư vấn";
export const O_KHONG_GOI = "KHÔNG GỌI";

export function nhanDongY(giaiDoan: string | null | undefined): string {
  if (giaiDoan === null || giaiDoan === undefined) return "Lead thường (không qua phiếu quà)";
  if (giaiDoan === "TU_VAN") return "Đã đồng ý tư vấn";
  return `${O_KHONG_GOI} — ${giaiDoan === "NHAN_TIN" ? "chỉ đồng ý nhận tin" : "chỉ nhận tài liệu"}`;
}

export const O_KHONG_DUA_CHU = "KHÔNG ĐƯA VÀO TỆP — chưa đồng ý tư vấn";

/**
 * CHỮ NGƯỜI GÕ (nhật ký, ghi chú, lý do) của một phiếu chưa đồng ý: bỏ CẢ Ô (kiểm toán mục 9, F8-a). Không lọc số bằng mẫu: số viết
 * cách, viết chữ hay kèm tên người thì không mẫu nào bắt chắc. `nhuCu` là chữ ĐÃ qua phân quyền xem; ô rỗng giữ rỗng.
 */
export const chuTuDoVaoTep = (giaiDoan: string | null | undefined, nhuCu: string): string => (duocVaoTuyenSinh(giaiDoan) || nhuCu === "" ? nhuCu : O_KHONG_DUA_CHU);

/**
 * «Đường vào» (`Lead.source`) là mã máy, nhưng nhập Excel ghi nguyên ô người gõ. Phiếu chưa đồng ý: giữ `web` (mã hai đường nhận quà ghi)
 * và nhãn chuẩn; chữ khác ẩn bằng bộ đọc DANH SÁCH CHO PHÉP có sẵn (`docDuongVao` ở mức không quyền).
 */
export const duongVaoVaoTep = (giaiDoan: string | null | undefined, luu: string | null | undefined, nhuCu: string): string =>
  duocVaoTuyenSinh(giaiDoan) ? nhuCu : luu === "web" ? luu : (docDuongVao(luu, false) ?? "");

/** `soHienDuoc` là số ĐÃ qua phân quyền xem (thật hoặc che). Chưa đồng ý ⇒ không đưa cả số che. */
export const sdtVaoTepXuat = (giaiDoan: string | null | undefined, soHienDuoc: string): string => (duocVaoTuyenSinh(giaiDoan) ? soHienDuoc : O_KHONG_GOI);
