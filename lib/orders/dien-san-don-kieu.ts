// Kiểu dùng chung cho form (client) và `dien-san-don.ts` (server). KHÔNG import gì của server.
export const LOI_THIEU_TINH = "Chọn Tỉnh/Thành phố (bắt buộc để xuất hoá đơn)";

export type DienSanHocVien = { ten: string; ngaySinh: string; cccd: string };

export type DienSanDon = {
  giaDinh: {
    diaChi: string;
    tinhId: string | null;
    phuongId: string | null;
    /** Danh sách phường của `tinhId` — gửi kèm để ô Phường/Xã hiện đúng ngay, khỏi nạp danh mục ở trình duyệt. */
    phuongOptions: { value: string; label: string }[];
    cccd: string;
  };
  /** Khoá `hv:<studentId>` / `lc:<leadChildId>`. */
  con: Record<string, DienSanHocVien>;
};

export const DIEN_SAN_TRONG: DienSanDon = { giaDinh: { diaChi: "", tinhId: null, phuongId: null, phuongOptions: [], cccd: "" }, con: {} };
