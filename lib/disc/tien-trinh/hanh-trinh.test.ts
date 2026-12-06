/**
 * [PP-GOP-*] gộp tiến độ «Góc gia đình» khi gộp hai lead (gop-lead.ts): giữ giá trị đã có, chỉ bổ sung chỗ trống, hành trình lấy bước muộn hơn.
 */
import { describe, expect, it } from "vitest";
import { gopHanhTrinh, gopTienDoGiaDinh, type TienDoGiaDinh } from "./hanh-trinh";

const T1 = new Date("2026-12-02T01:00:00Z");
const T2 = new Date("2026-12-02T05:00:00Z");
const td = (o: Partial<TienDoGiaDinh> = {}): TienDoGiaDinh => ({ familyRole: null, familyJourney: null, familyProfileRequestedAt: null, ...o });

describe("[PP-GOP-01] gopTienDoGiaDinh(chính, phụ) — chỉ trả trường CẦN ghi lên lead chính", () => {
  it("cả hai trống ⇒ không ghi gì", () => {
    expect(gopTienDoGiaDinh(td(), td())).toEqual({});
  });
  it("chính trống, phụ có ⇒ bổ sung cả ba", () => {
    expect(gopTienDoGiaDinh(td(), td({ familyRole: "ME", familyJourney: "DA_CO_HO_SO", familyProfileRequestedAt: T1 }))).toEqual({
      familyRole: "ME",
      familyJourney: "DA_CO_HO_SO",
      familyProfileRequestedAt: T1,
    });
  });
  it("vai + mốc: lead chính ĐÃ CÓ ⇒ GIỮ, không bị phụ đè (kể cả khác giá trị)", () => {
    expect(gopTienDoGiaDinh(td({ familyRole: "BO", familyProfileRequestedAt: T2 }), td({ familyRole: "ME", familyProfileRequestedAt: T1 }))).toEqual({});
  });
  it("chuỗi rỗng coi như trống", () => {
    expect(gopTienDoGiaDinh(td({ familyRole: "" }), td({ familyRole: "BA" }))).toEqual({ familyRole: "BA" });
  });
  it.each([
    ["DA_CHON_VAI", "DA_CO_HO_SO", "DA_CO_HO_SO"],
    ["DA_YEU_CAU_HO_SO", "BAT_DAU", null],
    ["BAT_DAU", "DA_YEU_CAU_HO_SO", "DA_YEU_CAU_HO_SO"],
  ])("hành trình chính=%s phụ=%s ⇒ lấy bước MUỘN hơn (ghi: %s)", (c, p, ghi) => {
    const r = gopTienDoGiaDinh(td({ familyJourney: c }), td({ familyJourney: p }));
    if (ghi === null) expect(r).toEqual({});
    else expect(r).toEqual({ familyJourney: ghi });
  });
  it("hành trình do LUỒNG KHÁC ghi (không thuộc danh sách DISC): bên chính GIỮ; bên phụ chỉ được lấy khi chính trống", () => {
    expect(gopTienDoGiaDinh(td({ familyJourney: "DA_NHAN_TAI_LIEU" }), td({ familyJourney: "DA_CO_HO_SO" }))).toEqual({});
    expect(gopTienDoGiaDinh(td({ familyJourney: "DA_CO_HO_SO" }), td({ familyJourney: "DA_DANG_KY_TAI_KHOAN" }))).toEqual({});
    expect(gopTienDoGiaDinh(td(), td({ familyJourney: "DA_DANG_KY_TAI_KHOAN" }))).toEqual({ familyJourney: "DA_DANG_KY_TAI_KHOAN" });
  });
  it("không đụng hàm đơn lẻ: gopHanhTrinh vẫn đi lên và giữ giá trị lạ", () => {
    expect(gopHanhTrinh("BAT_DAU", "DA_CHON_VAI")).toBe("DA_CHON_VAI");
    expect(gopHanhTrinh("DA_NHAN_TAI_LIEU", "BAT_DAU")).toBe("DA_NHAN_TAI_LIEU");
  });
});
