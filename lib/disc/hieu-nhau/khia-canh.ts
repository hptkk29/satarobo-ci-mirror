import "server-only";
/**
 * TỪ CÂU TRẢ LỜI ĐẾN NĂM KHÍA CẠNH HÀNH VI — hàm thuần, chỉ chạy ở máy chủ (bảng dưới là phép tính, không ra trình duyệt).
 *
 * Mỗi khía cạnh đọc đúng HAI ô khung của bộ đề (cả hai đều nằm trong bộ 16 câu, trừ `THCS-S4` chỉ có ở bộ đầy đủ). Câu của ngân hàng thay được cho ô
 * khung nào thì cùng họ hành vi với ô đó (`ngan-hang/khung.ts`), nên cùng một bảng dùng được cho đề gốc và đề bốc.
 * Người có cùng nhóm DISC mà trả lời khác nhau ở các ô này ⇒ khía cạnh khác nhau ⇒ báo cáo khác nhau.
 */
import { thangCua, timCauNganHang } from "@/lib/disc/ngan-hang/nap";
import type { MaBoDe } from "@/lib/disc/so-gia-dinh/kieu";

import type { ChungCu, MaKhia, Phia, ViTri } from "./kieu";
import { KHIA, THU_TU_KHIA, type O } from "./noi-dung";

type OKhia = {
  /** Mã ô khung. */
  readonly o: string;
  /** +1: trả lời «đúng» nghiêng về R; -1: nghiêng về L. */
  readonly h: 1 | -1;
  /** Nhãn khi câu đã hỏi là CÂU GỐC của ô. Câu bốc từ ngân hàng khác bối cảnh ⇒ dùng nhãn chung của khía cạnh. */
  readonly L: string;
  readonly R: string;
};

const o = (ma: string, h: 1 | -1, L: string, R: string): OKhia => ({ o: ma, h, L, R });

