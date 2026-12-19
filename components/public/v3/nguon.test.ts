// PS-v3 N-3 — lưới NGUỒN của components/public/v3: luật CSS và ranh giới import.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PUB_BIEN_MAU, PUB_BIEN_SO, PUB_KIEU_CHU, tenBienCss, tenBienKieuChu } from "@/lib/public-site/tokens";

const GOC = resolve(process.cwd(), "components/public/v3");
const moi = readdirSync(GOC, { recursive: true, encoding: "utf8" }).map((f) => f.replace(/\\/g, "/"));
const boChuThich = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const doc = (f: string) => boChuThich(readFileSync(resolve(GOC, f), "utf8").replace(/\r\n/g, "\n"));

const TEN_MAU =
  /\b(white|black|red|green|blue|yellow|orange|purple|pink|gr[ae]y|silver|navy|teal|maroon|olive|lime|aqua|cyan|magenta|brown|gold|ivory|beige|coral|crimson|indigo|violet|tan|salmon|khaki)\b/i;
const CSS = moi.filter((f) => f.endsWith(".css"));
const MA = moi.filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));

/** Phần PHẢI là Server Component thuần và không dính V2. `ui/`, `khung/` có thể cần state; `hieu-ung/` được import V2 (ADR §5). */
const MA_THUAN = MA.filter((f) => f.startsWith("dung-trang/") || f.startsWith("sections/"));

/** Mỗi biểu thức trong `className=...`: chuỗi "..." hoặc nội dung `{...}` (ngoặc cân bằng). */
function* bieuThucClassName(ma: string): Generator<string> {
  for (const m of ma.matchAll(/className=/g)) {
    let i = m.index! + m[0].length;
    if (ma[i] === '"') {
      yield ma.slice(i, ma.indexOf('"', i + 1) + 1);
    } else if (ma[i] === "{") {
      let sau = 0;
      const dau = i;
      for (; i < ma.length; i++) {
        if (ma[i] === "{") sau++;
        else if (ma[i] === "}" && --sau === 0) break;
      }
      yield ma.slice(dau + 1, i);
    }
  }
}

