// [CSE-*] tests/_helpers/chia-shard-e2e.mjs — chia tệp e2e theo thời gian đo (CI V2, 05/12/2026).
// Kiểu hỏng phải canh là kiểu CÂM: một tệp spec rơi khỏi mọi shard ⇒ ca của nó KHÔNG BAO GIỜ chạy mà ci-guong vẫn xanh.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { boLoc, chia, kiemBang, lietKeTep } from "./chia-shard-e2e.mjs";

const GOC = process.cwd();
const SCRIPT = resolve(GOC, "tests/_helpers/chia-shard-e2e.mjs");
const BANG = JSON.parse(readFileSync(resolve(GOC, "tests/_helpers/trong-so-e2e.json"), "utf8")) as Record<string, Record<string, number>>;
const BO = { a0: "tests/e2e/a0", elearning: "tests/e2e/elearning" } as const;
const chay = (...a: string[]) => spawnSync(process.execPath, [SCRIPT, ...a], { cwd: GOC, encoding: "utf8" });

describe("[CSE-01] hợp các shard = ĐỦ mọi tệp test trên đĩa, không trùng (bộ thật, N = 1..4)", () => {
  for (const [bo, thuMuc] of Object.entries(BO)) {
    it(`[CSE-01] ${bo}`, () => {
      const tep: string[] = lietKeTep(GOC, thuMuc);
      expect(tep.length, `đối chứng dương: ${thuMuc} có tệp`).toBeGreaterThan(10);
      expect(tep.every((p) => /\.(spec|test)\.[cm]?[jt]sx?$/.test(p))).toBe(true);
      for (let n = 1; n <= 4; n++) {
        const phan: string[][] = chia(tep, thuMuc, BANG[bo] ?? {}, n);
        expect(phan).toHaveLength(n);
        const gop = phan.flat();
        expect(new Set(gop).size, `N=${n}: có tệp nằm ở HAI shard`).toBe(gop.length);
        expect([...gop].sort(), `N=${n}: hợp các shard phải đúng bằng danh sách trên đĩa`).toEqual(tep);
        for (const ds of phan) expect(ds.length, `N=${n}: shard rỗng`).toBeGreaterThan(0);
      }
    });
  }
});

describe("[CSE-02] CLI: mỗi bộ lọc khớp ĐÚNG MỘT tệp, và in ra đủ tệp qua mọi shard", () => {
  for (const [bo, thuMuc] of Object.entries(BO)) {
    for (const n of [2, 3]) {
      it(`[CSE-02] ${bo} N=${n}`, () => {
        const tep: string[] = lietKeTep(GOC, thuMuc);
        const daIn: string[] = [];
        for (let s = 1; s <= n; s++) {
          const ra = execFileSync(process.execPath, [SCRIPT, bo, String(s), String(n)], { cwd: GOC, encoding: "utf8" }).trim();
          expect(ra.length).toBeGreaterThan(0);
          daIn.push(...ra.split(/\s+/));
        }
        // Playwright coi đối số CLI là regex, không phân biệt hoa thường, so KHỚP CHUỖI CON trên đường dẫn tuyệt đối.
        const khop = daIn.map((loc) => tep.filter((p) => new RegExp(loc, "i").test(`/repo/${p}`)));
        for (const [i, k] of khop.entries()) expect(k, `bộ lọc ${daIn[i]} phải khớp đúng một tệp`).toHaveLength(1);
        expect(khop.flat().sort()).toEqual(tep);
      });
    }
  }
});

describe("[CSE-03] fail-safe", () => {
  it("[CSE-03a] tệp CHƯA có trọng số vẫn được chia (nhận trung vị), không bị bỏ", () => {
    const tep = ["t/a.spec.ts", "t/b.spec.ts", "t/moi-tinh.spec.ts"];
    const phan: string[][] = chia(tep, "t", { "a.spec.ts": 5, "b.spec.ts": 1 }, 2);
    expect(phan.flat().sort()).toEqual(tep);
  });
  it("[CSE-03b] cân theo thời gian, không theo số tệp: tệp nặng đứng riêng một shard", () => {
    const phan: string[][] = chia(["t/a.spec.ts", "t/b.spec.ts", "t/c.spec.ts", "t/d.spec.ts"], "t", { "a.spec.ts": 9, "b.spec.ts": 3, "c.spec.ts": 3, "d.spec.ts": 3 }, 2);
    expect(phan).toEqual([["t/a.spec.ts"], ["t/b.spec.ts", "t/c.spec.ts", "t/d.spec.ts"]]);
  });
  it("[CSE-03c] tham số sai / shard ngoài khoảng ⇒ thoát 2, KHÔNG in danh sách (playwright không đối số = chạy cả bộ)", () => {
    for (const a of [["a0", "0", "2"], ["a0", "3", "2"], ["khong-co", "1", "2"], ["a0", "x", "2"], []]) {
      const r = chay(...a);
      expect(r.status, `đối số ${a.join(" ")}`).toBe(2);
      expect(r.stdout.trim()).toBe("");
    }
  });
  it("[CSE-03d] bộ lọc thoát dấu chấm (regex Playwright)", () => {
    expect(boLoc("tests/e2e/a0/rbac.spec.ts")).toBe("tests/e2e/a0/rbac\\.spec\\.ts");
  });
});

