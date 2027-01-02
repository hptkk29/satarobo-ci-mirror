/**
 * PS-v3 KHUNG — MỘT nguồn cho thanh điều hướng V3 (header máy tính + menu Mobile Web cùng đọc từ đây, tránh lớp lỗi [PUBLIC-NAV-T02]).
 *
 * THUẦN: không đọc cờ, không đọc env (PS3-CO-03). Cờ cổng thông tin (`discEnabled`, `congThongTin`) do layout đọc ở server rồi truyền vào.
 * Thứ tự theo khung Figma «SR/Header Desktop»: Trang chủ · Khoá học ▾ · Học cụ · Góc gia đình ▾ · Về chúng tôi · Tin tức · Nhượng quyền · Liên hệ.
 * Lệch có chủ đích so với Figma (ghi ở thân PR):
 *  - «Học cụ» ẨN theo hồ sơ BCT mục 4 (trang 404 bằng app/(public)/hoc-cu/layout.tsx).
 *  - «Về chúng tôi», «Nhượng quyền», «Đầu tư» gộp vào nhóm «Hệ sinh thái Sata» (Owner 02/01/2027).
 *  - Nhóm «Góc gia đình» đi qua `mucGocGiaDinh` (0 mục bật ⇒ không có nhóm, 1 mục ⇒ liên kết thường, ≥ 2 ⇒ nhóm) như `chenNhomGoc`.
 */
import { NOI_DUNG_KHOA } from "@/components/public/khoa-hoc/noi-dung-khoa";
import type { CoCongThongTin } from "@/lib/cong-thong-tin/nav";
import { mucGocGiaDinh, GOC_GIA_DINH_NHAN, type MucGoc } from "@/lib/public/goc-gia-dinh";
import { HREF_KHOA_ONLINE } from "@/lib/public/khoa-online-url";

export type MucNav =
  | { kieu: "lien-ket"; nhan: string; href: string }
  /** `hrefOnline` có ⇔ cờ `khoa-online` bật: bảng xổ thêm phần «Khoá online». */
  | { kieu: "khoa-hoc"; nhan: string; href: string; hrefOnline?: string }
  | { kieu: "goc"; nhan: string; nhom: readonly MucGoc[] }
  | { kieu: "he-sinh-thai"; nhan: string; nhom: readonly MucHeSinhThai[] };

/** Một phần của nhóm «Hệ sinh thái Sata». `href: null` = phần chưa mở: hiện tên kèm «Sắp ra mắt», KHÔNG phải liên kết. */
export type MucHeSinhThai = { ma: "ve-chung-toi" | "nhuong-quyen" | "dau-tu"; nhan: string; moTa: string; href: string | null };

export type MucKhoa = { href: string; ten: string; phu: string };
export type MegaKhoaHoc = { theoLop: readonly MucKhoa[]; luyenThi: readonly MucKhoa[]; laptrinh: MucKhoa };


/**
 * Cờ thương mại của khung: layout đọc ở server (`routeV3DuocGoiTen`, route phải được GỌI ĐÚNG TÊN — `*` không bật) rồi truyền xuống; khung không đọc cờ.
 * `khoaOnline` ⇔ trang `/khoa-online` có; `gioHang` ⇔ trang `/gio-hang` có. Giỏ chỉ chứa khoá online ⇒ lối vào giỏ cần CẢ HAI (`coLoiVaoGio`).
 */
export type CoThuongMai = { khoaOnline: boolean; gioHang: boolean };
export const coLoiVaoGio = (co: CoThuongMai): boolean => co.khoaOnline && co.gioHang;

/** Khoá theo năm (Sata3–7) và khoá luyện thi — thứ tự đúng khung Figma; tên, lớp lấy từ nội dung khoá của repo. */
const THEO_LOP = ["sata3", "sata4", "sata5", "sata6", "sata7"] as const;
const LUYEN_THI = ["sata1", "sata2", "combo-sata1-sata2", "sata8"] as const;

function mucKhoa(slug: string): MucKhoa {
  const k = NOI_DUNG_KHOA[slug];
  if (!k) throw new Error(`nav V3: thiếu nội dung khoá «${slug}»`);
  return { href: `/khoa-hoc/${slug}`, ten: k.loai === "combo" ? `${k.ma} ${k.ten}` : `${k.ma} · ${k.ten}`, phu: k.lop };
}