/** [câu a, câu b] — khớp hai ô lời khuyên `a` / `b` của `VOI_CON`. */
const BANG: Readonly<Record<MaBoDe, Readonly<Record<MaKhia, readonly [OKhia, OKhia]>>>> = {
  MN: {
    quyet: [o("MN-D5", 1, "Tự bắt đầu, không chờ bảo", "Chờ người lớn bảo"), o("MN-D1", -1, "Tự chọn trò chơi", "Ít khi bày trò trước")],
    doi: [o("MN-S2", 1, "Không cần biết trước", "Cần biết trước sẽ làm gì"), o("MN-S5", -1, "Thích đổi trò liên tục", "Không thích đổi liên tục")],
    noi: [o("MN-S1", 1, "Ít khi nhường đồ chơi", "Hay nhường đồ chơi"), o("MN-D3", -1, "Phản ứng ngay", "Ít khi phản ứng ngay")],
    lam: [o("MN-C3", 1, "Ít ngồi lâu một việc", "Ngồi lâu với việc tỉ mỉ"), o("MN-C5", -1, "Làm xong là bỏ đó", "Để ý cho gọn gàng")],
    ban: [o("MN-I5", 1, "Cần có bạn chơi cùng", "Chơi một mình rất lâu"), o("MN-I2", -1, "Bắt chuyện với người lạ", "Làm quen không vội")],
  },
  TH: {
    quyet: [o("TH-D5", 1, "Muốn tự chọn", "Để bạn chọn giúp"), o("TH-D1", -1, "Hay bày cách chơi", "Ít khi bày trò trước")],
    doi: [o("TH-S3", 1, "Không cần ngày nào cũng giống nhau", "Vui với việc quen thuộc"), o("TH-S5", -1, "Đổi lịch không ngại", "Khó chịu khi đổi lịch")],
    noi: [o("TH-D2", -1, "Hay xung phong", "Ít xung phong"), o("TH-D3", -1, "Thấy chưa đúng là nói", "Ít nói khi thấy chưa đúng")],
    lam: [o("TH-C2", 1, "Ít khi soát lại", "Soát lại mới nộp"), o("TH-C5", -1, "Làm nhanh cho xong", "Không làm vội")],
    ban: [o("TH-I5", 1, "Thích chơi đông bạn", "Thích chơi một mình"), o("TH-I2", -1, "Làm quen rất nhanh", "Làm quen không vội")],
  },
  THCS: {
    quyet: [o("THCS-D6", 1, "Muốn tự quyết", "Để bạn khác quyết"), o("THCS-D1", -1, "Hay chốt cách làm", "Ít khi chốt trước")],
    doi: [o("THCS-S4", 1, "Không cần biết trước", "Yên tâm khi biết trước"), o("THCS-S6", -1, "Bí bách khi lịch lặp lại", "Quen với lịch đều")],
    noi: [o("THCS-S3", 1, "Ít khi nhường phần mình thích", "Nhường để khỏi tranh cãi"), o("THCS-D3", -1, "Nói thẳng khi thấy sai", "Ít nói khi thấy sai")],
    lam: [o("THCS-C1", 1, "Ít khi dò lại", "Dò lại khi đã xong"), o("THCS-C6", -1, "Làm trước rồi tính sau", "Nghĩ trước rồi mới làm")],
    ban: [o("THCS-I6", 1, "Không mệt ở chỗ đông", "Mệt sau khi ở chỗ đông"), o("THCS-I1", -1, "Bắt chuyện không ngại", "Làm quen không vội")],
  },
  PH: {
    quyet: [o("PH-D6", 1, "Muốn tự quyết", "Để người khác quyết"), o("PH-D1", -1, "Hay là người chốt", "Ít khi là người chốt")],
    doi: [o("PH-S1", 1, "Không giữ nếp cứng", "Giữ nếp đều"), o("PH-S6", -1, "Thích đổi cho mới", "Không thích xáo trộn")],
    noi: [o("PH-S2", 1, "Ít khi nhường cho qua", "Hay nhường cho êm"), o("PH-D2", -1, "Nói thẳng vấn đề", "Ít khi nói thẳng")],
    lam: [o("PH-C1", 1, "Chọn nhanh", "Tìm hiểu kỹ rồi mới chọn"), o("PH-C2", 1, "Không quá để ý giấy tờ", "Giữ giấy tờ ngăn nắp")],
    ban: [o("PH-I6", 1, "Không ngại chỗ đông", "Ngại nói trước đông người"), o("PH-I1", -1, "Dễ bắt chuyện", "Bắt chuyện không vội")],
  },
  QS: {
    quyet: [o("QS-D4", 1, "Không đợi người khác quyết", "Đợi người khác quyết"), o("QS-D1", -1, "Tự quyết rồi mới báo", "Hay hỏi ý trước")],
    doi: [o("QS-S2", 1, "Không cần biết trước lịch", "Cần biết trước lịch"), o("QS-S4", -1, "Đổi lịch không ngại", "Khó chịu khi đổi lịch")],
    noi: [o("QS-S1", 1, "Ít khi nhường", "Nhường để khỏi tranh cãi"), o("QS-D3", -1, "Nói thẳng khi chưa đúng", "Ít nói khi chưa đúng")],
    lam: [o("QS-C1", 1, "Ít khi soát lại", "Soát lại mới nộp"), o("QS-C4", -1, "Làm trước rồi tính sau", "Không làm vội")],
    ban: [o("QS-I4", 1, "Không cần ở một mình", "Thích một mình sau khi đi chơi"), o("QS-I2", -1, "Làm quen rất nhanh", "Làm quen không vội")],
  },
};

/** Trung bình hai câu tới mức này mới coi là nghiêng về một phía. */
const NGUONG = 0.24;
/** Mới có MỘT câu (bộ 16 câu của THCS thiếu một ô) ⇒ câu đó phải nghiêng rõ. */
const NGUONG_MOT_CAU = 0.5;

