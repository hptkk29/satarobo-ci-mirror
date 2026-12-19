/**
 * [SK-CC-*] Công cụ nhỏ = lát cắt của động cơ: cùng đáp án ⇒ thẻ giống hệt thẻ lĩnh vực đó khi làm CẢ bài.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as Dong from "@/lib/suc-khoe/dong-co-goc";
import { cauConThieu, cauHoiCongCu, coDoNgay, dungDuocChoTuoi, ketQuaCongCu, LV_CONG_CU, MA_CONG_CU, nsTuThang, type CauHoi, type NguoiCongCu, type TheKetQua, type TraLoi } from "./adapter";
import { dongHienThi, laNguonChuaDuyet, NHAN_CHUA_DUYET, soLieuHienThi } from "./trinh-bay";

const HOM_NAY = "2026-11-29";
const E = Dong as unknown as {
  datHomNay: (s: string | null) => void;
  thangTuoi: (ns: string, nd?: string) => number;
  LV: { id: string }[];
  cauCuaLv: (lv: string, ng: NguoiCongCu, a: TraLoi) => CauHoi[];
  daoSau: (lv: string, ng: NguoiCongCu, a: TraLoi) => { cau: CauHoi[] }[];
  ketQua: (ng: NguoiCongCu, a: TraLoi) => { the: TheKetQua[]; coDo: boolean };
};
beforeAll(() => E.datHomNay(HOM_NAY));
afterAll(() => E.datHomNay(null));

/** Bộ sinh số giả cố định (không dùng Math.random để ca đỏ lặp lại được). */
function taoNgauNhien(hat: number) {
  let s = hat;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

const HO_SO: { ten: string; thang: number; gt: "nu" | "nam"; mt?: boolean }[] = [
  { ten: "3 tháng", thang: 3, gt: "nu" },
  { ten: "18 tháng", thang: 18, gt: "nam" },
  { ten: "4 tuổi", thang: 48, gt: "nu" },
  { ten: "8 tuổi", thang: 96, gt: "nam" },
  { ten: "14 tuổi", thang: 168, gt: "nu" },
  { ten: "35 tuổi nam", thang: 420, gt: "nam" },
  { ten: "30 tuổi mang thai", thang: 360, gt: "nu", mt: true },
  { ten: "66 tuổi", thang: 792, gt: "nu" },
];
const nguoi = (h: (typeof HO_SO)[number]): NguoiCongCu => ({ ns: nsTuThang(h.thang, HOM_NAY), gt: h.gt, mt: !!h.mt });

/** Làm CẢ bài như trang cũ: mọi lĩnh vực, mọi câu lõi + đào sâu đang hiện (lặp tới khi không còn câu mới). */
function lamCaBai(ng: NguoiCongCu, hat: number): TraLoi {
  const rnd = taoNgauNhien(hat);
  const a: TraLoi = {};
  for (let vong = 0; vong < 5; vong++) {
    for (const lv of E.LV) {
      for (const c of [...E.cauCuaLv(lv.id, ng, a), ...E.daoSau(lv.id, ng, a).flatMap((d) => d.cau)]) {
        if (a[c.id] !== undefined) continue;
        if (c.t === "so") a[c.id] = String(c.id === "can" ? 5 + Math.round(rnd() * 90) : 55 + Math.round(rnd() * 125));
        else a[c.id] = c.o![Math.floor(rnd() * c.o!.length)]![1];
      }
    }
  }
  return a;
}

describe("[SK-CC-01] nsTuThang trả lại đúng tháng tuổi cho động cơ", () => {
  it.each([0, 1, 11, 12, 23, 24, 71, 72, 143, 144, 215, 216, 719, 720, 900])("%i tháng", (t) => {
    for (const hom of ["2026-11-29", "2026-01-01", "2024-02-29", "2026-12-31"]) expect(E.thangTuoi(nsTuThang(t, hom), hom)).toBe(t);
  });
});

describe("[SK-CC-02] thẻ công cụ == thẻ lĩnh vực của ketQua() khi làm cả bài", () => {
  it.each(HO_SO.map((h) => [h.ten, h] as const))("%s — 60 bộ đáp án", (_t, h) => {
    const ng = nguoi(h);
    const daSo = new Set<string>();
    for (let hat = 1; hat <= 60; hat++) {
      const ca = lamCaBai(ng, hat * 7919);
      const goc = E.ketQua(ng, ca);
      for (const ma of MA_CONG_CU) {
        const lv = LV_CONG_CU[ma];
        if (!lv || !dungDuocChoTuoi(ma, h.thang)) continue;
        const ids = new Set(cauHoiCongCu(ma, ng, ca).flatMap((n) => n.cau.map((c) => c.id)));
        const rieng = Object.fromEntries(Object.entries(ca).filter(([k]) => ids.has(k)));
        const kq = ketQuaCongCu(ma, ng, rieng);
        expect(kq, `${ma} hạt ${hat}`).not.toBeNull();
        expect(kq!.the, `${ma} hạt ${hat}`).toEqual(goc.the.find((t) => t.lv === lv));
        expect(kq!.coDo).toBe(goc.coDo);
        daSo.add(ma);
      }
    }
    expect([...daSo].sort()).toEqual(MA_CONG_CU.filter((m) => LV_CONG_CU[m] && dungDuocChoTuoi(m, h.thang)).sort());
  });
});

describe("[SK-CC-03] chỉ hỏi thứ cần, không bịa kết quả", () => {
  it("bốn công cụ thói quen không bao giờ hỏi cân nặng / chiều cao", () => {
    for (const h of HO_SO) {
      for (const ma of ["giac-ngu", "man-hinh", "van-dong", "dinh-duong"] as const) {
        const ids = cauHoiCongCu(ma, nguoi(h), lamCaBai(nguoi(h), 5)).flatMap((n) => n.cau.map((c) => c.id));
        expect(ids.filter((i) => i === "can" || i === "cao"), `${ma} ${h.ten}`).toEqual([]);
      }
    }
  });
  it("bài trống ⇒ chưa có kết quả (động cơ tự dựng thẻ «đang ổn» từ bài rỗng)", () => {
    for (const h of HO_SO) for (const ma of MA_CONG_CU) expect(ketQuaCongCu(ma, nguoi(h), {}), `${ma} ${h.ten}`).toBeNull();
  });
  it("số ngoài khoảng min/max của động cơ ⇒ vẫn coi là chưa trả lời", () => {
    const ng = nguoi(HO_SO[3]!);
    expect(cauConThieu("bmi", ng, { can: "1", cao: "999" }).map((c) => c.id)).toEqual(expect.arrayContaining(["can", "cao"]));
  });
});

describe("[SK-CC-04] cờ đỏ của động cơ giữ nguyên ở mọi công cụ", () => {
  it.each(HO_SO.map((h) => [h.ten, h] as const))("%s: trả lời «Có» ⇒ báo ngay", (_t, h) => {
    const ng = nguoi(h);
    for (const ma of MA_CONG_CU) {
      const cauDo = cauHoiCongCu(ma, ng, {}).at(-1)!.cau;
      expect(cauDo.length, ma).toBeGreaterThan(0);
      for (const c of cauDo) {
        expect(c.id.startsWith("do")).toBe(true);
        expect(coDoNgay(ng, { [c.id]: 1 }), `${ma} ${c.id}`).toBe(true);
        expect(coDoNgay(ng, { [c.id]: 0 })).toBe(false);
      }
    }
  });
});

describe("[SK-CC-05] đối chứng ngưỡng: trẻ KHÔNG bị áp ngưỡng BMI người lớn", () => {
  const bmi = (thang: number, can: number) => {
    const ng: NguoiCongCu = { ns: nsTuThang(thang, HOM_NAY), gt: "nam", mt: false };
    const a: TraLoi = { can: String(can), cao: "150" };
    for (let v = 0; v < 3; v++) for (const c of cauHoiCongCu("bmi", ng, a).flatMap((n) => n.cau)) if (a[c.id] === undefined) a[c.id] = c.o![0]![1];
    return ketQuaCongCu("bmi", ng, a)!.the!;
  };
  it.each([36, 52, 70])("150 cm, %i kg: người lớn bị phân loại, trẻ 17 tuổi 11 tháng thì không", (can) => {
    expect(bmi(216, can).soLieu).toContain("(châu Á)");
    const tre = bmi(215, can);
    expect(tre.muc).toBe("chua");
    expect(tre.soLieu).toContain("(BMI thô)");
    expect(JSON.stringify(tre)).not.toContain("(châu Á)");
  });
  it("mốc người lớn: từ 23 là thừa cân châu Á, ngay dưới 23 là bình thường", () => {
    expect(bmi(420, 51.8).soLieu).toContain("Thừa cân (châu Á)");
    expect(bmi(420, 51.7).soLieu).toContain("Bình thường (châu Á)");
  });
});

describe("[SK-CC-TB-01] dòng động cơ tự ghi nháp/chờ duyệt", () => {
  const ma = readFileSync(resolve(process.cwd(), "lib/suc-khoe/dong-co-goc.ts"), "utf8");
  const phanKetQua = ma.slice(ma.indexOf("export const ketQua"));
  it("danh sách nguồn nháp trong ketQua() đúng như đã báo Owner (đổi động cơ ⇒ ca này đỏ, phải rà lại)", () => {
    const nguon = [...phanKetQua.matchAll(/'([^'\n]*)'\]/g)].map((m) => m[1]!).filter(laNguonChuaDuyet);
    expect([...new Set(nguon)].sort()).toEqual(
      [
        "AASM — chờ chuyên gia duyệt câu chữ",
        "Bản nháp repo disc",
        "Bản nháp repo disc — chờ chuyên gia dinh dưỡng duyệt",
        "Bộ câu hỏi — chờ chuyên gia chọn chuẩn",
        "Tự soạn — chờ chuyên gia duyệt",
        "Tự soạn — chờ duyệt",
      ].sort(),
    );
  });
  it("dòng giảm cân bị ẩn; dòng chưa duyệt khác ghi rõ, không để lộ nhãn nội bộ", () => {
    const the: TheKetQua = {
      lv: "so",
      muc: "gap",
      soLieu: "",
      dong: [
        ["Giảm cân…", "Bản nháp repo disc — chờ chuyên gia dinh dưỡng duyệt"],
        ["Nên gặp bác sĩ…", "Bản nháp repo disc"],
        ["Đo huyết áp", "WHO STEPS"],
      ],
    };
    expect(dongHienThi(the, false)).toEqual([
      { noiDung: "Nên gặp bác sĩ…", nguon: NHAN_CHUA_DUYET, chuaDuyet: true },
      { noiDung: "Đo huyết áp", nguon: "WHO STEPS", chuaDuyet: false },
    ]);
  });
  it("câu «đang chờ bảng chuẩn» chỉ được thay khi phần WHO bật", () => {
    const ng: NguoiCongCu = { ns: nsTuThang(96, HOM_NAY), gt: "nam", mt: false };
    const the = E.ketQua(ng, { can: "30", cao: "130" }).the.find((t) => t.lv === "so")!;
    expect(dongHienThi(the, false)[0]!.noiDung).toContain("đang chờ bảng chuẩn");
    const bat = dongHienThi(the, true)[0]!.noiDung;
    expect(bat).not.toContain("chờ bảng chuẩn");
    expect(bat).toContain("Xin đừng tự cho con ăn kiêng.");
  });
});

describe("[SK-CC-TB-02] W2-03 / W2-08: dòng số liệu như phụ huynh đọc", () => {
  const theCua = (ng: NguoiCongCu, a: TraLoi) => E.ketQua(ng, a).the;
  const TRE = HO_SO.filter((h) => h.thang < 216);

  it("chỉ bớt đúng đoạn «chưa rõ ngày nghỉ» (câu đó không hề được hỏi); mức, dòng khuyên và mọi thẻ khác không đổi", () => {
    let soThe = 0;
    for (const h of TRE) {
      for (let hat = 1; hat <= 6; hat++) {
        const ng = nguoi(h);
        const a = lamCaBai(ng, hat * 7919);
        expect(a.mh_nghi, `${h.ten}: nếu động cơ bắt đầu hỏi ngày nghỉ thì ca này phải được xem lại`).toBeUndefined();
        for (const t of theCua(ng, a)) {
          const truoc = JSON.stringify(t);
          const hien = soLieuHienThi(t, { ng, tl: a, coWho: false });
          expect(hien, `${h.ten} ${t.lv}`).toBe(t.soLieu.replace(" · chưa rõ ngày nghỉ", ""));
          expect(JSON.stringify(t), "không sửa thẻ của động cơ").toBe(truoc);
          if (t.lv === "mh" && h.thang >= 72) {
            soThe++;
            expect(t.soLieu).toContain("chưa rõ ngày nghỉ");
            expect(hien).toMatch(/ ngày đi học$/);
          }
        }
      }
    }
    expect(soThe, "ca phải thật sự gặp thẻ màn hình").toBeGreaterThan(0);
  });

  it("đối chứng: bài cũ CÓ đáp án ngày nghỉ thì đoạn ngày nghỉ vẫn hiện", () => {
    const ng: NguoiCongCu = { ns: nsTuThang(96, HOM_NAY), gt: "nam", mt: false };
    const t = theCua(ng, { mh_thuong: 1.5, mh_nghi: 1.5 }).find((x) => x.lv === "mh")!;
    expect(soLieuHienThi(t, { ng, tl: { mh_thuong: 1.5, mh_nghi: 1.5 }, coWho: false })).toBe(t.soLieu);
    expect(t.soLieu).toMatch(/ngày nghỉ$/);
    expect(t.soLieu).not.toContain("chưa rõ");
  });

  it("«(BMI thô)» chỉ bỏ khi khung so theo tuổi đang hiện", () => {
    const ng: NguoiCongCu = { ns: nsTuThang(104, HOM_NAY), gt: "nu", mt: false };
    const tl: TraLoi = { can: "26", cao: "128" };
    const t = theCua(ng, tl).find((x) => x.lv === "so")!;
    expect(t.soLieu).toMatch(/^BMI [\d,]+ kg\/m² \(BMI thô\)$/);
    expect(soLieuHienThi(t, { ng, tl, coWho: false })).toBe(t.soLieu);
    expect(soLieuHienThi(t, { ng, tl, coWho: true })).toBe(t.soLieu.replace(" (BMI thô)", ""));
  });
});
