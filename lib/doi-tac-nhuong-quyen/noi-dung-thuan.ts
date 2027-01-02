/**
 * NỘI DUNG TRANG /nhuong-quyen — phần THUẦN cho trình sửa dạng FORM + luồng nháp → DUYỆT (Owner 10/12/2026 mục C: «form thân thiện thay JSON;
 * số liệu thương mại chỉ lên trang khi SUPER_ADMIN duyệt»). Client-safe: KHÔNG import `lib/public-site/noi-dung-trang.ts` (server-only) — schema Zod ở đó
 * vẫn là NGUỒN KIỂM duy nhất (action kiểm lại từng mục trước khi ghi); ở đây chỉ mô tả Ô NHẬP khớp schema đó (test [NQND-02] giữ hai bên không lệch).
 *
 * Ba pageKey (cùng bảng SitePageContent, contentKey "trang" cho nháp/lịch sử):
 *  - `nhuong-quyen`      — BẢN CHẠY, mỗi mục một dòng (binding công khai đọc, KHÔNG đổi). Chỉ luồng duyệt ghi vào đây.
 *  - `nhuong-quyen-nhap` — NHÁP cả trang `{ <mục>: object | null }`.
 *  - `nhuong-quyen-ls`   — LỊCH SỬ bản chạy trước mỗi lần duyệt (≤ 10).
 */
export const NQ_TRANG = "nhuong-quyen";
export const NQ_NHAP = "nhuong-quyen-nhap";
export const NQ_LS = "nhuong-quyen-ls";
export const NQ_KHOA_NHAP = "trang";
export const NQ_LS_TOI_DA = 10;

export const MUC_NQ = ["hero", "thong-ke", "co-hoi", "mo-hinh", "ho-tro", "phi", "quan-tri", "so-lieu-tinh", "lo-trinh", "hoi-dap", "dang-ky"] as const;
export type MucNq = (typeof MUC_NQ)[number];

export const NHAN_MUC_NQ: Record<MucNq, string> = {
  hero: "Đầu trang",
  "thong-ke": "Dải số liệu nổi bật",
  "co-hoi": "Cơ hội đầu tư",
  "mo-hinh": "Mô hình trung tâm (ảnh)",
  "ho-tro": "Hỗ trợ đến khai trương",
  phi: "Chính sách phí theo gói",
  "quan-tri": "Hệ thống quản trị",
  "so-lieu-tinh": "Số liệu theo tỉnh/thành",
  "lo-trinh": "Lộ trình từ ký đến khai trương",
  "hoi-dap": "Câu hỏi thường gặp",
  "dang-ky": "Khối nhận hồ sơ hợp tác",
};

/** Mục mang SỐ LIỆU THƯƠNG MẠI — người duyệt được nhắc soi kỹ. (Mọi mục đều phải qua duyệt mới lên trang.) */
export const MUC_CO_SO_LIEU: readonly MucNq[] = ["thong-ke", "phi", "so-lieu-tinh"];

export type BanTrangNq = Record<MucNq, Record<string, unknown> | null>;

export const banRong = (): BanTrangNq => Object.fromEntries(MUC_NQ.map((m) => [m, null])) as BanTrangNq;

const laObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** Chuỗi JSON nháp → bản trang. Hỏng ⇒ null (người gọi coi như không có nháp). Khoá mục lạ bị bỏ. */
export function phanTichBanNq(s: string | null | undefined): BanTrangNq | null {
  if (!s) return null;
  let x: unknown;
  try {
    x = JSON.parse(s);
  } catch {
    return null;
  }
  if (!laObject(x)) return null;
  const ra = banRong();
  for (const m of MUC_NQ) {
    const v = x[m];
    if (v === null || v === undefined) continue;
    if (!laObject(v)) return null;
    ra[m] = v;
  }
  return ra;
}

export const dongGoiBanNq = (b: BanTrangNq): string => JSON.stringify(Object.fromEntries(MUC_NQ.map((m) => [m, b[m]])));

