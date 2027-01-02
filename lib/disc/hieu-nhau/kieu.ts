/**
 * KIỂU của phần «Hiểu nhau» (DISC V3) — THUẦN, trình duyệt được `import type`. Không có câu nào kèm trục, chiều đảo hay phép tính (khoá chấm).
 */
export type MaKhia = "quyet" | "doi" | "noi" | "lam" | "ban";
export type Phia = "L" | "R";
/** `null` = trả lời đủ nhưng chưa nghiêng về phía nào. */
export type ViTri = Phia | null;

/** Câu trả lời làm căn cứ, theo ô khung của bộ đề: mã câu đã hỏi + mức đã chọn. Tối đa 10 câu mỗi bài. */
export type ChungCu = Readonly<Record<string, { readonly m: string; readonly v: number }>>;

export type NguoiVM = { readonly id: string; readonly ten: string; readonly laTre: boolean };

export type CanhVM = {
  readonly khia: MaKhia;
  /** «Khác cách quyết» · «Cùng làm kỹ». */
  readonly ten: string;
  readonly giong: boolean;
  /** Tình huống thường gặp. */
  readonly viDu: string;
  /** Hiện dưới nhãn «… có thể nghĩ». */
  readonly nghiA: string;
  readonly nghiB: string;
  readonly thuongNoi: string;
  readonly thuNoi: string;
  /** Ai nói câu «thử nói». */
  readonly aiNoi: string;
  /** Nhãn hành vi của từng người ở khía cạnh này. */
  readonly nhanA: string;
  readonly nhanB: string;
  /** Hai chiều: điều A thử với B, và điều B thử với A. Luôn khác nhau. */
  readonly viecA: string;
  readonly viecB: string;
  /** Câu trả lời thật làm căn cứ cho câu «thử nói». */
  readonly viSao: { readonly cau: string; readonly dap: string; readonly dau: string } | null;
  /** «Mới có một câu trả lời rõ…» khi căn cứ còn mỏng. */
  readonly mongCanCu: string | null;
  readonly hoatDong: { readonly ten: string; readonly cach: string };
};

export type KhiaCapVM = {
  readonly khia: MaKhia;
  readonly khi: string;
  readonly nhanL: string;
  readonly nhanR: string;
  readonly a: ViTri;
  readonly b: ViTri;
  readonly kieu: "khac" | "giong" | "tuy";
  readonly ten: string;
  readonly canh: CanhVM | null;
};

export type CapVM = {
  readonly khoa: string;
  readonly a: NguoiVM;
  readonly b: NguoiVM;
  readonly loai: "lon-con" | "hai-con" | "hai-lon";
  /** Câu tiêu đề hai vế; `null` khi chưa đủ căn cứ. */
  readonly tieuDe: readonly [string, string] | null;
  /** Nhãn ngắn trên đường nối. */
  readonly nhan: string;
  /** Khía cạnh hiện đầu tiên; `null` = cần hỏi thêm. */
  readonly chinh: MaKhia | null;
  readonly soGiong: number;
  readonly soKhac: number;
  /** Các khía cạnh đủ căn cứ, rõ nhất trước. */
  readonly thuTu: readonly MaKhia[];
  readonly khia: readonly KhiaCapVM[];
};

export type NetVM = {
  readonly khia: MaKhia;
  readonly khi: string;
  readonly nhanL: string;
  readonly nhanR: string;
  readonly o: Phia;
  readonly nhan: string;
  /** Với con: người lớn làm gì. Với người lớn: tự thử gì. */
  readonly viec: string;
  /** Chỉ có với con. */
  readonly noi: string | null;
  readonly canCu: readonly { readonly cau: string; readonly dap: string }[];
  readonly mong: boolean;
};

export type ChanDungVM = {
  readonly nguoi: NguoiVM;
  /** Một câu, từ hai nét rõ nhất. */
  readonly dongDau: string;
  /** Nét rõ nhất trước. */
  readonly net: readonly NetVM[];
  readonly manh: readonly string[];
  readonly hoTro: readonly string[];
  /** Giao tiếp · động lực · học tập (hoặc việc nhà) · góp ý · thay đổi. */
  readonly muc: readonly { readonly ten: string; readonly chu: string; readonly ro: boolean }[];
};

/* ── Trang công khai ─────────────────────────────────────────────────────── */
type KetQuaMotNguoi = import("@/lib/disc/ket-qua-cong-khai/kieu").KetQuaMotNguoi;
type NhomHienThi = import("@/lib/disc/ket-qua-cong-khai/kieu").NhomHienThi;

export type VaiLon = "me" | "bo" | "ba" | "ong" | "nguoi-than";
export type DeVM = { readonly ma: string; /** Lời dẫn của bộ đề; kết bằng «…» thì là nửa đầu của TỪNG câu. */ readonly cauDan: string; readonly thang: readonly { readonly gia: number; readonly nhan: string }[]; readonly cau: readonly { readonly id: string; readonly noiDung: string }[] };
export type BaiGui = { readonly maBoDe: string; readonly traLoi: Readonly<Record<string, number>> };
export type LonGui = { readonly vai: VaiLon; readonly bai: BaiGui };
export type ConGui = { readonly bacHoc: string; readonly duDu8?: boolean; readonly bai: BaiGui };

