/**
 * KIỂU của kết quả DISC công khai (Góc gia đình V2) — THUẦN, trình duyệt được `import type`.
 * Đây là TẤT CẢ những gì máy chủ trả cho trình duyệt: điểm bốn nhóm + chữ diễn giải đã thay đại từ.
 * Không có câu hỏi, không có trục/chiều đảo (khoá chấm), không có mã cảnh báo thô, không có dữ liệu định danh.
 */
export type MaNhom = "D" | "I" | "S" | "C";

export type NhomHienThi = {
  ma: MaNhom;
  /** «Chủ động» … */
  ten: string;
  /** «Rô Xung Phong» … */
  nhanVat: string;
  motDong: string;
};

export type LopNhom = {
  ma: MaNhom;
  diem: number;
  viTri: "noiNhat" | "giua" | "nheNhat";
  bieuHien: string;
  than: string;
  choCanDeY?: string;
};

export type LoiKhuyenNguoiLon = {
  noiTheNao: string;
  cauNenNoi: string[];
  cauNenTranh: string[];
  khiCangThang: string;
  boMeChinh: string;
  kyNangThem: string;
  cungHocTheNao: string;
  motViecToiNay: string;
};

export type KetQuaMotNguoi =
  | {
      ok: true;
      vai: "PH" | "HS";
      diem: Record<MaNhom, number>;
      /** `deu` = bốn nhóm khá cân bằng: KHÔNG gán một Robot đại diện. */
      loai: "don" | "pha" | "deu";
      /** 1 (đơn) · 2 (pha, trội trước) · rỗng (đều). */
      noiBat: NhomHienThi[];
      /** Cảnh báo hợp lệ của engine, đã thành câu chữ. */
      canhBao: string[];
      cauRao: string;
      pha?: { tieuDe: string; than: string };
      trongNhuTheNao: string;
      diemManh: string;
      choCanDeY: string;
      cauHoiToiNay: string[];
      bonNhom: LopNhom[];
      /** Chỉ cho bài của con, và không có khi phổ đều. */
      loiKhuyen?: LoiKhuyenNguoiLon;
      /** Chỉ cho bài của ba/mẹ, và không có khi phổ đều. */
      tuMinh?: { khiCangThang: string; tapThem: string; motViecToiNay: string };
    }
  | { ok: false; vai: "PH" | "HS"; lyDo: "TRA_LOI_PHANG"; thongBao: string };

export type GhepDoi = {
  moTa: string;
  /** Rỗng ⇒ dùng `ratGiongNhau`. */
  choVenh: { ma: MaNhom; ten: string; choBoMe: string; thoaThuan: string }[];
  ratGiongNhau: string | null;
};

/** Ảnh kết quả MẪU ở trang giới thiệu: `diem` là số minh hoạ, mọi CHỮ lấy từ cấu hình engine. */
export type KetQuaMinhHoa = {
  nhom: NhomHienThi[];
  noiBat: NhomHienThi;
  diem: Record<MaNhom, number>;
  thuNoi: string;
  viecToiNay: string;
};

export type KetQuaCongKhai = {
  nhom: NhomHienThi[];
  phuHuynh: KetQuaMotNguoi;
  hocSinh: KetQuaMotNguoi;
  /** `null` ⇒ thiếu một trong hai bài chấm được, hoặc con làm cùng bộ đề với ba/mẹ không ghép được. */
  ghepDoi: GhepDoi | null;
};
