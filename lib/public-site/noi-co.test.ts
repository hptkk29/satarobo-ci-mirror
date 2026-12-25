// PS-v3 N-4 — lưới nối cờ theo ADR-PS-03: PS3-CO-01..04.
// CO-02/CO-04 quét cây `app/` thật VÀ chạy trên cây giả (thư mục tạm) để chứng minh bộ quét đỏ khi vi phạm.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { danhSachRouteV3, isPublicV3KhungEnabled } from "../flags";
import { daChuyenV3 } from "./cutover";

const GOC = process.cwd();
const boChuThich = (s: string) =>
  s
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

function duyet(thuMuc: string, loc: (tep: string) => boolean, ra: string[] = []): string[] {
  for (const ten of readdirSync(thuMuc)) {
    if (ten === "node_modules" || ten === ".next" || ten === ".git") continue;
    const p = join(thuMuc, ten);
    if (statSync(p).isDirectory()) duyet(p, loc, ra);
    else if (loc(p)) ra.push(p);
  }
  return ra;
}
const doc = (p: string) => boChuThich(readFileSync(p, "utf8"));
const posix = (p: string) => p.split(sep).join("/");

// ───────────────────────── CO-01: hợp đồng đọc cờ + daChuyenV3(khoa, danhSachRouteV3())
describe('[PS3-CO-01] danhSachRouteV3 + daChuyenV3: vắng/rỗng ⇒ TẮT, `a,b` chỉ bật a,b; KHUNG chỉ đúng "true"', () => {
  const R = "PUBLIC_V3_ROUTES";
  const K = "PUBLIC_V3_KHUNG";
  const cu = { R: process.env[R], K: process.env[K] };
  afterEach(() => {
    if (cu.R === undefined) delete process.env[R];
    else process.env[R] = cu.R;
    if (cu.K === undefined) delete process.env[K];
    else process.env[K] = cu.K;
  });
  const trang = (khoa: string) => daChuyenV3(khoa, danhSachRouteV3());

  it("[PS3-CO-01a] env vắng / rỗng / khoảng trắng / dấu phẩy ⇒ mọi khoá TẮT", () => {
    delete process.env[R];
    expect(danhSachRouteV3()).toBeUndefined();
    for (const khoa of ["tin-tuc", "lien-he", "khoa-hoc"]) expect(trang(khoa), khoa).toBe(false);
    for (const v of ["", " ", ",", " , "]) {
      process.env[R] = v;
      for (const khoa of ["tin-tuc", "lien-he"]) expect(trang(khoa), `${JSON.stringify(v)}|${khoa}`).toBe(false);
    }
  });

  it("[PS3-CO-01b] `a,b` chỉ bật a và b; đọc lúc GỌI (đổi env thì kết quả đổi)", () => {
    process.env[R] = "tin-tuc,lien-he";
    expect(trang("tin-tuc")).toBe(true);
    expect(trang("lien-he")).toBe(true);
    expect(trang("khoa-hoc")).toBe(false);
    expect(trang("tin")).toBe(false);
    process.env[R] = "khoa-hoc";
    expect(trang("tin-tuc")).toBe(false);
    expect(trang("khoa-hoc")).toBe(true);
  });

  it('[PS3-CO-01c] `*` đứng riêng bật mọi khoá hợp lệ; PUBLIC_V3_KHUNG CHỈ đúng "true" (TRUE, 1 ⇒ không)', () => {
    process.env[R] = "*";
    expect(trang("tin-tuc")).toBe(true);
    expect(trang("Tin-Tuc")).toBe(false);
    process.env[K] = "true";
    expect(isPublicV3KhungEnabled()).toBe(true);
    for (const v of ["TRUE", "True", "1", "yes", " true", "true ", ""]) {
      process.env[K] = v;
      expect(isPublicV3KhungEnabled(), JSON.stringify(v)).toBe(false);
    }
    delete process.env[K];
    expect(isPublicV3KhungEnabled()).toBe(false);
  });
});