describe("[CSE-04] bảng trọng số không mồ côi", () => {
  it("[CSE-04] mọi khoá trong bảng là tệp CÓ THẬT (đổi tên tệp ⇒ cập nhật bảng, nếu không tải lệch dần)", () => {
    for (const [bo, thuMuc] of Object.entries(BO)) {
      const tep = new Set((lietKeTep(GOC, thuMuc) as string[]).map((p) => p.slice(thuMuc.length + 1)));
      for (const k of Object.keys(BANG[bo] ?? {})) expect(tep.has(k), `${bo}: ${k}`).toBe(true);
    }
  });
});

// [CSE-05..07] lát 1b (05/12/2026): bảng trọng số = THỜI GIAN THẬT đo từ log CI gương, fail-closed khi thiếu dữ liệu.
describe("[CSE-05] fail-closed về dữ liệu trọng số", () => {
  it("[CSE-05a] bảng hiện hành hợp lệ cho cả hai bộ", () => {
    for (const bo of Object.keys(BO)) expect(kiemBang(BANG, bo), bo).toEqual([]);
  });
  it("[CSE-05b] thiếu bộ / bộ rỗng / không có trọng số dương / trọng số hỏng ⇒ có lỗi", () => {
    expect(kiemBang({}, "a0").length).toBeGreaterThan(0);
    expect(kiemBang({ a0: {} }, "a0").length).toBeGreaterThan(0);
    expect(kiemBang({ a0: { "x.spec.ts": 0 } }, "a0").length).toBeGreaterThan(0);
    for (const hong of [-1, "2", null, Number.NaN, Number.POSITIVE_INFINITY])
      expect(kiemBang({ a0: { "a.spec.ts": 1, "x.spec.ts": hong } }, "a0"), String(hong)).toHaveLength(1);
    expect(kiemBang({ a0: { "a.spec.ts": 1, "x.spec.ts": 0 } }, "a0"), "0 là số đo thật").toEqual([]);
  });
  it("[CSE-05c] CLI gọi kiemBang TRƯỚC khi chia và thoát 2 khi có lỗi (không lặng lẽ chia đều)", () => {
    const nguon = readFileSync(SCRIPT, "utf8").replace(/\r\n/g, "\n");
    const than = nguon.slice(nguon.indexOf("function chinh("));
    expect(than).toMatch(/const loi = kiemBang\(bang, bo\);\n\s+if \(loi\.length\) \{\n\s+console\.error\(loi\.join\("\\n"\)\);\n\s+return 2;/);
    expect(than.indexOf("kiemBang(bang, bo)")).toBeLessThan(than.indexOf("chia(tep, thuMuc"));
    expect(than).not.toContain("bang[bo] ?? {}");
  });
});

describe("[CSE-06] trọng số 0 là SỐ ĐO THẬT (tệp toàn skip), không bị coi là thiếu dữ liệu", () => {
  it("[CSE-06] tệp 0 phút không đẩy tải như tệp trung vị", () => {
    // Nếu 0 bị coi là thiếu ⇒ z nhận trung vị (5) ⇒ shard 2 = b+z = 10 > a = 9 ⇒ phép chia khác.
    const phan: string[][] = chia(["t/a.spec.ts", "t/b.spec.ts", "t/c.spec.ts", "t/z.spec.ts"], "t", { "a.spec.ts": 9, "b.spec.ts": 5, "c.spec.ts": 4, "z.spec.ts": 0 }, 2);
    expect(phan).toEqual([["t/a.spec.ts", "t/z.spec.ts"], ["t/b.spec.ts", "t/c.spec.ts"]]);
  });
});

describe("[CSE-07] bảng trọng số khớp số đo thô đã lưu (không sửa tay lệch bằng chứng)", () => {
  const THO = JSON.parse(readFileSync(resolve(GOC, "tests/_helpers/trong-so-e2e-do-tho.json"), "utf8")) as Record<string, Record<string, { ca: number; tep: Record<string, { phut: number; ca: number }> }>>;
  for (const bo of Object.keys(BO)) {
    it(`[CSE-07] ${bo}: mỗi trọng số = trung bình 2 lượt (±0,01), và mọi tệp đã đo đều có trọng số`, () => {
      const a = THO["1434"]![bo]!.tep, b = THO["1433"]![bo]!.tep;
      const khoa = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
      expect(Object.keys(BANG[bo] ?? {}).sort()).toEqual(khoa);
      for (const k of khoa) expect(Math.abs(BANG[bo]![k]! - ((a[k]?.phut ?? 0) + (b[k]?.phut ?? 0)) / 2), k).toBeLessThanOrEqual(0.01);
    });
  }
});
