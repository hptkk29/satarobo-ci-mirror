import "server-only";
/**
 * GHÉP HAI NGƯỜI và CHÂN DUNG MỘT NGƯỜI — hàm thuần. Mọi câu đều suy từ câu trả lời thật của đúng những người đó; thiếu căn cứ thì nói là cần quan sát
 * thêm. Không có chỉ số hợp nhau, không có phần trăm, không so ai tốt hơn.
 */
import type { MaBoDe, VaiGiaDinh } from "@/lib/disc/so-gia-dinh/kieu";
import { soLopCua } from "@/lib/disc/so-gia-dinh/vai";

import type { CanhVM, CapVM, ChanDungVM, ChungCu, KhiaCapVM, MaKhia, NetVM, NguoiVM, Phia } from "./kieu";
import { docNamKhia, netRo, type DocKhia } from "./khia-canh";
import { CON_THU, DIEM_MANH, HAI_CON, HAI_LON, HOAT_DONG, KHIA, LON_CON, LON_CON_THU, LON_THU, THU_TU_KHIA, VOI_CON } from "./noi-dung";
import { CHUA_RO, CON_THU_2, HO_TRO_CON, HO_TRO_LON, LON_BE, LON_BE_THU, LON_TEEN, LON_THU_2, MUC_CON, MUC_LON, VOI_BE, VOI_TEEN } from "./noi-dung-them";

export type NguoiVao = {
  readonly id: string;
  readonly ten: string;
  readonly vaiTro: VaiGiaDinh;
  readonly laTre: boolean;
  readonly tuoi: number | null;
  readonly lop: string | null;
  readonly boDe: MaBoDe;
  readonly chungCu: ChungCu;
};

export type Nguoi = NguoiVao & { readonly doc: Readonly<Record<MaKhia, DocKhia>>; readonly tuoiDung: number };

/** Tuổi để chọn câu nói cho hợp lứa. Không có năm sinh thì ước theo lớp, rồi theo bộ đề. Không hiện ra màn hình. */
function tuoiDungCho(n: Pick<NguoiVao, "tuoi" | "lop" | "boDe">): number {
  if (n.tuoi !== null) return n.tuoi;
  const lop = soLopCua(n.lop);
  if (lop !== undefined) return lop + 5;
  return { MN: 5, TH: 9, THCS: 13, QS: 10, PH: 35 }[n.boDe];
}

export function dungNguoi(n: NguoiVao): Nguoi {
  return { ...n, doc: docNamKhia(n.boDe, n.chungCu), tuoiDung: tuoiDungCho(n) };
}

const hoa = (s: string) => (s ? s.charAt(0).toLocaleUpperCase("vi-VN") + s.slice(1) : s);
/** Tên mặc định theo vai («Mẹ», «Bé 1») viết thường khi đứng giữa câu; tên riêng giữ nguyên. */
export const giuaCau = (ten: string) => (/^(?:(?:Bé|Con)(?: \d+)?|Mẹ|Bố|Ông|Bà)$/.test(ten) ? ten.charAt(0).toLocaleLowerCase("vi-VN") + ten.slice(1) : ten);

const VAI_GOI: Partial<Record<VaiGiaDinh, readonly [string, string]>> = { me: ["mẹ", "mẹ con"], bo: ["bố", "bố con"], ong: ["ông", "ông cháu"], ba: ["bà", "bà cháu"] };
/** Người lớn tự xưng khi nói với con. Vai không có từ xưng chắc chắn ⇒ dùng tên gọi trong sổ. */
const xungVoiCon = (n: Pick<Nguoi, "vaiTro" | "ten">) => VAI_GOI[n.vaiTro]?.[0] ?? giuaCau(n.ten);

type Thay = Readonly<Record<string, string>>;
const dien = (s: string, t: Thay) => s.replace(/\{([A-Za-z]+)\}/g, (_, k: string) => t[k] ?? "");

function thayLonCon(lon: Pick<Nguoi, "vaiTro" | "ten">, con: Pick<Nguoi, "ten">): Thay {
  const a = xungVoiCon(lon);
  return { a, A: hoa(a), ac: VAI_GOI[lon.vaiTro]?.[1] ?? "người", b: giuaCau(con.ten), B: con.ten };
}

