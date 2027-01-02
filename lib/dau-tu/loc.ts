/**
 * Bốn bộ lọc của «Leads đầu tư» (tên · SĐT · tỉnh · ngày hẹn) + trạng thái, khoảng đăng ký, sắp xếp — THUẦN.
 * Tên và SĐT KHÔNG nằm trên địa chỉ trang (dữ liệu cá nhân) ⇒ giữ ở cookie; phần còn lại giữ trên URL.
 */
import { boDau, congNgay, homNayVN, laNgayHopLe, soDeTim, TRANG_THAI, type TrangThai } from "./thuan";

export const COOKIE_LOC = "dt_loc";
export const SO_DONG_TRANG = 20;

export type Loc = {
  tab: "funding" | "nhuong-quyen";
  ten: string;
  sdt: string;
  tinh: string[];
  tu: string;
  den: string;
  trangThai: TrangThai | "";
  dkTu: string;
  dkDen: string;
  sapXep: "moi" | "lich";
  trang: number;
};

type Tham = Record<string, string | string[] | undefined>;
const mot = (v: string | string[] | undefined) => (Array.isArray(v) ? (v[0] ?? "") : (v ?? ""));
const ngay = (v: string) => (laNgayHopLe(v) ? v : "");

export function docCookieLoc(raw: string | undefined): { ten: string; sdt: string } {
  try {
    const x = JSON.parse(raw ?? "{}") as { ten?: unknown; sdt?: unknown };
    return { ten: typeof x.ten === "string" ? x.ten.slice(0, 80) : "", sdt: typeof x.sdt === "string" ? x.sdt.slice(0, 30) : "" };
  } catch {
    return { ten: "", sdt: "" };
  }
}

export function docLoc(sp: Tham, cookie: { ten: string; sdt: string }): Loc {
  const tt = mot(sp.tt);
  const tinh = (Array.isArray(sp.tinh) ? sp.tinh : mot(sp.tinh).split(",")).filter((x) => /^\d{1,4}$/.test(x)).slice(0, 34);
  return {
    tab: mot(sp.tab) === "nhuong-quyen" ? "nhuong-quyen" : "funding",
    ...cookie,
    tinh,
    tu: ngay(mot(sp.tu)),
    den: ngay(mot(sp.den)),
    trangThai: (TRANG_THAI as readonly string[]).includes(tt) ? (tt as TrangThai) : "",
    dkTu: ngay(mot(sp.dkTu)),
    dkDen: ngay(mot(sp.dkDen)),
    sapXep: mot(sp.sx) === "lich" ? "lich" : "moi",
    trang: Math.max(1, Math.min(10_000, Number.parseInt(mot(sp.trang), 10) || 1)),
  };
}

/** Chuỗi truy vấn của bộ lọc (KHÔNG có tên / SĐT). */
export function locThanhQuery(l: Loc, doi: Partial<Loc> = {}): string {
  const x = { ...l, ...doi };
  const q = new URLSearchParams({ tab: x.tab });
  if (x.tinh.length) q.set("tinh", x.tinh.join(","));
  if (x.tu) q.set("tu", x.tu);
  if (x.den) q.set("den", x.den);
  if (x.trangThai) q.set("tt", x.trangThai);
  if (x.dkTu) q.set("dkTu", x.dkTu);
  if (x.dkDen) q.set("dkDen", x.dkDen);
  if (x.sapXep === "lich") q.set("sx", "lich");
  if (x.trang > 1) q.set("trang", String(x.trang));
  return q.toString();
}

/** Nút nhanh cho khoảng ngày hẹn. */
export function khoangNhanh(bay: Date = new Date()): { nhan: string; tu: string; den: string }[] {
  const homNay = homNayVN(bay);
  const dauThang = `${homNay.slice(0, 8)}01`;
  const cuoi = new Date(`${dauThang}T00:00:00Z`);
  cuoi.setUTCMonth(cuoi.getUTCMonth() + 1, 0);
  return [
    { nhan: "Hôm nay", tu: homNay, den: homNay },
    { nhan: "7 ngày tới", tu: homNay, den: congNgay(homNay, 7) },
    { nhan: "Tháng này", tu: dauThang, den: cuoi.toISOString().slice(0, 10) },
  ];
}

const dauNgayVN = (s: string) => new Date(`${s}T00:00:00+07:00`);

/** Điều kiện Prisma cho bảng Funding. */
export function whereFunding(l: Loc) {
  const ten = boDau(l.ten);
  const so = soDeTim(l.sdt);
  return {
    ...(ten ? { hoTenKhongDau: { contains: ten } } : {}),
    ...(so ? { phone: { contains: so } } : {}),
    ...(l.tinh.length ? { tinhMa: { in: l.tinh } } : {}),
    ...(l.tu || l.den ? { ngayGap: { ...(l.tu ? { gte: new Date(`${l.tu}T00:00:00Z`) } : {}), ...(l.den ? { lte: new Date(`${l.den}T00:00:00Z`) } : {}) } } : {}),
    ...(l.trangThai ? { trangThai: l.trangThai } : {}),
    ...(l.dkTu || l.dkDen
      ? { createdAt: { ...(l.dkTu ? { gte: dauNgayVN(l.dkTu) } : {}), ...(l.dkDen ? { lt: dauNgayVN(congNgay(l.dkDen, 1)) } : {}) } }
      : {}),
  };
}

/** Dòng nhượng quyền đã chuẩn hoá (hồ sơ đối tác + lead kiểu cũ) — lọc trong bộ nhớ vì hai nguồn không có cột bỏ dấu. */
export type DongNhuongQuyen = {
  id: string;
  nguonKho: "ho-so" | "lead-cu";
  taoLuc: Date;
  hoTen: string;
  phone: string;
  email: string | null;
  tinh: string | null;
  tinhMa: string | null;
  trangThai: string;
  /** Lịch hẹn yyyy-mm-dd (form /nhuong-quyen), null nếu chưa có. */
  ngayGap: string | null;
};

export function locNhuongQuyen(ds: DongNhuongQuyen[], l: Loc): DongNhuongQuyen[] {
  const ten = boDau(l.ten);
  const so = soDeTim(l.sdt);
  const tu = l.dkTu ? dauNgayVN(l.dkTu) : null;
  const den = l.dkDen ? dauNgayVN(congNgay(l.dkDen, 1)) : null;
  return ds
    .filter(
      (d) =>
        (!ten || boDau(d.hoTen).includes(ten)) &&
        (!so || d.phone.replace(/\D/g, "").includes(so)) &&
        (!l.tinh.length || (d.tinhMa !== null && l.tinh.includes(d.tinhMa))) &&
        // Lọc theo ngày hẹn: dòng chưa có lịch (đăng ký cũ) không khớp.
        (!l.tu || (d.ngayGap !== null && d.ngayGap >= l.tu)) &&
        (!l.den || (d.ngayGap !== null && d.ngayGap <= l.den)) &&
        (!tu || d.taoLuc >= tu) &&
        (!den || d.taoLuc < den),
    )
    .sort((a, b) => b.taoLuc.getTime() - a.taoLuc.getTime());
}
