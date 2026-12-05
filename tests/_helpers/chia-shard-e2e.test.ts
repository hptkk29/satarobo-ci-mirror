// [CSE-*] tests/_helpers/chia-shard-e2e.mjs — chia tệp e2e theo thời gian đo (CI V2, 05/12/2026).
// Kiểu hỏng phải canh là kiểu CÂM: một tệp spec rơi khỏi mọi shard ⇒ ca của nó KHÔNG BAO GIỜ chạy mà ci-guong vẫn xanh.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { boLoc, chia, lietKeTep } from "./chia-shard-e2e.mjs";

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