/** Các dòng bản chạy (contentKey → contentValue) → bản trang. Dòng JSON hỏng ⇒ mục đó null. */
export function banTuDongChay(dong: readonly { contentKey: string; contentValue: string }[]): BanTrangNq {
  const ra = banRong();
  for (const d of dong) {
    if (!(MUC_NQ as readonly string[]).includes(d.contentKey)) continue;
    try {
      const v: unknown = JSON.parse(d.contentValue);
      if (laObject(v)) ra[d.contentKey as MucNq] = v;
    } catch {
      /* mục hỏng ⇒ coi như vắng */
    }
  }
  return ra;
}

/** Mục khác nhau giữa hai bản (so JSON chuẩn hoá theo thứ tự khoá). */
export function mucKhacNhau(a: BanTrangNq, b: BanTrangNq): MucNq[] {
  return MUC_NQ.filter((m) => chuoiChuan(a[m]) !== chuoiChuan(b[m]));
}

function chuoiChuan(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(chuoiChuan).join(",")}]`;
  if (laObject(x))
    return `{${Object.keys(x)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${chuoiChuan(x[k])}`)
      .join(",")}}`;
  return JSON.stringify(x ?? null);
}

// ── Lịch sử ─────────────────────────────────────────────────────────────────
export type MucLichSuNq = { luc: string; boi: string; ban: BanTrangNq };

export function phanTichLichSuNq(s: string | null | undefined): MucLichSuNq[] {
  if (!s) return [];
  try {
    const x: unknown = JSON.parse(s);
    if (!Array.isArray(x)) return [];
    const ra: MucLichSuNq[] = [];
    for (const e of x) {
      if (!laObject(e) || typeof e.luc !== "string" || typeof e.boi !== "string") continue;
      const ban = phanTichBanNq(JSON.stringify(e.ban));
      if (ban) ra.push({ luc: e.luc, boi: e.boi, ban });
    }
    return ra.slice(0, NQ_LS_TOI_DA);
  } catch {
    return [];
  }
}

export const dayVaoLichSuNq = (ls: MucLichSuNq[], m: MucLichSuNq): MucLichSuNq[] => [m, ...ls].slice(0, NQ_LS_TOI_DA);

// ── Mô tả ô nhập (khớp schema `MUC_NOI_DUNG["nhuong-quyen"]`) ────────────────
export type TruongNq =
  | { loai: "chu"; khoa: string; nhan: string; batBuoc: boolean; toiDa: number; dai?: boolean }
  | { loai: "nut"; khoa: string; nhan: string }
  | { loai: "ds"; khoa: string; nhan: string; tenPhanTu: string; toiThieu: number; toiDa: number; con: TruongNq[] }
  /** Danh sách chữ. `theo` = khoá danh sách ở GỐC mục quyết định số phần tử (vd giá trị mỗi dòng phí = số gói). */
  | { loai: "dsChu"; khoa: string; nhan: string; toiThieu: number; toiDa: number; toiDaKyTu: number; theo?: string }
  /** Lưới ô chữ: mỗi dòng có đúng số ô = độ dài danh sách `theo` (cột). */
  | { loai: "luoi"; khoa: string; nhan: string; toiThieu: number; toiDa: number; toiDaKyTu: number; theo: string };

const chu = (khoa: string, nhan: string, toiDa: number, batBuoc = false, dai = false): TruongNq => ({ loai: "chu", khoa, nhan, toiDa, batBuoc, dai });
const NHAN = chu("nhan", "Nhãn nhỏ phía trên", 80);
const TIEU_DE = chu("tieuDe", "Tiêu đề", 160, true);

export const TRUONG_MUC_NQ: Record<MucNq, TruongNq[]> = {
  hero: [
    NHAN,
    chu("tieuDe", "Tiêu đề", 200, true),
    chu("moTa", "Câu dẫn", 500, false, true),
    { loai: "nut", khoa: "nutChinh", nhan: "Nút chính" },
    { loai: "nut", khoa: "nutPhu", nhan: "Nút phụ" },
  ],
  "thong-ke": [
    {
      loai: "ds",
      khoa: "muc",
      nhan: "Các con số",
      tenPhanTu: "Số liệu",
      toiThieu: 1,
      toiDa: 4,
      con: [chu("giaTri", "Con số (vd 25+)", 40, true), chu("nhan", "Diễn giải", 160, true)],
    },
    chu("ghiChu", "Ghi chú nguồn số liệu", 400, false, true),
  ],
  "co-hoi": [
    NHAN,
    TIEU_DE,
    {
      loai: "ds",
      khoa: "muc",
      nhan: "Lý do",
      tenPhanTu: "Lý do",
      toiThieu: 1,
      toiDa: 6,
      con: [chu("tieuDe", "Tiêu đề", 160, true), chu("moTa", "Mô tả", 400, true, true), chu("nguon", "Nguồn", 240)],
    },
  ],
  "mo-hinh": [
    NHAN,
    TIEU_DE,
    chu("moTa", "Câu dẫn", 400, false, true),
    { loai: "ds", khoa: "muc", nhan: "Chữ từng ảnh, đúng thứ tự: mặt tiền, lễ tân, phòng tiểu học, phòng THCS, phòng làm việc", tenPhanTu: "Ảnh", toiThieu: 5, toiDa: 5, con: [chu("tieuDe", "Tiêu đề", 80, true), chu("moTa", "Mô tả", 160, false, true)] },
    chu("ghiChu", "Ghi chú", 300, false, true),
  ],
  "ho-tro": [NHAN, TIEU_DE, chu("moTa", "Câu dẫn", 400, false, true), { loai: "ds", khoa: "muc", nhan: "Các việc hỗ trợ", tenPhanTu: "Việc", toiThieu: 1, toiDa: 8, con: [chu("tieuDe", "Tiêu đề", 160, true), chu("moTa", "Mô tả", 300, false, true)] }],
  "quan-tri": [NHAN, TIEU_DE, chu("moTa", "Câu dẫn", 400, false, true), { loai: "ds", khoa: "muc", nhan: "Các module", tenPhanTu: "Module", toiThieu: 1, toiDa: 8, con: [chu("tieuDe", "Tiêu đề", 160, true), chu("moTa", "Mô tả", 300, false, true)] }],
  phi: [
    chu("nhan", "Nhãn nhỏ phía trên", 120),
    TIEU_DE,
    chu("moTa", "Câu dẫn", 400, false, true),
    { loai: "ds", khoa: "goi", nhan: "Các gói (cột của bảng)", tenPhanTu: "Gói", toiThieu: 1, toiDa: 4, con: [chu("ten", "Tên gói", 60, true), chu("nhan", "Nhãn gói", 60)] },
    {
      loai: "ds",
      khoa: "dong",
      nhan: "Các dòng phí",
      tenPhanTu: "Dòng",
      toiThieu: 1,
      toiDa: 12,
      con: [chu("nhan", "Hạng mục", 160, true), { loai: "dsChu", khoa: "giaTri", nhan: "Giá trị theo từng gói", toiThieu: 1, toiDa: 4, toiDaKyTu: 120, theo: "goi" }],
    },
    chu("ghiChu", "Ghi chú", 400, false, true),
    chu("luuY", "Lưu ý", 400, false, true),
  ],
  "so-lieu-tinh": [
    NHAN,
    TIEU_DE,
    chu("moTa", "Câu dẫn", 400, false, true),
    { loai: "dsChu", khoa: "cot", nhan: "Tên các cột", toiThieu: 2, toiDa: 8, toiDaKyTu: 80 },
    { loai: "luoi", khoa: "dong", nhan: "Các dòng số liệu", toiThieu: 1, toiDa: 60, toiDaKyTu: 120, theo: "cot" },
    chu("ghiChu", "Ghi chú", 400, false, true),
    chu("nguon", "Nguồn số liệu", 400, false, true),
  ],
  "lo-trinh": [
    NHAN,
    TIEU_DE,
    { loai: "ds", khoa: "buoc", nhan: "Các bước", tenPhanTu: "Bước", toiThieu: 1, toiDa: 8, con: [chu("tieuDe", "Tiêu đề", 160, true), chu("moTa", "Mô tả", 300, false, true)] },
    chu("ghiChu", "Ghi chú", 300, false, true),
  ],
  "hoi-dap": [
    chu("tieuDe", "Tiêu đề", 100, true),
    chu("moTa", "Câu dẫn", 300, false, true),
    { loai: "ds", khoa: "muc", nhan: "Câu hỏi", tenPhanTu: "Câu", toiThieu: 1, toiDa: 12, con: [chu("hoi", "Câu hỏi", 160, true), chu("dap", "Trả lời", 1200, true, true)] },
  ],
  "dang-ky": [
    NHAN,
    TIEU_DE,
    chu("moTa", "Câu dẫn", 500, false, true),
    chu("ghiChu", "Ghi chú dưới form", 400, false, true),
    chu("thanhCongTieuDe", "Tiêu đề khi gửi thành công", 100),
    chu("thanhCongMoTa", "Mô tả khi gửi thành công", 300, false, true),
  ],
};

const chuoi = (x: unknown): string => (typeof x === "string" ? x : "");
const mang = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

/** Giá trị RỖNG cho một nhóm ô (thêm mục mới / thêm phần tử danh sách). Ô bắt buộc = "" (máy chủ báo thiếu). */
export function taoRong(truong: readonly TruongNq[], goc?: Record<string, unknown>): Record<string, unknown> {
  const ra: Record<string, unknown> = {};
  for (const t of truong) {
    if (t.loai === "chu" && t.batBuoc) ra[t.khoa] = "";
    else if (t.loai === "ds") ra[t.khoa] = Array.from({ length: t.toiThieu }, () => taoRong(t.con, goc ?? ra));
    else if (t.loai === "dsChu") ra[t.khoa] = Array.from({ length: t.theo ? Math.max(1, mang((goc ?? ra)[t.theo]).length) : t.toiThieu }, () => "");
    else if (t.loai === "luoi") ra[t.khoa] = Array.from({ length: t.toiThieu }, () => Array.from({ length: Math.max(1, mang((goc ?? ra)[t.theo]).length) }, () => ""));
  }
  return ra;
}

/**
 * LÀM SẠCH giá trị form trước khi gửi: cắt khoảng trắng; ô TUỲ CHỌN để trống ⇒ bỏ khoá (không gửi ""); nút để trống cả hai ô ⇒ bỏ; khoá lạ ⇒ bỏ.
 * Ô bắt buộc để trống giữ "" để máy chủ báo đúng chỗ. KHÔNG làm rơi ô tuỳ chọn ĐÃ có chữ (test round-trip [NQND-01]).
 */
export function lamSach(truong: readonly TruongNq[], v: Record<string, unknown>): Record<string, unknown> {
  const ra: Record<string, unknown> = {};
  for (const t of truong) {
    const x = v[t.khoa];
    switch (t.loai) {
      case "chu": {
        const s = chuoi(x).trim();
        if (s || t.batBuoc) ra[t.khoa] = s;
        break;
      }
      case "nut": {
        const o = laObject(x) ? x : {};
        const nhan = chuoi(o.nhan).trim();
        const href = chuoi(o.href).trim();
        if (nhan || href) ra[t.khoa] = { nhan, href };
        break;
      }
      case "ds":
        ra[t.khoa] = mang(x).map((p) => lamSach(t.con, laObject(p) ? p : {}));
        break;
      case "dsChu":
        ra[t.khoa] = mang(x).map((s) => chuoi(s).trim());
        break;
      case "luoi":
        ra[t.khoa] = mang(x).map((d) => mang(d).map((s) => chuoi(s).trim()));
        break;
    }
  }
  return ra;
}

/** Đồng bộ số phần tử theo danh sách `theo` của GỐC mục (thêm/bớt gói ⇒ mỗi dòng phí thêm/bớt ô; thêm/bớt cột ⇒ mỗi dòng lưới thêm/bớt ô). */
export function dongBoTheo(truong: readonly TruongNq[], goc: Record<string, unknown>, v: Record<string, unknown> = goc): Record<string, unknown> {
  const ra: Record<string, unknown> = { ...v };
  const doDai = (theo: string) => mang(goc[theo]).length;
  const coDo = (a: unknown[], n: number, rong: () => unknown) => (a.length >= n ? a.slice(0, n) : [...a, ...Array.from({ length: n - a.length }, rong)]);
  for (const t of truong) {
    if (t.loai === "ds") ra[t.khoa] = mang(v[t.khoa]).map((p) => dongBoTheo(t.con, goc, laObject(p) ? p : {}));
    else if (t.loai === "dsChu" && t.theo) ra[t.khoa] = coDo(mang(v[t.khoa]), doDai(t.theo), () => "");
    else if (t.loai === "luoi") ra[t.khoa] = mang(v[t.khoa]).map((d) => coDo(mang(d), doDai(t.theo), () => ""));
  }
  return ra;
}
