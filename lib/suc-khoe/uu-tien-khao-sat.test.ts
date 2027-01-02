/**
 * [SK-UT-*] Cá nhân hoá gợi ý theo khảo sát (Owner 28/12/2026, A8).
 *   [SK-UT-01] mỗi luật trỏ đúng câu + đúng lựa chọn của bộ câu thật, và đúng MỘT dòng có sẵn trong khuôn
 *   [SK-UT-02] không đổi nội dung: mọi dòng đưa lên đều là nguyên văn của khuôn đang dùng
 *   [SK-UT-03] thận trọng: đau ngực ⇒ khuôn «dac-biet»; thai kỳ/bệnh nền không nhận dòng tập nặng; trả lời tốt ⇒ không gắn gì
 *   [SK-UT-04] số thứ tự không đọc nhầm bộ câu khi đã tròn 18 tuổi; tuổi teen ngủ 8–9 tiếng không bị nhắc
 */
import { describe, expect, it } from "vitest";
import { KHAO_SAT_CONG } from "./khao-sat-cong";
import { KHUON_KET_QUA, type TenKhuon } from "./khuon-ket-qua";
import { CAU_DAU_HIEU, KHI_DAU_NGUC, khoiCua, LUAT_UU_TIEN, uuTienTheoKhaoSat } from "./uu-tien-khao-sat";

const HOM_NAY = "2026-11-08";
const LON = "1985-03-12";
const TRE = "2016-06-01";
const uu = (ns: string, khuon: TenKhuon, tl: Record<string, number | number[]>, ngay = "2026-11-02", thieu = false) => uuTienTheoKhaoSat({ ns, ks: { ngay, ai: "Tôi", tl } }, khuon, HOM_NAY, thieu);
const rong = { an: [], vd: [], ng: [] };

describe("[SK-UT-01] bảng luật khớp bộ câu và khuôn", () => {
  it.each([...LUAT_UU_TIEN, ...Object.values(CAU_DAU_HIEU)].map((l) => [`${l.bo} câu ${l.cau}: ${l.hoi}`, l] as const))("%s", (_t, l) => {
    const cau = KHAO_SAT_CONG[l.bo][l.cau]!;
    expect(cau[2]).toContain(l.hoi);
    for (const k of l.khi) expect(cau[4]).toContain(k);
    expect(l.khi.length).toBeLessThan(cau[4].length);
  });
  it("mỗi đoạn nhận ra đúng một dòng trong đúng nhóm của khuôn; khuôn trẻ em chỉ đi với bộ trẻ em", () => {
    for (const l of LUAT_UU_TIEN)
      for (const [khuon, doan] of Object.entries(l.dong) as [TenKhuon, string][]) {
        expect(khoiCua(khuon, l.nhom).muc.filter((m) => m[1].includes(doan)), `${khuon}: ${doan}`).toHaveLength(1);
        expect(khuon.startsWith("tre"), doan).toBe(l.bo === "tre");
      }
  });
  it("lựa chọn «đau ngực» có thật trong câu 17", () => {
    for (const k of KHI_DAU_NGUC) expect(KHAO_SAT_CONG.lon[CAU_DAU_HIEU.nguc.cau]![4]).toContain(k);
  });
});