const vm = (n: Pick<Nguoi, "id" | "ten" | "laTre">): NguoiVM => ({ id: n.id, ten: n.ten, laTre: n.laTre });
const BE = (n: Nguoi) => n.boDe === "MN" || n.tuoiDung < 6;
const TEEN = (n: Nguoi) => n.tuoiDung >= 12;

/** Người lớn làm gì và nói gì với đứa trẻ này ở khía cạnh này, theo đúng câu trả lời rõ nhất của em. */
function voiCon(con: Nguoi, k: MaKhia, p: Phia): { viec: string; noi: string } {
  const o = con.doc[k].canCu[0]?.o ?? "a";
  const goc = VOI_CON[k][p][o];
  if (BE(con)) {
    const be = VOI_BE[k]?.[p]?.[o];
    return be ?? { viec: goc.viec, noi: goc.noi[0] };
  }
  const teen = TEEN(con) ? VOI_TEEN[k]?.[p]?.[o] : undefined;
  return { viec: goc.viec, noi: teen ?? goc.noi[con.tuoiDung >= 9 ? 1 : 0] };
}

const nhanCua = (n: Nguoi, k: MaKhia, p: Phia) => n.doc[k].canCu[0]?.nhan ?? KHIA[k][p];

function mongCanCu(a: Nguoi, b: Nguoi, k: MaKhia): string | null {
  const t = [a, b].filter((n) => n.doc[k].canCu.length < 2);
  if (t.length === 0) return null;
  return `${t.map((n, i) => (i ? giuaCau(n.ten) : n.ten)).join(" và ")} mới có một câu trả lời rõ về chuyện này. Cần quan sát thêm.`;
}

/** Câu trả lời thật đứng sau câu «thử nói». Bộ mầm non và bộ quan sát là người lớn trả lời hộ ⇒ nói đúng như vậy. */
function viSao(n: Nguoi, k: MaKhia): CanhVM["viSao"] {
  const c = n.doc[k].canCu[0];
  if (!c) return null;
  const dau = n.boDe === "MN" || n.boDe === "QS" ? `Ba mẹ trả lời về ${giuaCau(n.ten)}` : n.laTre ? `${n.ten} trả lời` : `${n.ten} tự nhận`;
  return { dau, cau: c.cau, dap: c.dap };
}

function canhLonCon(a: Nguoi, b: Nguoi, k: MaKhia, pa: Phia, pb: Phia, ten: string): CanhVM {
  const cap = `${pa}${pb}` as const;
  const t = thayLonCon(a, b);
  const be = BE(b);
  const bo = (be ? LON_BE[k]?.[cap] : TEEN(b) ? LON_TEEN[k]?.[cap] : undefined) ?? LON_CON[k][cap];
  const vc = voiCon(b, k, pb);
  const thu = (be ? LON_BE_THU[k]?.[cap] : undefined) ?? LON_CON_THU[k]?.[cap] ?? vc.noi;
  const hd = HOAT_DONG[k][pa === pb ? pa : "khac"];
  return {
    khia: k, ten, giong: pa === pb,
    viDu: hoa(dien(bo[0], t)), nghiA: hoa(dien(bo[1], t)), nghiB: hoa(dien(bo[2], t)), thuongNoi: hoa(dien(bo[3], t)), thuNoi: hoa(dien(thu, t)),
    aiNoi: a.id, nhanA: nhanCua(a, k, pa), nhanB: nhanCua(b, k, pb),
    viecA: hoa(dien(vc.viec, t)), viecB: CON_THU[k][pb],
    viSao: viSao(b, k), mongCanCu: mongCanCu(a, b, k), hoatDong: { ten: hd[0], cach: hd[1] },
  };
}

