/** Kiểu dữ liệu của trang «Sức khỏe cả nhà». Toàn bộ nằm TRÊN MÁY người dùng (localStorage) — không có kiểu nào đi lên máy chủ. */

export type GiaTri = string | number | undefined;
export type TraLoi = Record<string, GiaTri>;

export type Luot = {
  id: string;
  ngay: string;
  tl: TraLoi;
  /** Id các câu xoay vòng đã hỏi trong lượt này. */
  xoay: string[];
  /** Câu xoay vòng → chỉ số lựa chọn đã chọn. */
  xtl: Record<string, number>;
};

export type GioiTinh = "nu" | "nam";

export type Nguoi = {
  id: string;
  ten: string;
  vt: string;
  ns: string;
  gt: GioiTinh;
  /** Đang mang thai / cho con bú (chỉ nữ trưởng thành). */
  mt?: boolean;
  /**
   * `true` ⇒ `ns` KHÔNG phải ngày sinh thật mà là ngày sinh ƯỚC TÍNH NỘI BỘ suy từ LỚP của bé (FA2 W-BE, Owner 03/12): động cơ cần `ns` để tính số đo theo tuổi.
   * Mọi nơi hiện tuổi / số đo theo tuổi của người này phải nói «ước tính theo lớp»; ba mẹ nhập ngày sinh thật thì cờ bị bỏ.
   */
  nsUocTinh?: boolean;
  /** Khoảng ngày sinh có thể khi chỉ biết lớp (chỉ cùng `nsUocTinh`): ngày sinh sớm nhất / muộn nhất — xem `khoang-tuoi.ts`. */
  nsTu?: string;
  nsDen?: string;
  viDu?: boolean;
  /** Mọi id câu xoay vòng người này ĐÃ THẤY — không bao giờ hỏi lại. */
  daThay: string[];
  /** Mới nhất đứng đầu; giữ tối đa `TOI_DA_LUOT`. */
  luot: Luot[];
};

export type Phien = {
  mid: string;
  buoc: number;
  tl: TraLoi;
  xoay: string[] | null;
  xtl: Record<string, number>;
  loi: string;
};

export type ThemNguoi = { mo: boolean; ten: string; vt: string; ns: string; /** «Con» chọn LỚP (1–12) thay cho ngày sinh: "" = chưa chọn. */ lop: string; gt: GioiTinh; mt: boolean; loi: string };

export type Hop = { loai: "day"; chon: string | null } | { loai: "nguoi"; nid: string; ten: string };

export type TrangThai = {
  ds: Nguoi[];
  them: ThemNguoi;
  ph: Phien | null;
  kqId: string | null;
  thu: Record<string, boolean[]>;
  toast: string;
  hop: Hop | null;
  moiNhat: string | null;
  vuaXong: string | null;
};

export const THEM_TRONG: ThemNguoi = { mo: false, ten: "", vt: "Con", ns: "", lop: "", gt: "nu", mt: false, loi: "" };
