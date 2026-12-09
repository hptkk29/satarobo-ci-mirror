/**
 * PS-v3 N-5b — lưới SEO VÀNG (ADR-PS-02 §7.2): so hai bản chụp SEO của site (mã trạng thái, title, description, canonical, robots meta, og:url, loại JSON-LD, số h1,
 * tập URL sitemap, thân robots.txt, redirect slug cũ) theo từng khoá phẳng.
 *
 * - Chế độ `tat` (cờ V3 TẮT): KHỚP TUYỆT ĐỐI, không dung sai.
 * - Chế độ `bat` (cờ V3 BẬT): chỉ lệch có trong tệp «lệch đã duyệt» (kèm lý do) mới qua; lệch lạ ⇒ lỗi; mục duyệt mà không xảy ra ⇒ cũng lỗi (tệp phải sạch).
 *
 * Hàm THUẦN, không IO, không `server-only` (nên KHÔNG đặt trong lib/public-site/, nơi mọi tệp mang server-only) (CLI `tests/seo-vang/so.ts` và vitest cùng import). Bản chụp sinh bởi `tests/seo-vang/chup.mjs`.
 */

export type Phang = Readonly<Record<string, string>>;

export type LechDaDuyet = {
  /** Khoá phẳng của lệch, vd `routes[/lien-he].title` hoặc `sitemap.urls+https://satarobo.vn/x`. */
  khoa: string;
  /** Giá trị cũ (V2) dạng chuỗi JSON; vắng ⇒ không ràng. */
  tu?: string;
  /** Giá trị mới (V3) dạng chuỗi JSON; vắng ⇒ không ràng. */
  den?: string;
  /** Lý do duyệt (≥ 10 ký tự) — bắt buộc. */
  lyDo: string;
};
export type TepLechDaDuyet = { ghiChu?: string; lech: readonly LechDaDuyet[] };

export type KetQuaSoVang = {
  /** Lệch không được phép (hoặc mục duyệt hỏng/thừa). Rỗng ⇒ đạt. */
  loi: string[];
  /** Lệch đã được duyệt (chỉ ở chế độ `bat`). */
  daDuyet: string[];
  soLech: number;
};

type Json = null | boolean | number | string | readonly Json[] | { readonly [k: string]: Json };
type Vang = {
  sitemap?: { status?: number; contentType?: string; urls?: readonly string[] };
  robotsTxt?: { status?: number; body?: string };
  routes?: Readonly<Record<string, Readonly<Record<string, Json>>>>;
  legacySlugRedirectsMeasured?: Readonly<Record<string, Readonly<Record<string, Json>>>>;
  routesFoundByLink?: readonly string[];
};

const chuoi = (v: unknown) => JSON.stringify(v === undefined ? null : v);

/** Làm phẳng bản chụp thành khoá → giá trị (chuỗi JSON). `count` của sitemap KHÔNG vào (suy ra từ `urls`); `meta` KHÔNG vào (đổi theo lượt chạy). */
export function lamPhang(vang: Vang): Phang {
  const ra: Record<string, string> = {};
  const s = vang.sitemap;
  if (s) {
    ra["sitemap.status"] = chuoi(s.status);
    ra["sitemap.contentType"] = chuoi(s.contentType);
    for (const u of s.urls ?? []) ra[`sitemap.urls+${u}`] = chuoi(true);
  }
  if (vang.robotsTxt) {
    ra["robotsTxt.status"] = chuoi(vang.robotsTxt.status);
    ra["robotsTxt.body"] = chuoi(vang.robotsTxt.body);
  }
  for (const [duong, rec] of Object.entries(vang.routes ?? {})) {
    ra[`routes[${duong}]`] = chuoi(true);
    for (const [truong, v] of Object.entries(rec)) ra[`routes[${duong}].${truong}`] = chuoi(truong === "jsonLdTypes" && Array.isArray(v) ? [...v].sort() : v);
  }
  for (const [duong, rec] of Object.entries(vang.legacySlugRedirectsMeasured ?? {})) {
    ra[`legacy[${duong}]`] = chuoi(true);
    for (const [truong, v] of Object.entries(rec)) ra[`legacy[${duong}].${truong}`] = chuoi(v);
  }
  for (const d of vang.routesFoundByLink ?? []) ra[`routesFoundByLink+${d}`] = chuoi(true);
  return ra;
}

export type Lech = { khoa: string; tu: string | undefined; den: string | undefined };

export function tinhLech(cu: Phang, moi: Phang): Lech[] {
  const khoa = [...new Set([...Object.keys(cu), ...Object.keys(moi)])].sort();
  const ra: Lech[] = [];
  for (const k of khoa) if (cu[k] !== moi[k]) ra.push({ khoa: k, tu: cu[k], den: moi[k] });
  return ra;
}

const khop = (d: LechDaDuyet, l: Lech) => d.khoa === l.khoa && (d.tu === undefined || d.tu === l.tu) && (d.den === undefined || d.den === l.den);
const tomTat = (l: Lech) => `${l.khoa}: ${l.tu ?? "(không có)"} → ${l.den ?? "(không có)"}`;

export function kiemTepDuyet(tep: TepLechDaDuyet): string[] {
  const loi: string[] = [];
  const thay = new Set<string>();
  tep.lech.forEach((d, i) => {
    if (typeof d.khoa !== "string" || d.khoa === "") loi.push(`lech[${i}]: thiếu khoá`);
    if (typeof d.lyDo !== "string" || d.lyDo.trim().length < 10) loi.push(`lech[${i}] (${d.khoa}): lý do duyệt phải ≥ 10 ký tự`);
    const dau = `${d.khoa}|${d.tu ?? "*"}|${d.den ?? "*"}`;
    if (thay.has(dau)) loi.push(`lech[${i}] (${d.khoa}): trùng mục duyệt`);
    thay.add(dau);
  });
  return loi;
}

/**
 * So `moi` với `cu` (vàng). `che` = "tat": mọi lệch là lỗi. `che` = "bat": lệch phải khớp một mục trong `duyet`; mục duyệt không dùng tới ⇒ lỗi.
 */
export function soVang(cu: Vang, moi: Vang, che: "tat" | "bat", duyet: TepLechDaDuyet = { lech: [] }): KetQuaSoVang {
  const lech = tinhLech(lamPhang(cu), lamPhang(moi));
  const loi: string[] = [];
  const daDuyet: string[] = [];
  if (che === "tat") {
    for (const l of lech) loi.push(`LỆCH (cờ TẮT phải khớp tuyệt đối): ${tomTat(l)}`);
    return { loi, daDuyet, soLech: lech.length };
  }
  loi.push(...kiemTepDuyet(duyet).map((m) => `tệp lệch đã duyệt hỏng: ${m}`));
  const dung = new Set<number>();
  for (const l of lech) {
    const i = duyet.lech.findIndex((d) => khop(d, l));
    if (i < 0) loi.push(`LỆCH CHƯA DUYỆT: ${tomTat(l)}`);
    else {
      dung.add(i);
      daDuyet.push(`${tomTat(l)} — ${duyet.lech[i]!.lyDo}`);
    }
  }
  duyet.lech.forEach((d, i) => {
    if (!dung.has(i)) loi.push(`MỤC DUYỆT THỪA (không còn lệch này): ${d.khoa}`);
  });
  return { loi, daDuyet, soLech: lech.length };
}