/** Mọi chữ tĩnh trong biểu thức (bỏ phần `${...}`), tách theo khoảng trắng. */
function tenLopTinh(bt: string): string[] {
  let tho = "";
  for (let i = 0; i < bt.length; i++) {
    if (bt[i] === "$" && bt[i + 1] === "{") {
      let sau = 0;
      for (i += 1; i < bt.length; i++) {
        if (bt[i] === "{") sau++;
        else if (bt[i] === "}" && --sau === 0) break;
      }
      tho += " ";
    } else tho += bt[i];
  }
  return [...tho.matchAll(/(["'`])((?:(?!\1)[\s\S])*)\1/g)].flatMap((m) => m[2]!.split(/\s+/)).filter(Boolean);
}

/** Lớp `pub-*` khai trong CSS ở `components/` và `app/` NGOÀI v3 (giao diện V2). */
function lopNgoaiV3(): Set<string> {
  const ra = new Set<string>();
  for (const goc of ["components", "app"]) {
    for (const f of readdirSync(resolve(process.cwd(), goc), { recursive: true, encoding: "utf8" })) {
      const duong = `${goc}/${f.replace(/\\/g, "/")}`;
      if (!duong.endsWith(".css") || duong.startsWith("components/public/v3/")) continue;
      for (const s of selectors(boChuThich(readFileSync(resolve(process.cwd(), duong), "utf8")))) {
        for (const m of s.matchAll(/\.(pub-[\w-]+)/g)) ra.add(m[1]!);
      }
    }
  }
  return ra;
}

/** Selector cấp luật, kể cả bên trong @media. */
function selectors(css: string): string[] {
  return [...css.matchAll(/([^{};]+)\{/g)]
    .map((m) => m[1]!.trim())
    .filter((s) => s && !s.startsWith("@"))
    .flatMap((s) => s.split(",").map((x) => x.trim()));
}

describe("[PUB3-NG-01] CSS viết tay", () => {
  it("[PUB3-NG-01a] ba tệp CSS nền nằm trong tập được quét", () => {
    expect(CSS).toEqual(expect.arrayContaining(["nen/pub3-nen.css", "sections/chung/pub3-khoi.css", "ui/pub3-ui.css"]));
  });

  it("[PUB3-NG-01g] không tên lớp nào của V3 trùng lớp `pub-*` của giao diện V2 (ADR §4.1 luật 3)", () => {
    const v2 = lopNgoaiV3();
    const v3 = new Set(CSS.flatMap((f) => selectors(doc(f)).flatMap((s) => [...s.matchAll(/\.(pub-[\w-]+)/g)].map((m) => m[1]!))));
    expect(v2.size).toBeGreaterThan(5);
    expect(v3.size).toBeGreaterThan(30);
    expect([...v3].filter((l) => v2.has(l))).toEqual([]);
  });

  it.each(CSS)("[PUB3-NG-01b] %s: mọi selector nằm dưới `.page .pub3`", (f) => {
    const ds = selectors(doc(f));
    expect(ds.length).toBeGreaterThan(0);
    expect(ds.filter((s) => !/^\.page \.pub3($|[ :.[])/.test(s))).toEqual([]);
  });

  it.each(CSS)("[PUB3-NG-01c] %s: không mã màu rời, không hàm màu, không tên màu", (f) => {
    const css = doc(f);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix|color)\s*\(/);
    // Tên màu chỉ xét trong GIÁ TRỊ khai báo (sau `thuộc-tính:`), bỏ phần var(...).
    const giaTri = [...css.matchAll(/[;{]\s*[a-z-]+\s*:\s*([^;{}]*)/g)].map((m) => m[1]!.replace(/var\([^)]*\)/g, ""));
    expect(giaTri.length).toBeGreaterThan(50);
    expect(giaTri.filter((v) => TEN_MAU.test(v))).toEqual([]);
  });

  it("[PUB3-NG-01h] ô nhập: tiêu điểm là outline 2px, đặt SAU luật aria-invalid, không đổi viền (WCAG 2.4.7, không xô layout)", () => {
    const css = doc("ui/pub3-ui.css");
    const loi = css.indexOf('.pub-o-dieu-khien[aria-invalid="true"]');
    const focus = css.indexOf(".pub-o-dieu-khien:focus-visible");
    expect(loi).toBeGreaterThan(-1);
    expect(focus).toBeGreaterThan(loi);
    const khai = css.slice(focus, css.indexOf("}", focus));
    expect(khai).toMatch(/outline:\s*2px solid var\(--pub-focus\)/);
    expect(khai).not.toMatch(/outline:\s*none|border/);
  });

  it.each(CSS)("[PUB3-NG-01d] %s: mọi lớp mang tiền tố pub- (trừ `.page`)", (f) => {
    const lop = selectors(doc(f)).flatMap((s) => [...s.matchAll(/\.([A-Za-z][\w-]*)/g)].map((m) => m[1]!));
    expect(lop.filter((l) => l !== "page" && l !== "pub3" && !l.startsWith("pub-"))).toEqual([]);
  });

  it("[PUB3-NG-01e] mọi biến --pub-* được dùng đều có trong token", () => {
    const co = new Set<string>([
      ...[...PUB_BIEN_MAU, ...PUB_BIEN_SO].map(([t]) => tenBienCss(t)),
      ...PUB_KIEU_CHU.flatMap((k) => Object.values(tenBienKieuChu(k.ten))),
    ]);
    const dung = CSS.flatMap((f) => [...doc(f).matchAll(/var\((--pub-[a-z0-9-]+)/g)].map((m) => m[1]!));
    expect(dung.length).toBeGreaterThan(50);
    expect([...new Set(dung)].filter((v) => !co.has(v))).toEqual([]);
  });

  it("[PUB3-NG-01f] CSS viết tay không định nghĩa biến --pub-* và không gắn token", () => {
    for (const f of CSS) expect(doc(f), f).not.toMatch(/(^|[;{\s])--pub-[a-z0-9-]+\s*:/);
    for (const f of MA) expect(doc(f), f).not.toContain("pub3-token.css");
  });
});

describe("[PUB3-NG-02] ranh giới mã", () => {
  it.each(MA)("[PUB3-NG-02a] %s: không HTML thô, không mã màu", (f) => {
    const s = doc(f);
    expect(s).not.toContain("dangerouslySetInnerHTML");
    expect(s).not.toMatch(/["'`]#[0-9a-fA-F]{3,8}["'`]|\brgba?\s*\(/);
  });

  it.each(MA_THUAN)("[PUB3-NG-02e] %s: Server Component, không tự nạp dữ liệu", (f) => {
    const s = doc(f);
    expect(s).not.toMatch(/["']use client["']|\buseEffect\b|\buseState\b|\bfetch\s*\(/);
    expect(s).not.toMatch(/@\/lib\/db|@\/lib\/flags|next\/headers/);
  });

  it.each(MA_THUAN)("[PUB3-NG-02b] %s: từ giao diện V2 chỉ được import pub-anh", (f) => {
    const nhap = [...doc(f).matchAll(/(?:from|import)\s+["']([^"']+)["']/g)].map((m) => m[1]!);
    const cam = nhap.filter(
      (n) => /pub-design|goc-gia-dinh|\/disc\b|suc-khoe|tu-sach|pub-root|pub-fonts|\bthree\b/.test(n) && n !== "@/components/public/pub-design/pub-anh",
    );
    expect(cam).toEqual([]);
  });

  it.each(MA.filter((f) => f.endsWith(".tsx") && !f.startsWith("hieu-ung/")))("[PUB3-NG-02c] %s: tên lớp viết thẳng (chuỗi và template literal) đều mang tiền tố pub-", (f) => {
    const lop = [...bieuThucClassName(doc(f))].flatMap((e) => tenLopTinh(e));
    expect(lop.filter((l) => !l.startsWith("pub-"))).toEqual([]);
  });

  it("[PUB3-NG-02c2] bộ quét lớp bắt được cả template literal lẫn chuỗi trong biểu thức", () => {
    const mau = 'a = <i className="pub-a x" /> <b className={`pub-b y-${n} ${f("z")}`} /> <c className={k ? "pub-c" : "w"} />';
    const lop = [...bieuThucClassName(mau)].flatMap((e) => tenLopTinh(e));
    expect(lop.filter((l) => !l.startsWith("pub-")).sort()).toEqual(["w", "x", "y-"]);
  });

  it.each(["dung-trang/index.tsx", "sections/chung/truong.ts", ...MA.filter((f) => f.endsWith("/dinh-nghia.ts"))])(
    "[PUB3-NG-02f] %s: giữ import \"server-only\"",
    (f) => {
      expect(readFileSync(resolve(GOC, f), "utf8")).toMatch(/^import "server-only";/m);
    },
  );

  it("[PUB3-NG-02d] hiệu ứng còn là chỗ nối rỗng", async () => {
    const { hieuUng } = await import("./hieu-ung/lop");
    expect(hieuUng("hien-dan")).toBe("");
    expect(doc("hieu-ung/lop.ts")).not.toMatch(/^import /m);
  });
});

describe("[PUB3-NG-03] props liên kết", () => {
  it.each(["/khoa-hoc", "/", "#dang-ky", "tel:0900000000", "mailto:a@b.vn", "https://satarobo.vn/x"])("[PUB3-NG-03a] nhận %s", async (h) => {
    const { duongDan } = await import("./sections/chung/truong");
    expect(duongDan.safeParse(h).success).toBe(true);
  });

  it.each(["javascript:alert(1)", "data:text/html,x", "//x.vn", "/\\x.vn", "http://x.vn", "khoa-hoc", "/a b", " /a", ""])(
    "[PUB3-NG-03b] từ chối %j",
    async (h) => {
      const { duongDan } = await import("./sections/chung/truong");
      expect(duongDan.safeParse(h).success).toBe(false);
    },
  );
});

describe("[PUB3-KK-01] khoá khối chỉ gồm chữ a-z, dấu chấm, gạch ngang", () => {
  // Vì sao KHÔNG có chữ số: luật `generic-api-key` của gitleaks (ci-guong, bước đẩy gương) coi `key: "chuỗi entropy cao CÓ chữ số"` là bí mật.
  // Một khoá khối có chữ số trong tên đã làm #1334 bị chặn (CI không chạy). Không sửa cấu hình gitleaks: giữ khoá không chữ số.
  const DANG = /^pub(\.[a-z]+(-[a-z]+)*){2,}$/;
  const khoa = MA.filter((f) => f.endsWith("dinh-nghia.ts")).flatMap((f) => [...readFileSync(resolve(GOC, f), "utf8").matchAll(/key:\s*"(pub\.[^"]*)"/g)].map((m) => ({ f, k: m[1]! })));
  it("[PUB3-KK-01a] quét đủ khoá (không quét rỗng) và mỗi khoá đúng dạng", () => {
    expect(khoa.length).toBeGreaterThan(10);
    expect(khoa.filter((x) => !DANG.test(x.k)).map((x) => `${x.f}: ${x.k}`)).toEqual([]);
  });
  it("[PUB3-KK-01b] ĐỐI CHỨNG: khoá có chữ số / hoa / gạch dưới bị bắt", () => {
    for (const xau of ["pub.a.b2", "pub.a.b-9c", "pub.A.b", "pub.a_b.c"]) expect(DANG.test(xau), xau).toBe(false);
    expect(DANG.test("pub.trang-chu.trong-buoi-hoc")).toBe(true);
  });
});