describe("[SK-UT-02/03] hành vi", () => {
  it("mọi câu đều chọn hết lựa chọn «cần chú ý» ⇒ chỉ ra dòng nguyên văn của khuôn, không trùng", () => {
    for (const [khuon, ns, bo] of [["tre", TRE, "tre"], ["tre-nho", "2022-06-01", "tre"], ["nl-binh-thuong", LON, "lon"], ["nl-nhe-can", LON, "lon"], ["nl-can-chu-y", LON, "lon"], ["dac-biet", LON, "lon"]] as const) {
      const tl = Object.fromEntries(LUAT_UU_TIEN.filter((l) => l.bo === bo).map((l) => [String(l.cau), KHAO_SAT_CONG[bo][l.cau]![4].findIndex((c) => l.khi.includes(c))]));
      const r = uu(ns, khuon, tl);
      expect(r.khuon).toBe(khuon);
      expect(r.dong.an.length + r.dong.vd.length + r.dong.ng.length, khuon).toBeGreaterThan(1);
      for (const nhom of ["an", "vd", "ng"] as const) {
        expect(new Set(r.dong[nhom]).size).toBe(r.dong[nhom].length);
        for (const d of r.dong[nhom]) expect(khoiCua(khuon, nhom).muc.map((m) => m[1])).toContain(d);
      }
    }
  });
  it("trả lời tốt, chưa trả lời, chưa khảo sát ⇒ không đưa gì lên", () => {
    expect(uu(LON, "nl-binh-thuong", { "0": 2, "2": 2, "3": 2, "17": 0, "20": 4, "24": 0 })).toEqual({ khuon: "nl-binh-thuong", dauHieu: [], dong: rong });
    expect(uuTienTheoKhaoSat({ ns: LON, ks: null }, "nl-binh-thuong", HOM_NAY, false).dong).toEqual(rong);
  });
  it("đau ngực: chưa khám ⇒ khuôn thận trọng + câu đi khám; đã khám ⇒ khuôn thận trọng, không câu đó", () => {
    expect(uu(LON, "nl-can-chu-y", { "17": 2 })).toMatchObject({ khuon: "dac-biet", dauHieu: [CAU_DAU_HIEU.nguc.muc] });
    expect(uu(LON, "nl-can-chu-y", { "17": 1 })).toMatchObject({ khuon: "dac-biet", dauHieu: [] });
  });
  it("thai kỳ/bệnh nền: ít vận động, ít tập ⇒ KHÔNG đẩy dòng vận động nào", () => {
    expect(uu(LON, "dac-biet", { "2": 0, "23": 0, "24": 3 }).dong.vd).toEqual([]);
    expect(KHUON_KET_QUA["dac-biet"].vanDong.tuan).toBeUndefined();
  });
  it("máy chưa biết thai kỳ/bệnh nền ⇒ không đẩy dòng nào, nhưng vẫn nhắc đi khám khi đau ngực", () => {
    const tl = { "2": 0, "23": 0, "24": 3, "3": 0 };
    expect(uu(LON, "nl-binh-thuong", tl).dong.vd.length).toBeGreaterThan(0);
    expect(uu(LON, "nl-binh-thuong", tl, "2026-11-02", true).dong).toEqual(rong);
    expect(uu(LON, "nl-binh-thuong", { ...tl, "17": 2 }, "2026-11-02", true)).toMatchObject({ khuon: "dac-biet", dauHieu: [CAU_DAU_HIEU.nguc.muc], dong: rong });
  });
  it("trẻ hay nheo mắt ⇒ câu đo mắt; «đôi khi» thì không", () => {
    expect(uu(TRE, "tre", { "16": 0 }).dauHieu).toEqual([CAU_DAU_HIEU.mat.muc]);
    expect(uu(TRE, "tre", { "16": 1 }).dauHieu).toEqual([]);
  });
});

describe("[SK-UT-04] tuổi", () => {
  it("làm lúc 17 tuổi, nay 18 ⇒ không đọc số thứ tự theo bộ người lớn", () => {
    expect(uu("2008-11-05", "nl-binh-thuong", { "17": 2, "3": 0 }, "2026-11-01")).toEqual({ khuon: "nl-binh-thuong", dauHieu: [], dong: rong });
  });
  it("ngủ 8 đến dưới 9 tiếng: 10 tuổi được nhắc, 15 tuổi thì không; dưới 8 tiếng thì cả hai", () => {
    expect(uu(TRE, "tre", { "3": 1 }).dong.ng).toHaveLength(1);
    expect(uu("2011-06-01", "tre", { "3": 1 }).dong.ng).toEqual([]);
    expect(uu("2011-06-01", "tre", { "3": 0 }).dong.ng).toHaveLength(1);
  });
});