function canhCungVe(a: Nguoi, b: Nguoi, k: MaKhia, pa: Phia, pb: Phia, ten: string): CanhVM {
  const khac = pa !== pb;
  const l = khac && pa === "R" ? b : a;
  const r = l === a ? b : a;
  const bo = (a.laTre ? HAI_CON : HAI_LON)[k][khac ? "LR" : (`${pa}${pa}` as "LL" | "RR")];
  // Chỉ bố và mẹ mới có cách gọi chắc chắn; cặp người lớn khác dùng «mình» và tên gọi.
  const boMe = !a.laTre && [a.vaiTro, b.vaiTro].sort().join() === "bo,me";
  const xl = boMe ? (l.vaiTro === "me" ? "em" : "anh") : "mình";
  const yl = boMe ? (l.vaiTro === "me" ? "anh" : "em") : giuaCau(r.ten);
  const t: Thay = { L: l.ten, R: r.ten, l: giuaCau(l.ten), r: giuaCau(r.ten), xl, Xl: hoa(xl), yl, Yl: hoa(yl) };
  // {L}/{R} đứng giữa câu ⇒ dạng viết giữa câu («bé 1», không phải «Bé 1»).
  const giua = (s: string) => s.replace(/(?<!^)(?<![.!?] )\{([LR])\}/g, (_, k: string) => `{${k.toLowerCase()}}`);
  const [viDu, nghiL, nghiR, thuongNoi, thuNoi] = bo.map((s) => hoa(dien(giua(s), t))) as [string, string, string, string, string];
  const hd = HOAT_DONG[k][khac ? "khac" : pa];
  const thu = a.laTre ? CON_THU : LON_THU;
  const thu2 = a.laTre ? CON_THU_2 : LON_THU_2;
  return {
    khia: k, ten, giong: !khac, viDu,
    nghiA: l === a ? nghiL : nghiR, nghiB: l === a ? nghiR : nghiL,
    thuongNoi, thuNoi, aiNoi: l.id, nhanA: nhanCua(a, k, pa), nhanB: nhanCua(b, k, pb),
    viecA: thu[k][pa], viecB: khac ? thu[k][pb] : thu2[k][pb],
    viSao: viSao(r, k), mongCanCu: mongCanCu(a, b, k), hoatDong: { ten: hd[0], cach: hd[1] },
  };
}

const HANG: Readonly<Record<VaiGiaDinh, number>> = { me: 0, bo: 1, ba: 2, ong: 3, "nguoi-than": 4, khac: 5, "anh-chi-em": 6, con: 7 };
/** Người lớn đứng trước con; cùng loại thì theo vai rồi theo thứ tự trong sổ (thứ tự mảng đưa vào). */
export function xepCap(x: Nguoi, y: Nguoi): readonly [Nguoi, Nguoi] {
  if (x.laTre !== y.laTre) return x.laTre ? [y, x] : [x, y];
  return HANG[x.vaiTro] <= HANG[y.vaiTro] ? [x, y] : [y, x];
}

/** Khoá của một cặp, không phụ thuộc thứ tự. */
export const khoaCap = (x: string, y: string) => [x, y].sort().join("~");

export function dungCap(x: Nguoi, y: Nguoi, uuTien?: MaKhia): CapVM {
  const [a, b] = xepCap(x, y);
  const loai = a.laTre ? "hai-con" : b.laTre ? "lon-con" : "hai-lon";
  const khia = THU_TU_KHIA.map((k): KhiaCapVM => {
    const c = KHIA[k];
    const pa = a.doc[k].p;
    const pb = b.doc[k].p;
    const goc = { khia: k, khi: c.khi, nhanL: c.L, nhanR: c.R, a: pa, b: pb };
    if (!pa || !pb) return { ...goc, kieu: "tuy", ten: c.khi, canh: null };
    const giong = pa === pb;
    const ten = giong ? (pa === "L" ? c.cL : c.cR) : c.khac;
    return { ...goc, kieu: giong ? "giong" : "khac", ten, canh: loai === "lon-con" ? canhLonCon(a, b, k, pa, pb, ten) : canhCungVe(a, b, k, pa, pb, ten) };
  });
  const ro = (k: MaKhia) => a.doc[k].ro + b.doc[k].ro;
  const co = khia.filter((d) => d.canh).sort((m, n) => ro(n.khia) - ro(m.khia) || Number(n.kieu === "khac") - Number(m.kieu === "khac"));
  const chinh = co.find((d) => d.khia === uuTien) ?? co[0] ?? null;
  let tieuDe: [string, string] | null = null;
  if (chinh) {
    const c = KHIA[chinh.khia];
    const ve = (p: Phia | null) => c.cau[p === "L" ? 0 : 1];
    tieuDe = chinh.kieu === "khac" ? [`${a.ten} ${ve(chinh.a)}.`, `${b.ten} ${ve(chinh.b)}.`] : [`${a.ten} và ${giuaCau(b.ten)}`, `${chinh.ten.charAt(0).toLocaleLowerCase("vi-VN")}${chinh.ten.slice(1)}.`];
  }
  return {
    khoa: khoaCap(a.id, b.id), a: vm(a), b: vm(b), loai, tieuDe,
    nhan: chinh?.ten ?? "Cần hỏi thêm vài câu", chinh: chinh?.khia ?? null,
    soGiong: co.filter((d) => d.kieu === "giong").length, soKhac: co.filter((d) => d.kieu === "khac").length,
    thuTu: co.map((d) => d.khia), khia,
  };
}

