/**
 * Leads đầu tư (Funding) — luật THUẦN dùng chung trình duyệt + máy chủ: ràng buộc biểu mẫu, cửa sổ ngày hẹn, nhãn, chuẩn hoá.
 * Nguồn yêu cầu: trang /dau-tu (vòng gọi vốn đầu năm 2027). Không import DB / env ở đây.
 */
import { z } from "zod";
import { canonicalPhone } from "@/lib/phone";

export const KHUNG_GIO = ["sang", "chieu", "toi"] as const;
export const NHAN_KHUNG_GIO: Record<(typeof KHUNG_GIO)[number], string> = {
  sang: "Sáng (8:30–11:30)",
  chieu: "Chiều (14:00–17:00)",
  toi: "Tối (19:00–21:00)",
};
export const HINH_THUC = ["truc-tiep", "truc-tuyen", "goi-dien"] as const;
export const NHAN_HINH_THUC: Record<(typeof HINH_THUC)[number], string> = {
  "truc-tiep": "Gặp trực tiếp tại Đà Nẵng",
  "truc-tuyen": "Họp trực tuyến",
  "goi-dien": "Gọi điện trao đổi trước",
};
export const HUONG_DONG_HANH = ["von", "quan-tri", "ket-noi", "tim-hieu"] as const;
export const NHAN_HUONG_DONG_HANH: Record<(typeof HUONG_DONG_HANH)[number], string> = {
  von: "Đồng hành về vốn",
  "quan-tri": "Góp quản trị, vận hành",
  "ket-noi": "Góp kết nối",
  "tim-hieu": "Đang tìm hiểu",
};
export const NGON_NGU = ["vi", "en"] as const;

export const TRANG_THAI = ["MOI", "DA_LIEN_HE", "DA_HEN", "DA_GAP", "DA_KY_BAO_MAT", "DANG_THAM_DINH", "DA_GOP_VON", "TAM_DUNG"] as const;
export type TrangThai = (typeof TRANG_THAI)[number];
export const NHAN_TRANG_THAI: Record<TrangThai, string> = {
  MOI: "Mới",
  DA_LIEN_HE: "Đã liên hệ",
  DA_HEN: "Đã hẹn",
  DA_GAP: "Đã gặp",
  DA_KY_BAO_MAT: "Đã ký bảo mật",
  DANG_THAM_DINH: "Đang thẩm định",
  DA_GOP_VON: "Đã góp vốn",
  TAM_DUNG: "Tạm dừng",
};

export const SO_NGAY_HEN_TOI_DA = 60;
export const PHIEN_BAN_DONG_Y = "dau-tu-2027-01";

/** Ngày hôm nay theo giờ Việt Nam, dạng yyyy-mm-dd. */
export function homNayVN(bay: Date = new Date()): string {
  return new Date(bay.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
}
export function congNgay(ngay: string, soNgay: number): string {
  const d = new Date(`${ngay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + soNgay);
  return d.toISOString().slice(0, 10);
}
/** Cửa sổ hẹn: từ ngày mai đến 60 ngày tới. */
export function cuaSoNgayHen(bay: Date = new Date()): { tu: string; den: string } {
  const homNay = homNayVN(bay);
  return { tu: congNgay(homNay, 1), den: congNgay(homNay, SO_NGAY_HEN_TOI_DA) };
}
export function laNgayHopLe(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && congNgay(s, 0) === s;
}
export function ngayHienThi(s: string): string {
  const [y, m, d] = s.split("-");
  return `${d}/${m}/${y}`;
}

/** Bỏ dấu + chữ thường — cột tìm tên và câu tìm đi qua cùng một hàm. */
export function boDau(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Phần số để tìm SĐT: bỏ ký tự thừa và đầu +84 / 84 / 0 (số lưu dạng `84…`). */
export function soDeTim(s: string): string {
  const so = s.replace(/\D/g, "");
  if (so.startsWith("84") && (so.length >= 10 || s.trim().startsWith("+"))) return so.slice(2);
  if (so.startsWith("0")) return so.slice(1);
  return so;
}
/** `84xxxxxxxxx` → `0xxxxxxxxx` để hiển thị. */
export function sdtNoiDia(s: string): string {
  return s.startsWith("84") && s.length === 11 ? `0${s.slice(2)}` : s;
}

const bo = (max: number, thongDiep: string) => z.string().trim().max(max, thongDiep);

/** Schema biểu mẫu — cửa sổ ngày hẹn tính theo `bay` để máy chủ và trình duyệt cùng một luật. */
export function taoSchemaDauTu(bay: () => Date = () => new Date()) {
  return z.object({
    hoTen: z.string().trim().min(2, "Vui lòng nhập họ và tên (ít nhất 2 ký tự)").max(80, "Họ và tên tối đa 80 ký tự"),
    sdt: z.string().trim().refine((v) => canonicalPhone(v) !== null, "Số điện thoại chưa đúng"),
    email: z.string().trim().toLowerCase().max(120, "Email quá dài").email("Email chưa đúng"),
    tinh: z.string().min(1, "Vui lòng chọn tỉnh, thành phố").max(4),
    donVi: bo(120, "Tối đa 120 ký tự"),
    ngayGap: z.string().refine((v) => {
      const { tu, den } = cuaSoNgayHen(bay());
      return laNgayHopLe(v) && v >= tu && v <= den;
    }, "Vui lòng chọn ngày từ ngày mai đến 60 ngày tới"),
    khungGio: z.enum(KHUNG_GIO, { message: "Vui lòng chọn khung giờ" }),
    hinhThuc: z.enum(HINH_THUC, { message: "Vui lòng chọn hình thức gặp" }),
    huongDongHanh: z.enum(HUONG_DONG_HANH).or(z.literal("")),
    noiDung: bo(1000, "Tối đa 1.000 ký tự"),
    ngonNgu: z.enum(NGON_NGU),
    dongY: z.boolean().refine((v) => v, "Vui lòng đánh dấu đồng ý để gửi"),
    website: z.string().max(200).optional(),
  });
}
export type GiaTriDauTu = z.input<ReturnType<typeof taoSchemaDauTu>>;

/** Phần máy chủ nhận thêm ngoài các ô người dùng điền. */
export const thongTinGuiSchema = z.object({
  eventId: z.string().trim().min(8).max(100),
  timeOnPage: z.number().int().min(0).max(86_400),
  nguon: z.record(z.string().max(40), z.string().max(2000)).optional(),
});

export const KHOA_NGUON = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "landingPage", "referrer"] as const;
export function locNguon(x: Record<string, string> | undefined): Record<string, string> | null {
  const ra: Record<string, string> = {};
  for (const k of KHOA_NGUON) {
    const v = x?.[k]?.trim();
    // Bỏ phần truy vấn của URL: tham số lạ có thể mang dữ liệu cá nhân.
    if (v) ra[k] = (k === "landingPage" || k === "referrer" ? v.split("?")[0]! : v).slice(0, 300);
  }
  return Object.keys(ra).length ? ra : null;
}

/** Ô CSV an toàn: chặn công thức Excel và thoát dấu nháy. */
export function oCsv(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