// ───────────────────────── CO-02: trang gọi daChuyenV3 phải ISR, đúng một lời gọi
/** Trang `page.tsx` đã `force-dynamic` từ trước dù gọi `daChuyenV3` (ADR-PS-03 §3.3: trang vốn đã `ƒ` thì giữ nguyên). Mỗi dòng phải kèm lý do. */
const CHO_PHEP_DONG: readonly string[] = [
  // đo 01/12/2026: mọi `page.tsx` dưới (public)/(auth) đang khai `force-dynamic` (khu Góc gia đình, DISC, Tủ sách, Sức khỏe, phiếu hoá đơn công khai)
  "app/(public)/disc/bat-dau/page.tsx",
  "app/(public)/disc/page.tsx",
  "app/(public)/disc/xac-minh-email/page.tsx",
  "app/(public)/goc-gia-dinh/page.tsx",
  "app/(public)/goc-gia-dinh/qua/link-khong-dung/page.tsx",
  "app/(public)/goc-gia-dinh/qua/[nguon]/page.tsx",
  "app/(public)/goc-gia-dinh/qua/[nguon]/[mon]/page.tsx",
  "app/(public)/suc-khoe/page.tsx",
  "app/(public)/thong-tin-hoa-don/[ma]/page.tsx",
  "app/(public)/thanh-toan/don/[ma]/page.tsx", // 13/12/2026 — trang đơn khoá online (mã ký HMAC, cùng kiểu phiếu hoá đơn công khai): mỗi lần mở đọc trạng thái + phát QR
  "app/(public)/tu-sach/page.tsx",
];

/**
 * Ngoại lệ «TRANG ĐÃ ĐỘNG TỪ V2» (ADR-PS-03, MASTER 01/12/2026): trang `page.tsx` ĐÃ đọc `searchParams` từ trước (nên Next đã dựng nó động, không ISR)
 * thì được gọi `daChuyenV3` MỘT lần mà KHÔNG cần `revalidate` và không bị cấm `searchParams`. Vẫn cấm: `force-dynamic` (trừ danh sách ghim ở trên),
 * `cookies()/headers()/connection()`, gọi sai dạng, gọi hai lần. Mỗi mục PHẢI có lý do, PHẢI thật sự đọc `searchParams`, và KHÔNG được khai `revalidate`
 * (trang tĩnh/ISR thêm vào danh sách này ⇒ ĐỎ). Thêm mục = quyết định của MASTER, không phải cách để qua lưới.
 */
type MienSearchParams = { tep: string; lyDo: string };
const CHO_PHEP_SEARCHPARAMS: readonly MienSearchParams[] = [
  {
    tep: "app/(auth)/doi-mat-khau/page.tsx",
    lyDo: "`await auth()` vô điều kiện từ V2 (+ `await searchParams` ?callbackUrl= ở nhánh PH) ⇒ trang đã động theo phiên trước khi có cờ V3, đọc cờ không đổi chế độ dựng; Owner duyệt 24/12/2026 («lam luon cac phan con lai») cho PH đi khung V3 cùng nhóm route «dang-nhap»",
  },
  {
    tep: "app/(auth)/kich-hoat/page.tsx",
    lyDo: "`await searchParams` (?disc=1) vô điều kiện từ V2; bản đọc có điều kiện từng làm /kich-hoat dựng tĩnh rồi trả 500 trên PROD ⇒ trang đã động, đọc cờ không đổi chế độ dựng",
  },
  {
    tep: "app/(auth)/login/page.tsx",
    lyDo: "`await searchParams` (callbackUrl/reason/loi) để dựng biểu mẫu TRONG HTML (hotfix #1321, sự cố iPhone cũ/không JavaScript 29/11/2026: bản Suspense+useSearchParams cho khung rỗng) ⇒ trang động theo yêu cầu; đọc cờ V3 không đổi chế độ dựng",
  },
  {
    tep: "app/(public)/tin-tuc/category/[slug]/page.tsx",
    lyDo: "`await searchParams` (?page=) từ V2 để phân trang; không khai `revalidate` ⇒ trang đã động trước khi có cờ V3, đọc cờ không đổi chế độ dựng",
  },
  {
    tep: "app/(public)/tin-tuc/tag/[slug]/page.tsx",
    lyDo: "`await searchParams` (?page=) từ V2 để phân trang; không khai `revalidate` ⇒ trang đã động trước khi có cờ V3, đọc cờ không đổi chế độ dựng",
  },
];