/** Mọi cặp trong nhà. Mỗi cặp nêu một điều rõ trên bản đồ, ưu tiên điều chưa cặp nào nêu. */
export function moiCap(nguoi: readonly Nguoi[]): CapVM[] {
  const cap: [Nguoi, Nguoi][] = nguoi.flatMap((x, i) => nguoi.slice(i + 1).map((y): [Nguoi, Nguoi] => [x, y]));
  const dem = new Map<MaKhia, number>();
  const ra = new Map<string, CapVM>();
  for (const [x, y] of [...cap].sort((p, q) => Number(q[0].laTre !== q[1].laTre) - Number(p[0].laTre !== p[1].laTre))) {
    const goc = dungCap(x, y);
    const tru = (k: MaKhia) => x.doc[k].ro + y.doc[k].ro - 0.6 * (dem.get(k) ?? 0);
    const k = [...goc.thuTu].sort((m, n) => tru(n) - tru(m))[0];
    if (k) dem.set(k, (dem.get(k) ?? 0) + 1);
    ra.set(goc.khoa, k && k !== goc.chinh ? dungCap(x, y, k) : goc);
  }
  return cap.map(([x, y]) => ra.get(khoaCap(x.id, y.id))!);
}

/* ── Chân dung một người ─────────────────────────────────────────────────── */

export function dungChanDung(n: Nguoi, nguoiNoi: Pick<Nguoi, "vaiTro" | "ten"> | null): ChanDungVM {
  // Chưa biết ai đọc ⇒ xưng «ba mẹ».
  const t: Thay = nguoiNoi ? thayLonCon(nguoiNoi, n) : { a: "ba mẹ", A: "Ba mẹ", ac: "người", b: giuaCau(n.ten), B: n.ten };
  const ks = netRo(n.doc);
  const net = ks.map((k): NetVM => {
    const p = n.doc[k].p!;
    const vc = n.laTre ? voiCon(n, k, p) : null;
    return {
      khia: k, khi: KHIA[k].khi, nhanL: KHIA[k].L, nhanR: KHIA[k].R, o: p, nhan: nhanCua(n, k, p),
      viec: vc ? hoa(dien(vc.viec, t)) : LON_THU[k][p], noi: vc ? hoa(dien(vc.noi, t)) : null,
      canCu: n.doc[k].canCu.map((c) => ({ cau: c.cau, dap: c.dap })), mong: n.doc[k].canCu.length < 2,
    };
  });
  const ve = (k: MaKhia) => KHIA[k].cau[n.doc[k].p === "L" ? 0 : 1];
  const dongDau = ks.length >= 2 ? `${n.ten} ${ve(ks[0]!)}, ${ve(ks[1]!)}.` : ks.length === 1 ? `${n.ten} ${ve(ks[0]!)}.` : `Câu trả lời của ${giuaCau(n.ten)} chưa nghiêng rõ về phía nào.`;
  return {
    nguoi: vm(n), dongDau, net,
    manh: ks.slice(0, 3).map((k) => DIEM_MANH[k][n.doc[k].p!]),
    hoTro: ks.slice(0, 3).map((k) => (n.laTre ? HO_TRO_CON : HO_TRO_LON)[k][n.doc[k].p!]),
    muc: (n.laTre ? MUC_CON : MUC_LON).map((m) => {
      const p = n.doc[m.khia].p;
      return { ten: m.ten, chu: p ? hoa(dien(m[p], t)) : CHUA_RO, ro: p !== null };
    }),
  };
}

export { dien, hoa, thayLonCon, xungVoiCon };
