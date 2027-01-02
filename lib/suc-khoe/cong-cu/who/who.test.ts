/**
 * [SK-WHO-*] Bảng chuẩn WHO: bản trích khớp bảng L,M,S đang chạy; tái tính các cột SD WHO công bố trong CHÍNH tệp đó; biên tuổi/giới; nhãn.
 * Sai số: tệp 0–5 tuổi làm tròn cột SD còn 1 chữ số thập phân (≤ 0,051); tệp 2007 còn 3 chữ số trong khi L,M,S bị làm tròn 4–5 chữ số (≤ 0,015).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BANG_LMS } from "./bang-lms";
import { dienGiaiWho, giaTriTaiZ, lmsTheoTuoi, nhanWho, phanPhoiChuan, tinhZ, type ChiSo, type Gioi } from "./dien-giai";

type Tep = { chiSo: ChiSo; gioi: Gioi; doan: string; tenTep: string; url: string; sha256: string; cot: string[]; dong: number[][] };
const TRICH = JSON.parse(readFileSync(resolve(process.cwd(), "lib/suc-khoe/cong-cu/who/trich-who.json"), "utf8")) as { ngayTai: string; tep: Tep[] };

/** Giá trị tại SD thứ k, đúng quy tắc WHO: BMI ngoài ±3 thì cộng đều khoảng |SD3 − SD2|. */
function sdCongBo(chiSo: ChiSo, lms: readonly [number, number, number], k: number): number {
  if (chiSo !== "bmi" || Math.abs(k) <= 3) return giaTriTaiZ(lms, k);
  const d = Math.sign(k);
  const sd3 = giaTriTaiZ(lms, 3 * d);
  return sd3 + (k - 3 * d) * Math.abs(sd3 - giaTriTaiZ(lms, 2 * d));
}