/** Mã câu + mức của đúng những ô mà năm khía cạnh cần (tối đa 10). `maCau` là mã câu đã hỏi (gốc hoặc ngân hàng). */
export function rutChungCu(boDe: MaBoDe, traLoi: Readonly<Record<string, number>>): ChungCu {
  const can = new Set(THU_TU_KHIA.flatMap((k) => BANG[boDe][k].map((x) => x.o)));
  const ra: Record<string, { m: string; v: number }> = {};
  for (const [ma, v] of Object.entries(traLoi)) {
    const c = timCauNganHang(ma);
    if (c && c.boDe === boDe && can.has(c.oKhung)) ra[c.oKhung] = { m: ma, v };
  }
  return ra;
}

/** Đọc cột JSON từ DB: chỉ nhận ô khung đúng bộ đề, câu có thật và mức trong thang. Dòng hỏng bị bỏ, không ném. */
export function docChungCu(boDe: MaBoDe, tho: unknown): ChungCu | null {
  if (typeof tho !== "object" || tho === null || Array.isArray(tho)) return null;
  const toiDa = thangCua(boDe).mucToiDa;
  const ra: Record<string, { m: string; v: number }> = {};
  for (const [ma, x] of Object.entries(tho as Record<string, unknown>)) {
    const { m, v } = (typeof x === "object" && x !== null ? x : {}) as { m?: unknown; v?: unknown };
    if (typeof m !== "string" || typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > toiDa) continue;
    const c = timCauNganHang(m);
    if (c && c.boDe === boDe && c.oKhung === ma) ra[ma] = { m, v };
  }
  return Object.keys(ra).length > 0 ? ra : null;
}

export type CauCanCu = { readonly o: O; readonly nhan: string; readonly cau: string; readonly dap: string };
export type DocKhia = {
  readonly khia: MaKhia;
  readonly p: ViTri;
  /** Độ rõ 0–1. CHỈ để xếp thứ tự ở máy chủ, không bao giờ hiện ra thành số. */
  readonly ro: number;
  /** Những câu nghiêng cùng phía, rõ nhất trước. */
  readonly canCu: readonly CauCanCu[];
};

export function docKhia(boDe: MaBoDe, cc: ChungCu, khia: MaKhia): DocKhia {
  const thang = thangCua(boDe);
  const giua = (thang.mucToiDa + 1) / 2;
  const nua = (thang.mucToiDa - 1) / 2;
  const co = BANG[boDe][khia].flatMap((x, i) => {
    const t = cc[x.o];
    return t ? [{ x, o: (i === 0 ? "a" : "b") as O, t, s: (x.h * (t.v - giua)) / nua }] : [];
  });
  if (co.length === 0) return { khia, p: null, ro: 0, canCu: [] };
  const s = co.reduce((tong, c) => tong + c.s, 0) / co.length;
  const p: ViTri = Math.abs(s) < (co.length === 1 ? NGUONG_MOT_CAU : NGUONG) ? null : s > 0 ? "R" : "L";
  if (!p) return { khia, p, ro: 0, canCu: [] };
  const canCu = co
    .filter((c) => c.s * s > 0)
    .sort((m, n) => Math.abs(n.s) - Math.abs(m.s))
    .map((c): CauCanCu => ({
      o: c.o,
      nhan: c.t.m === c.x.o ? c.x[p] : KHIA[khia][p],
      cau: timCauNganHang(c.t.m)?.noiDung ?? "",
      dap: thang.nhan(c.t.v),
    }));
  return { khia, p, ro: Math.abs(s), canCu };
}

export function docNamKhia(boDe: MaBoDe, cc: ChungCu): Readonly<Record<MaKhia, DocKhia>> {
  return Object.fromEntries(THU_TU_KHIA.map((k) => [k, docKhia(boDe, cc, k)])) as Record<MaKhia, DocKhia>;
}

/** Các khía cạnh đã nghiêng rõ, rõ nhất trước (bằng nhau thì theo thứ tự cố định). */
export function netRo(doc: Readonly<Record<MaKhia, DocKhia>>): MaKhia[] {
  return THU_TU_KHIA.filter((k) => doc[k].p !== null).sort((a, b) => doc[b].ro - doc[a].ro);
}

export type { Phia };
