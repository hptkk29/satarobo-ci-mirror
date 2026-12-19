import "server-only";

/** PS-v3 — DTO binding TUYỂN DỤNG (zod strictObject). Dữ liệu từ `JobPosting` OPEN; chữ do quản trị gõ nên đi qua binding, KHÔNG qua props. */
import { z } from "zod";

/** Số tab lọc tối đa MỖI chiều = số luật CSS `:has(#id:checked)` trong `pub3-tuyen-dung.css` (0..SO_TAB_TOI_DA-1). Đủ cho mọi cơ sở/hình thức thực tế; vượt ⇒ phần dư chỉ thấy ở «Tất cả». */
export const SO_TAB_TOI_DA = 40;

const chuoi = (n: number) => z.string().max(n);
const tab = z.strictObject({ nhan: chuoi(80) });

export const danhSachViecLamDto = z.strictObject({
  email: chuoi(120),
  linkGuiCv: chuoi(400),
  tieuDeThuChuDong: chuoi(200),
  /** Tối đa `SO_TAB_TOI_DA` mỗi chiều (bộ lọc CSS có đúng chừng đó luật theo chỉ số). Ít hơn 2 giá trị khác nhau ⇒ mảng rỗng (không có gì để lọc). */
  tabHinhThuc: z.array(tab).max(SO_TAB_TOI_DA),
  tabDiaDiem: z.array(tab).max(SO_TAB_TOI_DA),
  viTri: z
    .array(
      z.strictObject({
        slug: chuoi(200),
        tieuDe: chuoi(300),
        boPhan: chuoi(120).nullable(),
        diaDiem: chuoi(200).nullable(),
        hinhThuc: chuoi(120).nullable(),
        luong: chuoi(200).nullable(),
        tomTat: chuoi(400),
        hanNop: chuoi(40).nullable(),
        /** Chỉ số trong `tabHinhThuc` / `tabDiaDiem`; -1 = không thuộc tab nào. */
        chiSoHinhThuc: z.number().int().min(-1).max(SO_TAB_TOI_DA - 1),
        chiSoDiaDiem: z.number().int().min(-1).max(SO_TAB_TOI_DA - 1),
      }),
    )
    .max(200),
});
export type DanhSachViecLamDto = z.infer<typeof danhSachViecLamDto>;

export const chiTietViecLamDto = z.strictObject({
  tieuDe: chuoi(300),
  boPhan: chuoi(120).nullable(),
  soLuong: z.number().int().min(1).max(999),
  tomTat: chuoi(400),
  thongTin: z.array(z.strictObject({ nhan: chuoi(60), giaTri: chuoi(300) })).max(8),
  doanMoTa: z.array(chuoi(4000)).max(60),
  khoi: z.array(z.strictObject({ tieuDe: chuoi(80), muc: z.array(chuoi(2000)).max(60) })).max(6),
  quyTrinh: z.array(z.strictObject({ so: chuoi(4), tieuDe: chuoi(80), moTa: chuoi(200) })).max(8),
  email: chuoi(120),
  linkEmail: chuoi(400),
  dienThoai: chuoi(40),
  dienThoaiTho: chuoi(40),
  khac: z.array(z.strictObject({ slug: chuoi(200), tieuDe: chuoi(300), boPhan: chuoi(120).nullable(), diaDiem: chuoi(200).nullable() })).max(3),
});
export type ChiTietViecLamDto = z.infer<typeof chiTietViecLamDto>;