describe("[SK-WHO-01] nguồn gốc", () => {
  it("đủ 12 tệp (2 chỉ số × 2 giới × 3 đoạn), mỗi tệp có URL cdn.who.int và sha256", () => {
    expect(TRICH.tep).toHaveLength(12);
    expect(Object.keys(BANG_LMS)).toHaveLength(12);
    for (const t of TRICH.tep) {
      expect(t.url).toMatch(/^https:\/\/cdn\.who\.int\//);
      expect(t.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });
  it("[SK-WHO-02] bảng L,M,S đang chạy khớp từng dòng bản trích", () => {
    for (const t of TRICH.tep) {
      const cot = (c: string) => t.cot.indexOf(c);
      const bang = BANG_LMS[`${t.chiSo}.${t.gioi}.${t.doan}`]!;
      expect(bang[1]).toHaveLength(t.dong.length);
      for (const r of t.dong) expect(bang[1][r[cot("Month")]! - bang[0]]).toEqual([r[cot("L")], r[cot("M")], r[cot("S")]]);
    }
  });
});

describe("[SK-WHO-03] tái tính cột SD công bố từ L,M,S", () => {
  it.each(TRICH.tep.map((t) => [t.tenTep, t] as const))("%s", (_ten, t) => {
    const saiSoChoPhep = t.doan === "ref2007" ? 0.015 : 0.051;
    let soO = 0;
    for (const r of t.dong) {
      const lms = [r[t.cot.indexOf("L")]!, r[t.cot.indexOf("M")]!, r[t.cot.indexOf("S")]!] as const;
      t.cot.forEach((c, i) => {
        const m = /^SD(\d)(neg)?$/.exec(c);
        if (!m) return;
        const k = Number(m[1]) * (m[2] ? -1 : 1);
        soO += 1;
        const y = sdCongBo(t.chiSo, lms, k);
        expect(Math.abs(y - r[i]!), `tháng ${r[0]} ${c}`).toBeLessThanOrEqual(saiSoChoPhep);
        // Chiều ngược: z tính từ giá trị đúng SD phải trả lại k (kể cả vùng ngoài ±3 của BMI).
        expect(tinhZ(t.chiSo, lms, y)).toBeCloseTo(k, 6);
      });
    }
    expect(soO).toBeGreaterThanOrEqual(t.dong.length * 7);
  });
});

describe("[SK-WHO-04] ví dụ tính tay trong tài liệu WHO computation.pdf (bé trai, BMI)", () => {
  it("ba ví dụ: z = 3,35 · −3,80 · 1,47", () => {
    expect(tinhZ("bmi", [-1.7862, 16.9392, 0.1107], 30)).toBeCloseTo(3.35, 1);
    expect(tinhZ("bmi", [-1.3529, 20.4951, 0.12579], 14)).toBeCloseTo(-3.8, 1);
    expect(tinhZ("bmi", [-1.6318, 16.049, 0.10038], 19)).toBeCloseTo(1.47, 1);
  });
});

describe("[SK-WHO-05] biên tuổi và giới", () => {
  it("tháng 23→24 đổi từ bảng đo nằm sang đo đứng; 60→61 đổi sang Growth Reference 2007", () => {
    expect(lmsTheoTuoi("cao", "nam", 23)).toEqual(BANG_LMS["cao.nam.cgs-0-2"]![1][23]);
    expect(lmsTheoTuoi("cao", "nam", 24)![1]).toBe(87.1161); // đo đứng, KHÔNG phải 87.8161 (đo nằm)
    expect(lmsTheoTuoi("cao", "nam", 60)![1]).toBe(109.9638);
    expect(lmsTheoTuoi("cao", "nam", 61)![1]).toBe(110.2647);
  });
  it("hai đầu bảng và ngoài bảng", () => {
    for (const g of ["nam", "nu"] as const) {
      expect(lmsTheoTuoi("bmi", g, 0)).not.toBeNull();
      expect(lmsTheoTuoi("bmi", g, 228)).not.toBeNull();
      expect(lmsTheoTuoi("bmi", g, 229)).toBeNull();
      expect(lmsTheoTuoi("bmi", g, -1)).toBeNull();
      expect(lmsTheoTuoi("bmi", g, 5.5)).toBeNull();
    }
  });
  it("nam và nữ dùng bảng khác nhau", () => {
    expect(lmsTheoTuoi("cao", "nam", 120)).not.toEqual(lmsTheoTuoi("cao", "nu", 120));
  });
});

describe("[SK-WHO-06] nhãn chỉ ở ô có nguồn đã đọc", () => {
  it("BMI 61 tháng trở lên: đúng bốn mốc, biên là dấu LỚN HƠN / NHỎ HƠN chặt", () => {
    const v = (z: number) => nhanWho("bmi", 96, z)?.nguyenVan ?? null;
    expect([v(2.01), v(2), v(1.01), v(1), v(-2), v(-2.01), v(-3), v(-3.01)]).toEqual(["Obesity: >+2SD", "Overweight: >+1SD", "Overweight: >+1SD", null, null, "Thinness: <-2SD", "Thinness: <-2SD", "Severe thinness: <-3SD"]);
  });
  it("BMI từ 60 tháng trở xuống: KHÔNG gắn nhãn nào", () => {
    for (const z of [-5, -2.5, 0, 1.5, 2.5, 4]) expect(nhanWho("bmi", 60, z)).toBeNull();
  });
  it("chiều cao: chỉ «stunting» dưới −2 SD ở trẻ ≤ 60 tháng; 5–19 tuổi không gắn nhãn", () => {
    expect(nhanWho("cao", 36, -2.01)?.tiengViet).toBe("thấp còi");
    expect(nhanWho("cao", 36, -2)).toBeNull();
    expect(nhanWho("cao", 61, -4)).toBeNull();
    expect(nhanWho("cao", 36, 4)).toBeNull();
  });
  it("trung vị ⇒ phân vị 50; ngoài ±3 SD ⇒ không đưa phân vị", () => {
    const lms = lmsTheoTuoi("bmi", "nu", 100)!;
    expect(dienGiaiWho("bmi", "nu", 100, lms[1])).toMatchObject({ phanVi: 50 });
    expect(dienGiaiWho("bmi", "nu", 100, 60)!.phanVi).toBeNull();
    expect(phanPhoiChuan(1.959964)).toBeCloseTo(0.975, 5);
  });
});