function kiemTrangGoiCo(goc: string, choPhepDong: readonly string[], mienSearch: readonly MienSearchParams[] = CHO_PHEP_SEARCHPARAMS): string[] {
  const loi: string[] = [];
  const daGoi = new Set<string>();
  const trang = duyet(join(goc, "app"), (p) => /[\\/]page\.tsx$/.test(p) && /[\\/]\((public|auth)\)[\\/]/.test(p));
  for (const p of trang) {
    const s = doc(p);
    const rel = posix(relative(goc, p));
    const soLan = (s.match(/\bdaChuyenV3\s*\(/g) ?? []).length;
    if (soLan === 0) continue;
    daGoi.add(rel);
    const mien = mienSearch.find((m) => m.tep === rel);
    if (mien && mien.lyDo.trim().length < 20) loi.push(`${rel}: mục miễn searchParams thiếu lý do (≥ 20 ký tự)`);
    if (soLan !== 1) loi.push(`${rel}: gọi daChuyenV3 ${soLan} lần (đòi đúng MỘT)`);
    if (!/\bdaChuyenV3\s*\(\s*["'`][a-z0-9.-]+["'`]\s*,\s*danhSachRouteV3\s*\(\s*\)\s*\)/.test(s)) {
      loi.push(`${rel}: lời gọi không đúng dạng daChuyenV3("<khoá>", danhSachRouteV3())`);
    }
    const isr = /export\s+const\s+revalidate\s*=\s*[1-9]\d*\s*;?/.test(s);
    const dong = /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/.test(s);
    const duocDong = choPhepDong.includes(rel);
    if (!isr && !dong && !mien) loi.push(`${rel}: gọi daChuyenV3 mà không có \`export const revalidate = <số>\` (tĩnh thuần/ƒ không được phép)`);
    // ADR-PS-03 §3.3: KHÔNG `force-dynamic` để đọc cờ V3. Có `revalidate` cũng không cứu: hai cấu hình đi cùng ⇒ trang thành `ƒ`. Chỉ trang đã `ƒ` từ trước (danh sách ghim) được miễn.
    if (dong && !duocDong) loi.push(`${rel}: gọi daChuyenV3 và khai force-dynamic ngoài danh sách cho phép (ADR-PS-03 §3.3)`);
    // §4.5: nhánh V3 trên trang ISR không được dùng API động — gồm cả `searchParams` (props của trang) lẫn cookies()/headers()/connection().
    if (/\b(cookies|headers|connection)\s*\(/.test(s)) loi.push(`${rel}: nhánh V3 trên trang ISR không được gọi cookies()/headers()/connection()`);
    const docSearch = /\bsearchParams\b/.test(s);
    // Miễn dựa vào việc TRUY CẬP thật (`await searchParams`, `use(searchParams)`, `searchParams.x`/`searchParams[...]`) — khai báo tham số mà không dùng KHÔNG làm trang động.
    const truyCapSearch = /\bawait\s+searchParams\b|\buse\(\s*searchParams\b|\bsearchParams\s*(?:\.|\[)|\bsearchParams\s*\)\s*(?:\.|\[)/.test(s);
    if (docSearch && !mien) loi.push(`${rel}: trang gọi daChuyenV3 không được đọc searchParams (ADR-PS-03 §4.5: biến trang ISR thành động)`);
    // Miễn chỉ dành cho trang THẬT SỰ đã động: không đọc searchParams hoặc đã có revalidate ⇒ không được miễn.
    if (mien && !truyCapSearch) loi.push(`${rel}: nằm trong danh sách miễn searchParams nhưng KHÔNG truy cập searchParams (khai báo tham số mà không dùng ⇒ trang vẫn tĩnh/ISR, không được miễn)`);
    if (mien && isr) loi.push(`${rel}: nằm trong danh sách miễn searchParams nhưng đã khai revalidate (bỏ khỏi danh sách)`);
  }
  for (const m of mienSearch) if (!daGoi.has(m.tep)) loi.push(`${m.tep}: có trong danh sách miễn searchParams nhưng không còn là page.tsx gọi daChuyenV3`);
  // (c) `danhSachRouteV3()` chỉ được gọi trong page.tsx dưới (public)/(auth): layout, _components, sitemap, route, trang ngoài hai nhóm đều ĐỎ.
  const mayGoi = duyet(join(goc, "app"), (p) => /\.(ts|tsx)$/.test(p) && !/\.test\.(ts|tsx)$/.test(p));
  for (const p of mayGoi) {
    if (!/\bdanhSachRouteV3\b/.test(doc(p))) continue;
    const rel = posix(relative(goc, p));
    const hopLe = /[\\/]page\.tsx$/.test(p) && /[\\/]\((public|auth)\)[\\/]/.test(p);
    if (!hopLe) loi.push(`${rel}: danhSachRouteV3 chỉ được gọi trong page.tsx dưới app/(public) hoặc app/(auth) (ADR-PS-03 §4.3)`);
  }
  return loi;
}

describe("[PS3-CO-02] mọi page.tsx gọi daChuyenV3 phải có `revalidate` số và đúng một lời gọi", () => {
  it("[PS3-CO-02a] cây thật: không vi phạm", () => {
    expect(kiemTrangGoiCo(GOC, CHO_PHEP_DONG)).toEqual([]);
  });

  it("[PS3-CO-02b] ĐỐI CHỨNG trên cây giả: tĩnh thuần, hai lời gọi, sai dạng, force-dynamic (kể cả kèm revalidate) ngoài danh sách, cookies(), searchParams, gọi ngoài page.tsx đều ĐỎ; ISR đúng dạng thì xanh", () => {
    const goc = mkdtempSync(join(tmpdir(), "ps3-co02-"));
    try {
      const viet = (rel: string, nd: string) => {
        const p = join(goc, rel);
        mkdirSync(join(p, ".."), { recursive: true });
        writeFileSync(p, nd);
      };
      const DUNG = `import { daChuyenV3 } from "@/lib/public-site/cutover";\nimport { danhSachRouteV3 } from "@/lib/flags";\nexport const revalidate = 300;\nexport default function P(){ return daChuyenV3("lien-he", danhSachRouteV3()) ? 1 : 2 }\n`;
      viet("app/(public)/xanh/page.tsx", DUNG);
      viet("app/(public)/khong-goi/page.tsx", "export default function P(){ return 1 }\n");
      viet("app/(public)/tinh/page.tsx", DUNG.replace("export const revalidate = 300;\n", ""));
      viet("app/(public)/hai-lan/page.tsx", DUNG.replace("? 1 : 2", '? daChuyenV3("a", danhSachRouteV3()) : 2'));
      viet("app/(auth)/sai-dang/page.tsx", DUNG.replace('daChuyenV3("lien-he", danhSachRouteV3())', 'daChuyenV3("lien-he")'));
      viet("app/(public)/dong/page.tsx", DUNG.replace("export const revalidate = 300;", 'export const dynamic = "force-dynamic";'));
      viet("app/(public)/dong-duoc-phep/page.tsx", DUNG.replace("export const revalidate = 300;", 'export const dynamic = "force-dynamic";'));
      viet("app/(public)/co-cookies/page.tsx", DUNG.replace("? 1 : 2", "? (cookies(), 1) : 2"));
      viet("app/(public)/rev0/page.tsx", DUNG.replace("revalidate = 300", "revalidate = 0"));
      viet("app/(public)/chu-thich/page.tsx", '// daChuyenV3("x", danhSachRouteV3()) chỉ là chú thích\nexport default function P(){ return 1 }\n');
      viet("app/(public)/dong-va-isr/page.tsx", DUNG.replace("export const revalidate = 300;", 'export const revalidate = 300;\nexport const dynamic = "force-dynamic";'));
      viet("app/(public)/co-search/page.tsx", DUNG.replace("function P()", "function P({ searchParams }: { searchParams: Promise<unknown> })"));
      // (c) danhSachRouteV3() ngoài page.tsx dưới (public)/(auth)
      const GOI = "export const x = () => danhSachRouteV3();\n";
      viet("app/(public)/layout.tsx", GOI);
      viet("app/(public)/xanh/_components/khoi.tsx", GOI);
      viet("app/sitemap.ts", GOI);
      viet("app/api/x/route.ts", GOI);
      viet("app/(admin)/admin/page.tsx", GOI);
      viet("app/(public)/layout.test.ts", GOI); // tệp test được miễn
      // Ngoại lệ «đã động từ V2»: searchParams, không revalidate, một lời gọi đúng dạng.
      const DONG_V2 = DUNG.replace("export const revalidate = 300;\n", "").replace("function P(){ return", "async function P({ searchParams }: { searchParams: Promise<unknown> }){ await searchParams; return");
      const LY_DO = "đã đọc searchParams từ V2 nên trang đã động trước khi có cờ V3";
      viet("app/(public)/mien-dong/page.tsx", DONG_V2); // được miễn + động ⇒ xanh
      viet("app/(public)/mien-tinh/page.tsx", DUNG.replace("export const revalidate = 300;\n", "")); // được miễn nhưng KHÔNG đọc searchParams ⇒ đỏ
      // được miễn, CÓ khai báo tham số searchParams nhưng KHÔNG truy cập ⇒ đỏ (trang vẫn tĩnh)
      viet("app/(public)/mien-khai-bao/page.tsx", DUNG.replace("export const revalidate = 300;\n", "").replace("function P()", "function P({ searchParams }: { searchParams: Promise<unknown> })"));
      // truy cập kiểu thuộc tính / dấu ngoặc vuông cũng tính là truy cập thật ⇒ xanh
      viet("app/(public)/mien-thuoc-tinh/page.tsx", DUNG.replace("export const revalidate = 300;\n", "").replace("function P()", "function P(props: { searchParams: Promise<{ a?: string }> })").replace("return daChuyenV3", "const q = props.searchParams.then((x) => x.a); void q; return daChuyenV3"));
      viet("app/(public)/mien-isr/page.tsx", DONG_V2 + "export const revalidate = 300;\n"); // được miễn nhưng đã ISR ⇒ đỏ
      viet("app/(public)/mien-force/page.tsx", DONG_V2 + 'export const dynamic = "force-dynamic";\n'); // miễn searchParams KHÔNG miễn force-dynamic ⇒ đỏ
      viet("app/(public)/mien-cookies/page.tsx", DONG_V2.replace("? 1 : 2", "? (cookies(), 1) : 2")); // vẫn cấm cookies() ⇒ đỏ
      viet("app/(public)/mien-hai-lan/page.tsx", DONG_V2.replace("? 1 : 2", '? daChuyenV3("a", danhSachRouteV3()) : 2')); // vẫn đòi đúng MỘT lời gọi ⇒ đỏ
      viet("app/(public)/mien-thieu-ly-do/page.tsx", DONG_V2); // mục miễn thiếu lý do ⇒ đỏ
      viet("app/(public)/khong-mien/page.tsx", DONG_V2); // đọc searchParams mà không có trong danh sách ⇒ đỏ
      const mien = [
        { tep: "app/(public)/mien-dong/page.tsx", lyDo: LY_DO },
        { tep: "app/(public)/mien-tinh/page.tsx", lyDo: LY_DO },
        { tep: "app/(public)/mien-khai-bao/page.tsx", lyDo: LY_DO },
        { tep: "app/(public)/mien-thuoc-tinh/page.tsx", lyDo: LY_DO },
        { tep: "app/(public)/mien-isr/page.tsx", lyDo: LY_DO },
        { tep: "app/(public)/mien-force/page.tsx", lyDo: LY_DO },
        { tep: "app/(public)/mien-cookies/page.tsx", lyDo: LY_DO },
        { tep: "app/(public)/mien-hai-lan/page.tsx", lyDo: LY_DO },
        { tep: "app/(public)/mien-thieu-ly-do/page.tsx", lyDo: "ngắn" },
        { tep: "app/(public)/da-xoa/page.tsx", lyDo: LY_DO }, // mục miễn cho tệp không còn gọi daChuyenV3 ⇒ đỏ
      ];
      const loi = kiemTrangGoiCo(goc, ["app/(public)/dong-duoc-phep/page.tsx"], mien);
      const cua = (rel: string) => loi.filter((l) => l.startsWith(`app/${rel}/page.tsx`));
      expect(cua("(public)/xanh")).toEqual([]);
      expect(cua("(public)/khong-goi")).toEqual([]);
      expect(cua("(public)/chu-thich")).toEqual([]);
      expect(cua("(public)/dong-duoc-phep")).toEqual([]);
      expect(cua("(public)/tinh")).toHaveLength(1);
      expect(cua("(public)/hai-lan").length).toBeGreaterThanOrEqual(1);
      expect(cua("(auth)/sai-dang").length).toBeGreaterThanOrEqual(1);
      expect(cua("(public)/dong")).toHaveLength(1);
      expect(cua("(public)/co-cookies")).toHaveLength(1);
      expect(cua("(public)/rev0")).toHaveLength(1);
      // 2b: có revalidate vẫn ĐỎ khi kèm force-dynamic ngoài danh sách
      expect(cua("(public)/dong-va-isr")).toHaveLength(1);
      expect(cua("(public)/dong-va-isr")[0]).toContain("force-dynamic");
      // 2a: searchParams
      expect(cua("(public)/co-search")).toHaveLength(1);
      expect(cua("(public)/co-search")[0]).toContain("searchParams");
      // Ngoại lệ «đã động từ V2»
      expect(cua("(public)/mien-dong")).toEqual([]);
      expect(cua("(public)/mien-tinh").some((l) => l.includes("KHÔNG truy cập searchParams"))).toBe(true);
      expect(cua("(public)/mien-khai-bao").some((l) => l.includes("KHÔNG truy cập searchParams"))).toBe(true);
      expect(cua("(public)/mien-thuoc-tinh")).toEqual([]);
      expect(cua("(public)/mien-isr").some((l) => l.includes("đã khai revalidate"))).toBe(true);
      expect(cua("(public)/mien-force").some((l) => l.includes("force-dynamic"))).toBe(true);
      expect(cua("(public)/mien-cookies").some((l) => l.includes("cookies()"))).toBe(true);
      expect(cua("(public)/mien-hai-lan").some((l) => l.includes("2 lần"))).toBe(true);
      expect(cua("(public)/mien-thieu-ly-do").some((l) => l.includes("thiếu lý do"))).toBe(true);
      expect(cua("(public)/khong-mien").some((l) => l.includes("không được đọc searchParams"))).toBe(true);
      expect(loi.some((l) => l.startsWith("app/(public)/da-xoa/page.tsx") && l.includes("không còn là page.tsx"))).toBe(true);
      // 2c: nơi gọi không hợp lệ
      const sai = loi.filter((l) => l.includes("chỉ được gọi trong page.tsx")).map((l) => l.split(":")[0]).sort();
      expect(sai).toEqual(["app/(admin)/admin/page.tsx", "app/(public)/layout.tsx", "app/(public)/xanh/_components/khoi.tsx", "app/api/x/route.ts", "app/sitemap.ts"]);
    } finally {
      rmSync(goc, { recursive: true, force: true });
    }
  });
});

/** Tệp gốc có thể đóng cứng / đọc env cờ ngoài `lib/flags.ts` (ADR-PS-03 §6: cấm sửa các tệp này cho cờ V3). */
function tepGocCoTheDocEnv(goc: string): string[] {
  return readdirSync(goc)
    .filter((t) => /^(next\.config\.[cm]?[jt]s|proxy\.[cm]?[jt]s|middleware\.[cm]?[jt]s|instrumentation[\w.-]*\.[cm]?[jt]s)$/.test(t))
    .map((t) => join(goc, t));
}

/** Mọi tệp (ngoài test) chứa chuỗi `PUBLIC_V3_`: trong app/components/lib/scripts/public + tệp gốc. */
function timChuoiCo(goc: string): string[] {
  const khongPhaiTest = (p: string) => !/\.test\.(ts|tsx)$/.test(p) && !/[\\/]tests?[\\/]/.test(p);
  const quet = [
    ...["app", "components", "lib", "scripts", "public"].flatMap((d) => duyet(join(goc, d), (p) => /\.(ts|tsx|mjs|cjs|js|json|css)$/.test(p) && khongPhaiTest(p))),
    ...tepGocCoTheDocEnv(goc),
  ];
  return quet.filter((p) => readFileSync(p, "utf8").includes("PUBLIC_V3_")).map((p) => posix(relative(goc, p))).sort();
}

// ───────────────────────── CO-03: biên giới của chuỗi cờ
describe("[PS3-CO-03] chuỗi cờ chỉ sống ở lib/flags.ts; cutover và v3/** không đọc env", () => {
  const khongPhaiTest = (p: string) => !/\.test\.(ts|tsx)$/.test(p) && !/[\\/]tests?[\\/]/.test(p);

  it("[PS3-CO-03a] `PUBLIC_V3_` chỉ xuất hiện trong lib/flags.ts (ngoài tệp test và .env.example) — quét cả tệp gốc next.config.*, proxy.ts, middleware.ts, instrumentation*.ts", () => {
    const co = timChuoiCo(GOC);
    expect(co).toEqual(["lib/flags.ts"]);
    // không quét rỗng: các tệp gốc phải thật sự nằm trong phạm vi
    const goc = tepGocCoTheDocEnv(GOC).map((p) => posix(relative(GOC, p)));
    expect(goc).toEqual(expect.arrayContaining(["next.config.ts", "proxy.ts", "instrumentation.ts"]));
  });

  it("[PS3-CO-03a2] ĐỐI CHỨNG trên cây giả: chuỗi cờ trong next.config (đóng cứng bằng `env:` = phương án A′ đã loại), proxy, middleware, instrumentation ĐỀU ĐỎ", () => {
    const goc = mkdtempSync(join(tmpdir(), "ps3-co03-"));
    try {
      const viet = (rel: string, nd: string) => {
        const p = join(goc, rel);
        mkdirSync(join(p, ".."), { recursive: true });
        writeFileSync(p, nd);
      };
      for (const d of ["app", "components", "lib", "scripts", "public"]) mkdirSync(join(goc, d), { recursive: true });
      viet("lib/flags.ts", "export const a = process.env.PUBLIC_V3_ROUTES;\n");
      expect(timChuoiCo(goc)).toEqual(["lib/flags.ts"]);
      for (const f of ["next.config.ts", "next.config.mjs", "proxy.ts", "middleware.ts", "instrumentation.ts", "instrumentation-client.ts"]) {
        viet(f, 'export default { env: { PUBLIC_V3_ROUTES: "*" } };\n');
        expect(timChuoiCo(goc), f).toEqual([f, "lib/flags.ts"].sort());
        rmSync(join(goc, f));
      }
      viet("app/x/page.tsx", 'const a = "PUBLIC_V3_KHUNG";\n');
      expect(timChuoiCo(goc)).toEqual(["app/x/page.tsx", "lib/flags.ts"]);
    } finally {
      rmSync(goc, { recursive: true, force: true });
    }
  });

  it("[PS3-CO-03b] cutover.ts không import lib/flags (hàm thuần) và không đọc process.env", () => {
    const s = doc(join(GOC, "lib/public-site/cutover.ts"));
    expect(s).not.toMatch(/lib\/flags|\.\.\/flags|["']\.\/flags["']/);
    expect(s).not.toMatch(/process\.env/);
  });

  it("[PS3-CO-03c] components/public/v3/** (ngoài test) không chứa process.env, danhSachRouteV3, isPublicV3KhungEnabled", () => {
    const tep = duyet(join(GOC, "components/public/v3"), (p) => /\.(ts|tsx)$/.test(p) && khongPhaiTest(p));
    expect(tep.length).toBeGreaterThan(10);
    const vi: string[] = [];
    for (const p of tep) {
      const s = doc(p);
      for (const m of ["process.env", "danhSachRouteV3", "isPublicV3KhungEnabled"]) if (s.includes(m)) vi.push(`${posix(relative(GOC, p))}: ${m}`);
    }
    expect(vi).toEqual([]);
  });

  it("[PS3-CO-03d] lib/public-site/** (ngoài test) không đọc process.env", () => {
    const tep = duyet(join(GOC, "lib/public-site"), (p) => /\.ts$/.test(p) && khongPhaiTest(p));
    expect(tep.length).toBeGreaterThan(4);
    for (const p of tep) expect(doc(p), posix(relative(GOC, p))).not.toMatch(/process\.env/);
  });
});

// ───────────────────────── CO-04: cờ khung ⇒ không còn trang tĩnh thuần dưới layout đó
/** Trang dưới layout đã đọc cờ khung mà KHÔNG khai `revalidate`/`force-dynamic` nhưng đã là `ƒ` theo cách khác ([ĐO spike]). Mỗi dòng phải kèm lý do. */
const CHO_PHEP_KHONG_KHAI: readonly string[] = [
  "app/(auth)/kich-hoat/page.tsx", // ƒ lúc chạy [ĐO spike]; không khai cấu hình
  "app/(auth)/doi-mat-khau/page.tsx", // ƒ lúc chạy [ĐO spike]; không khai cấu hình
  "app/(public)/tin-tuc/category/[slug]/page.tsx", // ƒ lúc chạy: đọc `searchParams` (?page=) từ V2; không khai cấu hình (cũng là ngoại lệ «đã động từ V2» của PS3-CO-02)
  "app/(public)/tin-tuc/tag/[slug]/page.tsx", // như trang chuyên mục
  // `/r/[token]` là `route.ts` (không phải page.tsx) nên không nằm trong phạm vi lưới này.
];

const CAU_HINH_ISR_HOAC_DONG = (s: string) => /export\s+const\s+revalidate\s*=\s*[1-9]\d*/.test(s) || /export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/.test(s);

function kiemTrangDuoiKhung(goc: string, choPhep: readonly string[]): string[] {
  const loi: string[] = [];
  for (const nhom of ["(public)", "(auth)"]) {
    const thuMucNhom = join(goc, "app", nhom);
    let layout: string;
    try {
      layout = doc(join(thuMucNhom, "layout.tsx"));
    } catch {
      continue;
    }
    if (!layout.includes("isPublicV3KhungEnabled")) continue; // chỉ kích hoạt khi làn KHUNG nối cờ
    for (const p of duyet(thuMucNhom, (f) => /[\\/]page\.tsx$/.test(f))) {
      const rel = posix(relative(goc, p));
      if (choPhep.includes(rel)) continue;
      // cấu hình của chính trang, hoặc thừa hưởng từ layout.tsx tổ tiên (kể cả layout gốc của nhóm)
      let thuMuc = join(p, "..");
      let co = CAU_HINH_ISR_HOAC_DONG(doc(p));
      while (!co) {
        try {
          if (CAU_HINH_ISR_HOAC_DONG(doc(join(thuMuc, "layout.tsx")))) co = true;
        } catch {
          /* không có layout ở cấp này */
        }
        if (thuMuc === thuMucNhom) break;
        thuMuc = join(thuMuc, "..");
      }
      if (!co) loi.push(`${rel}: nằm dưới layout đọc cờ khung nhưng là trang TĨNH THUẦN (thiếu revalidate/force-dynamic)`);
    }
  }
  return loi;
}

describe("[PS3-CO-04] layout nào gọi isPublicV3KhungEnabled thì mọi trang dưới nó phải ISR hoặc động", () => {
  it("[PS3-CO-04z] danh sách cho phép chỉ chứa đường dẫn CÓ THẬT (một đường sai = lưới ngủ mà không ai biết)", () => {
    for (const rel of [...CHO_PHEP_DONG, ...CHO_PHEP_KHONG_KHAI]) {
      expect(() => readFileSync(join(GOC, rel), "utf8"), rel).not.toThrow();
      expect(rel, rel).toMatch(/^app\/\((public|auth)\)\/.+\/page\.tsx$|^app\/\((public|auth)\)\/page\.tsx$/);
    }
    // và mỗi trang trong CHO_PHEP_DONG thật sự khai force-dynamic (không phải trang tĩnh lọt danh sách)
    for (const rel of CHO_PHEP_DONG) expect(doc(join(GOC, rel)), rel).toMatch(/export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/);
    // CHO_PHEP_KHONG_KHAI: không khai gì (nếu đã khai thì không cần ở danh sách này)
    for (const rel of CHO_PHEP_KHONG_KHAI) expect(CAU_HINH_ISR_HOAC_DONG(doc(join(GOC, rel))), rel).toBe(false);
  });

  it("[PS3-CO-04a] cây thật: layout nào GỌI cờ khung thì gọi đúng một lần và mọi trang dưới nó sạch (hiện chưa layout nào gọi ⇒ lưới nghỉ)", () => {
    const layouts = ["app/(public)/layout.tsx", "app/(auth)/layout.tsx"].map((f) => [f, doc(join(GOC, f))] as const);
    for (const [f, s] of layouts.filter(([, s]) => s.includes("isPublicV3KhungEnabled"))) {
      expect((s.match(/\bisPublicV3KhungEnabled\s*\(/g) ?? []).length, `${f}: đúng một lời gọi`).toBe(1);
    }
    expect(kiemTrangDuoiKhung(GOC, CHO_PHEP_KHONG_KHAI)).toEqual([]);
  });

  it("[PS3-CO-04b] ĐỐI CHỨNG trên cây giả: thiếu cấu hình ĐỎ; tự khai / thừa hưởng từ layout con / danh sách cho phép thì XANH; layout không gọi cờ ⇒ nghỉ", () => {
    const goc = mkdtempSync(join(tmpdir(), "ps3-co04-"));
    try {
      const viet = (rel: string, nd: string) => {
        const p = join(goc, rel);
        mkdirSync(join(p, ".."), { recursive: true });
        writeFileSync(p, nd);
      };
      const TRANG = "export default function P(){ return null }\n";
      viet("app/(public)/layout.tsx", "export default function L({children}){ return isPublicV3KhungEnabled() ? 1 : 2 }\n");
      viet("app/(public)/tinh/page.tsx", TRANG);
      viet("app/(public)/isr/page.tsx", "export const revalidate = 300;\n" + TRANG);
      viet("app/(public)/dong/page.tsx", 'export const dynamic = "force-dynamic";\n' + TRANG);
      viet("app/(public)/con/layout.tsx", 'export const dynamic = "force-dynamic";\nexport default function L(){ return null }\n');
      viet("app/(public)/con/sau/page.tsx", TRANG);
      viet("app/(public)/ngoai-le/page.tsx", TRANG);
      viet("app/(public)/page.tsx", TRANG);
      viet("app/(auth)/layout.tsx", "export default function L(){ return null }\n");
      viet("app/(auth)/login/page.tsx", TRANG);
      const loi = kiemTrangDuoiKhung(goc, ["app/(public)/ngoai-le/page.tsx"]);
      expect(loi.map((l) => l.split(":")[0]).sort()).toEqual(["app/(public)/page.tsx", "app/(public)/tinh/page.tsx"]);
      // gỡ lời gọi cờ ⇒ lưới nghỉ, kể cả khi còn trang tĩnh
      viet("app/(public)/layout.tsx", "export default function L({children}){ return children }\n");
      expect(kiemTrangDuoiKhung(goc, [])).toEqual([]);
    } finally {
      rmSync(goc, { recursive: true, force: true });
    }
  });
});
