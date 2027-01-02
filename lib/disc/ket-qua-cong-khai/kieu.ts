/**
 * KIỂU của kết quả DISC công khai (Góc gia đình V2) — THUẦN, trình duyệt được `import type`.
 * Đây là TẤT CẢ những gì máy chủ trả cho trình duyệt: điểm bốn nhóm + chữ diễn giải đã thay đại từ.
 * Không có câu hỏi, không có trục/chiều đảo (khoá chấm), không có mã cảnh báo thô, không có dữ liệu định danh.
 * (Tệp này KHÔNG có dòng `import` nào — lưới [GGD-DISC-RG-02]; kiểu của hợp đồng tham chiếu bằng `import("…")` trong vị trí kiểu.)
 */
type PhanLoaiBaoCao = import("@/lib/disc/tien-trinh/hop-dong").PhanLoaiBaoCao;
type GoiYChungCoChu = import("@/lib/disc/tien-trinh/hop-dong").GoiYChungCoChu;
type NoiDungGioiHan = import("@/lib/disc/tien-trinh/hop-dong").NoiDungGioiHan;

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
      /** Phân loại báo cáo (luôn `loai: "DAY_DU"`): tầng NOI_BAT · KET_HOP · CAN_BANG · DIEM_THAP. Một hàm duy nhất: `lib/disc/phan-loai-bao-cao.ts`. */
      phanLoai: PhanLoaiBaoCao;
      /** Gợi ý chung (chữ đã duyệt, không khoá theo nhóm trội) — chỉ có ở tầng DIEM_THAP; rỗng/vắng ở các tầng khác. */
      goiYChung?: GoiYChungCoChu[];
    }
  | {
      ok: false;
      vai: "PH" | "HS";
      lyDo: "TRA_LOI_PHANG";
      /** Lời trung thực (lý do + lưu ý độ tin cậy), KHÔNG bắt làm lại — dành cho nơi cũ còn đọc `thongBao`. Chữ đầy đủ ở `gioiHan`. */
      thongBao: string;
      /** Báo cáo GIỚI HẠN (`loai: "GIOI_HAN"`, tầng PHAN_HOA_THAP): không điểm, không Robot. */
      phanLoai: PhanLoaiBaoCao;
      gioiHan: NoiDungGioiHan;
    };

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

// ── TÓM TẮT công khai (HF4, Owner 02/12/2026) ────────────────────────────────
// [ĐẢO MỘT PHẦN, Owner 29/12/2026] Làm xong là xem TOÀN BỘ: `/api/disc/ket-qua` trả thêm `dayDu: KetQuaCongKhai`. Bản tóm tắt còn dùng cho màn
// lộ diện Robot, trang quà, trang tổng: Robot nổi bật + mô tả ngắn + «câu hỏi tối nay» đã duyệt.
// KHÔNG điểm/biểu đồ, KHÔNG diễn giải dài (bốn nhóm, lời khuyên, tự mình, ghép đôi…). Hồ sơ đầy đủ (`KetQuaCongKhai`) chỉ qua
// liên kết email `/disc/xem#token` (`POST /api/disc/xem`) hoặc Cổng PH. Máy chủ rút bằng ALLOWLIST (`tom-tat.ts`), không bằng xoá khoá.

export type TomTatMotNguoi =
  | {
      ok: true;
      vai: "PH" | "HS";
      loai: "don" | "pha" | "deu";
      /** Xếp hạng engine (thô) — CHỈ để tham chiếu; tên Robot được nói ra là `neuTen` (đã qua luật chữ-theo-điểm). */
      noiBat: NhomHienThi[];
      canhBao: string[];
      cauRao: string;
      phanLoai: PhanLoaiBaoCao;
      /** Các trường dưới đây do MÁY CHỦ tính bằng `docTheoDiem` (lib/disc/chu-theo-diem.ts) — client không cần điểm. */
      tieuDe: string;
      /** Robot được phép nêu tên (rỗng ⇒ không gán Robot: dưới giữa thang / phổ đều). */
      neuTen: NhomHienThi[];
      /** Ba ý «Thường trông như thế nào · Thế mạnh khi ở đúng chỗ · Chỗ cần để ý» — rỗng khi không viết phần một. */
      baY: { nhan: string; chu: string }[];
      /** «Câu hỏi tối nay» đã duyệt — rỗng khi không viết phần một. */
      cauHoi: string[];
      /** Câu sự thật đứng thay khi không viết phần một. */
      cauThay: string | null;
      ghiChuDongDinh: string | null;
      /** Gợi ý chung đã duyệt (tầng DIEM_THAP). */
      goiYChung?: GoiYChungCoChu[];
    }
  | {
      ok: false;
      vai: "PH" | "HS";
      lyDo: "TRA_LOI_PHANG";
      thongBao: string;
      phanLoai: PhanLoaiBaoCao;
      gioiHan: NoiDungGioiHan;
    };

export type KetQuaTomTat = {
  nhom: NhomHienThi[];
  phuHuynh: TomTatMotNguoi;
  hocSinh: TomTatMotNguoi;
};
