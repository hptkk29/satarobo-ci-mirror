/**
 * TRẠNG THÁI HÀNH TRÌNH lưu ở `Lead.familyJourney` — THUẦN. Chỉ chứa BƯỚC đã qua, KHÔNG chứa câu trả lời / điểm DISC / lớp / tên.
 * Chỉ đi LÊN (không bao giờ lùi): một lượt chạy lại bước đầu không làm mất tiến độ đã có.
 */
export const BUOC_HANH_TRINH = ["BAT_DAU", "DA_CHON_VAI", "DA_CHON_LOP", "DA_CO_HO_SO", "DA_YEU_CAU_HO_SO"] as const;
export type BuocHanhTrinh = (typeof BUOC_HANH_TRINH)[number];

export function laBuocHanhTrinh(v: unknown): v is BuocHanhTrinh {
  return typeof v === "string" && (BUOC_HANH_TRINH as readonly string[]).includes(v);
}

/**
 * Bước sau khi gộp: lấy bước CAO hơn. `cu` NULL/rỗng ⇒ lấy `moi`.
 * `cu` là giá trị KHÔNG thuộc danh sách của luồng DISC (do luồng khác ghi: tài liệu, tài khoản, trải nghiệm…) ⇒ GIỮ NGUYÊN, không ghi đè.
 */
export function gopHanhTrinh(cu: string | null | undefined, moi: BuocHanhTrinh): BuocHanhTrinh | string {
  if (cu === null || cu === undefined || cu === "") return moi;
  if (!laBuocHanhTrinh(cu)) return cu;
  return BUOC_HANH_TRINH.indexOf(moi) > BUOC_HANH_TRINH.indexOf(cu) ? moi : cu;
}

export type TienDoGiaDinh = {
  readonly familyRole: string | null;
  readonly familyJourney: string | null;
  readonly familyProfileRequestedAt: Date | null;
};

/**
 * GỘP tiến độ «Góc gia đình» của lead phụ vào lead chính (`lib/lead/gop-lead.ts`) — THUẦN. Chỉ trả những trường CẦN ghi lên lead chính:
 *  - `familyRole`, `familyProfileRequestedAt`: GIỮ giá trị đã có ở lead chính, chỉ BỔ SUNG chỗ trống từ lead phụ;
 *  - `familyJourney`: chính trống ⇒ lấy của phụ; cả hai là bước DISC ⇒ lấy bước MUỘN hơn; một bên là giá trị luồng khác (không thuộc danh sách DISC)
 *    ⇒ GIỮ giá trị của chính (không ghi đè), không bao giờ hạ bước.
 * Không có gì để ghi ⇒ `{}`.
 */
export function gopTienDoGiaDinh(chinh: TienDoGiaDinh, phu: TienDoGiaDinh): Partial<TienDoGiaDinh> {
  const ra: { -readonly [K in keyof TienDoGiaDinh]?: TienDoGiaDinh[K] } = {};
  const trong = (v: string | null | undefined) => v === null || v === undefined || v === "";
  if (trong(chinh.familyRole) && !trong(phu.familyRole)) ra.familyRole = phu.familyRole;
  if (chinh.familyProfileRequestedAt === null && phu.familyProfileRequestedAt !== null) ra.familyProfileRequestedAt = phu.familyProfileRequestedAt;
  if (trong(chinh.familyJourney)) {
    if (!trong(phu.familyJourney)) ra.familyJourney = phu.familyJourney;
  } else if (laBuocHanhTrinh(chinh.familyJourney) && laBuocHanhTrinh(phu.familyJourney)) {
    const sau = gopHanhTrinh(chinh.familyJourney, phu.familyJourney);
    if (sau !== chinh.familyJourney) ra.familyJourney = sau;
  }
  return ra;
}
