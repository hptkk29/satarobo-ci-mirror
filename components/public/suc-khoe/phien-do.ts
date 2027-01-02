/**
 * Bài thăm dò ĐANG LÀM DỞ của «Sổ sức khỏe gia đình» — chỉ dùng khi cờ V2 bật, để câu «làm dở vẫn tiếp tục được» là thật.
 * Khoá RIÊNG: không đụng định dạng của sổ cũ `sata.suc-khoe.v1`.
 */
import type { Phien, TraLoi } from "./kieu";
import { docBai, ghiBai, KHOA_PHIEN_DO } from "./kho-bai-do";

export { KHOA_PHIEN_DO };
export type SoPhienDo = Record<string, Phien>;

const laDoiTuong = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

export function docPhienDo(chuoi: string | null): SoPhienDo {
  if (!chuoi) return {};
  let tho: unknown;
  try {
    tho = JSON.parse(chuoi);
  } catch {
    return {};
  }
  const ra: SoPhienDo = {};
  if (!laDoiTuong(tho)) return ra;
  for (const [mid, p] of Object.entries(tho)) {
    if (!laDoiTuong(p) || !laDoiTuong(p.tl) || typeof p.buoc !== "number" || !Number.isInteger(p.buoc) || p.buoc < 0) continue;
    const tl: TraLoi = {};
    for (const [k, v] of Object.entries(p.tl)) if (typeof v === "string" || typeof v === "number") tl[k] = v;
    const xtl: Record<string, number> = {};
    if (laDoiTuong(p.xtl)) for (const [k, v] of Object.entries(p.xtl)) if (typeof v === "number") xtl[k] = v;
    ra[mid] = { mid, buoc: p.buoc, tl, xtl, xoay: Array.isArray(p.xoay) ? p.xoay.filter((x): x is string => typeof x === "string") : null, loi: "" };
  }
  return ra;
}

/** Nơi giữ (trong tab; trên máy chỉ khi phụ huynh chọn) do `kho-bai-do.ts` quyết. */
export function docPhienDoTuMay(): SoPhienDo {
  return docPhienDo(docBai(KHOA_PHIEN_DO));
}

export function ghiPhienDoVaoMay(so: SoPhienDo): void {
  ghiBai(KHOA_PHIEN_DO, Object.keys(so).length === 0 ? null : JSON.stringify(so));
}