/** Phần của một người. `chanDung.net` rỗng ⇒ câu trả lời chưa nghiêng rõ, giao diện nói đúng như vậy. */
export type NguoiKetQua = { readonly chanDung: ChanDungVM; readonly bonNhom: KetQuaMotNguoi };
export type KetQuaNhaVM = {
  readonly lon: NguoiKetQua | null;
  readonly con: NguoiKetQua | null;
  /** Có khi đủ hai người. */
  readonly cap: CapVM | null;
  readonly nhom: readonly NhomHienThi[];
};
/** Ảnh minh hoạ ở trang giới thiệu: dựng bằng đúng động cơ của kết quả thật, từ câu trả lời mẫu. */
export type MinhHoaVM = { readonly ma: string; readonly nhan: string; readonly cap: CapVM };

/* ── Trong Cổng phụ huynh ────────────────────────────────────────────────── */
/** `du` = có câu trả lời để phân tích sâu · `cu` = ĐÃ có kết quả bốn nhóm, không có câu trả lời để phân tích sâu (không bao giờ gọi là chưa làm) · `chua-ro` = đã làm, chưa xác định được xu hướng nổi trội · `chua` = chưa làm. */
export type TrangThaiBai = "du" | "cu" | "chua-ro" | "chua";
/** Một lần làm chưa xác định được xu hướng: chỉ có ngày và ai trả lời, không điểm, không nhóm. */
export type LanChuaRoVM = { readonly id: string; readonly ngay: string; readonly gocNhin: boolean };
/** Kết quả bốn nhóm đang lưu của người `cu`: lấy nguyên điểm đã chấm, không suy thêm câu trả lời nào. */
export type KetQuaCuVM = { readonly nhan: string; readonly ngay: string; readonly gocNhin: boolean; readonly diem: readonly { readonly ten: string; readonly v: number }[] };
export type NguoiNhaVM = NguoiVM & { readonly vai: string; readonly trangThai: TrangThaiBai; readonly ketQuaCu: KetQuaCuVM | null; /** Mới nhất trước. */ readonly chuaRo: readonly LanChuaRoVM[] };
/** Cặp mà cả hai đã có kết quả nhưng chưa đủ để so từng khía cạnh ⇒ mở thẻ cặp bốn nhóm. */
export type CapCuVM = { readonly khoa: string; readonly a: NguoiVM; readonly b: NguoiVM; readonly canCapNhat: readonly NguoiVM[] };
export type LoiTinhHuong = { readonly dang: string; readonly thu: string; readonly noi: string; readonly tranh: string };
export type MaTinhHuong = "khong-muon-hoc" | "ngai-chia-se" | "hai-con" | "kho-gop-y";
export type LoiKhuyenTinhHuongVM = LoiTinhHuong & { readonly ve: readonly NguoiVM[]; readonly khia: MaKhia | null };
export type TinhHuongVM = { readonly ma: MaTinhHuong; readonly ten: string; readonly loi: readonly LoiKhuyenTinhHuongVM[] };

export type VaiThieu = "me" | "bo";
export type GoiYVM =
  /** Người chưa có kết quả: mở thẳng câu 1. `id` = null ⇒ chưa có trong sổ, tạo theo vai. */
  | { readonly loai: "lam-bai"; readonly ma: string; readonly tieuDe: string; readonly phu: string; readonly nut: string; readonly nhan: string; readonly nguoi: { readonly id: string | null; readonly vai: VaiThieu | null; readonly ten: string; readonly laTre: boolean }; readonly voi: NguoiVM | null; /** Đã có kết quả cũ, chỉ mời cập nhật. */ readonly daCo?: boolean }
  | { readonly loai: "hai-con" | "cap" | "hoat-dong"; readonly ma: string; readonly tieuDe: string; readonly phu: string; readonly nut: string; readonly nhan: string; readonly cap: string; readonly a: NguoiVM; readonly b: NguoiVM; readonly khia: MaKhia };

export type ChangVM = { readonly ma: string; readonly luc: string; readonly ai: readonly NguoiVM[]; readonly chu: string; readonly phu: string | null; readonly laCauNoi: boolean };
export type KeHoachTuanVM = { readonly cap: string; readonly a: NguoiVM; readonly b: NguoiVM; readonly chang: readonly ChangVM[] };

export type NhaVM = {
  readonly nguoi: readonly NguoiNhaVM[];
  readonly chanDung: Readonly<Record<string, ChanDungVM>>;
  readonly cap: readonly CapVM[];
  readonly capCu: readonly CapCuVM[];
  readonly tinhHuong: readonly TinhHuongVM[];
  readonly goiY: readonly GoiYVM[];
  readonly keHoach: readonly KeHoachTuanVM[];
  /** Mã việc đã đánh dấu thử, và phản hồi theo khoá cảnh. */
  readonly daThu: readonly string[];
  readonly phanHoi: Readonly<Record<string, "HOP" | "CHUA_HOP">>;
};