/** Phần «Học tại trung tâm» của bảng «Khoá học». Khoá online (kể cả luyện thi RoboSim R1/R2, bán trong `/khoa-online`) là phần thứ hai của CÙNG bảng, danh mục do server vẽ. */
export function dungMegaKhoaHoc(): MegaKhoaHoc {
  return {
    theoLop: THEO_LOP.map(mucKhoa),
    luyenThi: LUYEN_THI.map(mucKhoa),
    laptrinh: { href: "/khoa-hoc/laptrinhrobot", ten: "Lập trình Robot · lộ trình 5 năm", phu: "" },
  };
}

/** Mô tả ngắn của từng cột trong bảng «Góc gia đình» (khung Figma «Mega Góc gia đình»). */
export const MO_TA_GOC: Readonly<Record<MucGoc["ma"], string>> = {
  disc: "Hiểu con qua bốn nhóm tính cách, để nói chuyện với nhau dễ hơn.",
  "suc-khoe": "Khảo sát nhanh cho từng thành viên, có gợi ý theo độ tuổi.",
  "tu-sach": "Sách và tài liệu Sata Robo chọn cho ba mẹ và con.",
};

/** «Nhượng quyền» chỉ có khi cờ route `nhuong-quyen` được gọi đúng tên (trang 404 khi cờ tắt ⇒ không dựng liên kết chết). «Đầu tư» phát triển sau (Owner 02/01/2027). */
function dungHeSinhThai(coNhuongQuyen: boolean): MucHeSinhThai[] {
  return [
    { ma: "ve-chung-toi", nhan: "Về chúng tôi", moTa: "Câu chuyện, tầm nhìn và giá trị của Sata Robo.", href: "/ve-chung-toi" },
    ...(coNhuongQuyen ? [{ ma: "nhuong-quyen" as const, nhan: "Nhượng quyền", moTa: "Để lại thông tin nếu anh chị quan tâm hợp tác với Sata Robo.", href: "/nhuong-quyen" }] : []),
    { ma: "dau-tu", nhan: "Đầu tư", moTa: "Sắp ra mắt", href: null },
  ];
}

/**
 * `coKhoaOnline` (cờ route `khoa-online` được gọi đúng tên — layout đọc): có ⇒ mục «Khoá học» gộp thêm phần «Khoá online» (Owner 02/01/2027, thay mục riêng của 22/12);
 * không ⇒ KHÔNG có phần đó (không dựng liên kết chết). Danh mục do server component `danh-muc-online.tsx` vẽ (đọc DB fail-soft), nav vẫn THUẦN.
 */
export function dungMucNav(discEnabled: boolean, co: CoCongThongTin | undefined, coKhoaOnline = false, coNhuongQuyen = false, coDauTu = false): MucNav[] {
  const goc = mucGocGiaDinh(discEnabled, co);
  const mucGocNav: MucNav[] =
    goc.length === 0
      ? []
      : goc.length === 1
        ? [{ kieu: "lien-ket", nhan: goc[0]!.label, href: goc[0]!.href }]
        : [{ kieu: "goc", nhan: GOC_GIA_DINH_NHAN, nhom: goc }];
  return [
    { kieu: "lien-ket", nhan: "Trang chủ", href: "/" },
    { kieu: "khoa-hoc", nhan: "Khoá học", href: "/khoa-hoc", ...(coKhoaOnline ? { hrefOnline: HREF_KHOA_ONLINE } : {}) },
    ...mucGocNav,
    { kieu: "he-sinh-thai", nhan: "Hệ sinh thái Sata", nhom: dungHeSinhThai(coNhuongQuyen) },
    { kieu: "lien-ket", nhan: "Tin tức", href: "/tin-tuc" },
    { kieu: "lien-ket", nhan: "Liên hệ", href: "/lien-he" },
    ...(coDauTu ? [{ kieu: "lien-ket" as const, nhan: "Đầu tư", href: "/dau-tu" }] : []),
  ];
}

/** Mục đang đứng: `/` chỉ khớp đúng `/`; còn lại khớp tiền tố đường dẫn (`/khoa-hoc/sata3` thuộc «Khoá học»). */
export function dangO(pathname: string | null | undefined, href: string): boolean {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
