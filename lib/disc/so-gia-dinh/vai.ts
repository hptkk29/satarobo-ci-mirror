/**
 * VAI TRONG NHÀ — bản KHÔNG phụ thuộc engine, dùng được ở client (lưới [ENG-P09]: file 'use client' không được import engine-goc).
 *
 * Thứ tự `VAI_GIA_DINH` là CỐ ĐỊNH VĨNH VIỄN (chỉ số được lưu ở `DiscThanhVien.vaiTro`; vai mới thêm vào CUỐI). Bản này là
 * SAO của `lib/disc/engine-goc/config/disc-gia-dinh.ts`; `vai.test.ts` [SG-VAI-01] khẳng định hai bản giống hệt nhau —
 * lệch là test đỏ, không phải bug câm.
 */
export const VAI_GIA_DINH = ["con", "me", "bo", "ba", "ong", "anh-chi-em", "nguoi-than", "khac"] as const;
export type VaiGiaDinh = (typeof VAI_GIA_DINH)[number];

export const CHU_VAI: Readonly<Record<VaiGiaDinh, string>> = {
  con: "Con",
  me: "Mẹ",
  bo: "Bố",
  ba: "Bà",
  ong: "Ông",
  "anh-chi-em": "Anh / chị / em",
  "nguoi-than": "Người thân",
  khac: "Khác",
};

/** Vai còn đang đi học ⇒ mới hỏi lớp. */
export function coHoiLop(vai: VaiGiaDinh): boolean {
  return vai === "con" || vai === "anh-chi-em";
}

/** Trẻ em? — vai «con» hoặc có lớp (đoán sai thì lệch về phía coi là người lớn; chủ ý của engine). */
export function laTreEm(vaiTro: string, lop?: string | null): boolean {
  return vaiTro === "con" || Boolean(lop);
}

export const LOP_MAM_NON = "mam-non";
export const LOP_TREN_12 = "tren-12";

/** Số lớp 1–12 của một giá trị `lop`; mầm non / trên 12 / rác ⇒ undefined. */
export function soLopCua(lop: string | null | undefined): number | undefined {
  if (lop === null || lop === undefined || lop === LOP_MAM_NON || lop === LOP_TREN_12) return undefined;
  const so = Number(lop);
  return Number.isInteger(so) && so >= 1 && so <= 12 ? so : undefined;
}

const TEN_MAC_DINH: Readonly<Partial<Record<VaiGiaDinh, string>>> = { con: "Bé", "anh-chi-em": "Anh chị em", khac: "Thành viên" };
/** Tên gọi khi ba mẹ không nhập: theo vai, trùng tên đã có thì đánh số («Bé», «Bé 2», «Bé 3»). */
export function tenTheoVai(vai: VaiGiaDinh, daCo: readonly string[]): string {
  const goc = TEN_MAC_DINH[vai] ?? CHU_VAI[vai];
  const co = new Set(daCo);
  let i = 1;
  while (co.has(i === 1 ? goc : `${goc} ${i}`)) i++;
  return i === 1 ? goc : `${goc} ${i}`;
}
