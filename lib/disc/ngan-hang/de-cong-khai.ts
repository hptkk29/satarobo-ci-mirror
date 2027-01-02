import "server-only";
/**
 * ĐỀ 16 CÂU CHO TRANG CÔNG KHAI. Khách chưa có sổ nên không có vé: trình duyệt giữ mã câu của đề đang làm (để tải lại trang vẫn đúng đề) và mã câu đã
 * gặp trong máy (để bé thứ hai, hoặc lần làm lại, nhận đề khác). Máy chủ không giữ gì. Mã câu không mang trục hay chiều đảo.
 *
 * Chấm: mã câu → ô khung → chấm bằng đúng câu gốc của ô đó. Mỗi ô đúng một câu, thiếu/thừa/trùng ô là từ chối.
 */
import { randomUUID } from "node:crypto";

import { THU_TU } from "@/lib/disc/engine-goc/config/disc-thu-tu";
import type { MaBoDe } from "@/lib/disc/engine-goc/modules/core/bo-de/kieu";

import { bocDe, kiemKhung } from "./boc-de";
import { PHIEN_BAN_KHUNG_16 } from "./khung";
import { oKhungTheo, thangCua, timCauNganHang } from "./nap";

export type DeCongKhai = { ma: MaBoDe; cauDan: string; thang: { gia: number; nhan: string }[]; cau: { id: string; noiDung: string }[] };

export function deCongKhai(boDe: MaBoDe, yc: { maCau?: readonly string[]; tranh?: readonly string[]; nganHang: boolean }): DeCongKhai {
  const cu = yc.maCau && kiemKhung({ boDe, phienBanKhung: PHIEN_BAN_KHUNG_16, maCau: yc.maCau }).length === 0 ? yc.maCau : null;
  const goc = oKhungTheo(boDe, PHIEN_BAN_KHUNG_16)!;
  const maCau = cu ?? (yc.nganHang ? bocDe({ boDe, daThay: (yc.tranh ?? []).filter((m) => timCauNganHang(m)), hat: randomUUID(), rutGon: true }).maCau : goc);
  const thang = thangCua(boDe);
  return {
    ma: boDe,
    cauDan: thang.cauDan,
    thang: Array.from({ length: thang.mucToiDa }, (_, i) => ({ gia: i + 1, nhan: thang.nhan(i + 1) })),
    cau: maCau.map((id) => ({ id, noiDung: timCauNganHang(id)!.noiDung })),
  };
}

export type BaiVeGoc = { traLoi: Record<string, number>; maCau: string[]; laNganHang: boolean };

/** Đưa câu trả lời theo mã câu về ô khung. Mã lạ, sai bộ đề, hoặc hai câu cùng một ô ⇒ `null`. Bài toàn câu gốc ra nguyên như cũ. */
export function veOKhung(boDe: MaBoDe, traLoi: Readonly<Record<string, number>>): BaiVeGoc | null {
  const theoO = new Map<string, { m: string; v: number }>();
  for (const [m, v] of Object.entries(traLoi)) {
    const c = timCauNganHang(m);
    if (!c || c.boDe !== boDe || theoO.has(c.oKhung)) return null;
    theoO.set(c.oKhung, { m, v });
  }
  const o = THU_TU[boDe].filter((x) => theoO.has(x));
  return {
    traLoi: Object.fromEntries(o.map((x) => [x, theoO.get(x)!.v])),
    maCau: o.map((x) => theoO.get(x)!.m),
    laNganHang: o.some((x) => theoO.get(x)!.m !== x),
  };
}

export const PHIEN_BAN_DE_CONG_KHAI_NGAN_HANG = `nh:${PHIEN_BAN_KHUNG_16}`;
