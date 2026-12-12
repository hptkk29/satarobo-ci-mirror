// PS-v3 B3/CATEGORY-TAG — binding thuần + khối vẽ ra + hai page.tsx: logic V2 giữ nguyên (nhãn, 404, `?page=`, phân trang), cờ đúng MỘT lần sau 404, không force-dynamic.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({ news: { findMany: vi.fn(), count: vi.fn() } }));
vi.mock("@/lib/db", () => ({ db: M }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import { POSTS_PER_PAGE } from "@/lib/blog-utils";
import { chuyenMucTinTucDto, dtoChuyenMucTinTuc } from "@/lib/public-site/bindings/tin-tuc-chuyen-muc";
import { timLoiPropsJson } from "@/lib/public-site/kieu";
import { trangTinTucChuyenMuc, trangTinTucThe } from "../../../trang/tin-tuc-chuyen-muc";
import { ChuyenMuc } from "./index";
import { cuaSoTrang } from "./phan-trang";

const ve = (el: React.ReactElement) => renderToStaticMarkup(el);
const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const PROPS = trangTinTucChuyenMuc.zones.main[0]!.props as Parameters<typeof ChuyenMuc>[0]["props"];

const hang = (i: number) => ({
  slug: `bai-${i}`,
  title: `Bài số ${i}`,
  excerpt: `Tóm tắt ${i}`,
  coverImage: null,
  category: "Sự kiện",
  publishedAt: new Date("2026-11-20T03:00:00Z"),
  isFeatured: false,
  content: "Nội dung ngắn.",
});
// `sangTinTucItem` của V2 cho ra TinTucItem; dùng đúng hàm đó để không tự dựng hình dữ liệu.
import { sangTinTucItem } from "@/lib/tin-tuc/du-lieu";
import { DIEU_KIEN_CONG_KHAI } from "@/lib/news/cong-khai"; // News CMS: MỘT điều kiện công khai (status + isPublished + bản duyệt)
const items = (n: number) => Array.from({ length: n }, (_, i) => sangTinTucItem(hang(i + 1) as Parameters<typeof sangTinTucItem>[0]));

const DAU = { nhan: "Chuyên mục", tieuDe: "Tin tức", tieuDeNhan: "Sự kiện", moTa: "Tổng hợp bài viết chủ đề Sự kiện.", rong: "Chưa có bài viết nào trong danh mục này", baseHref: "/tin-tuc/category/su-kien", trangHienTai: 1, tongTrang: 1 };

describe("[PUB3-CM-01] binding thuần (không truy vấn)", () => {
  it("[PUB3-CM-01a] bài → DTO đúng hình, giữ thứ tự và không có chuyên mục tab (-1)", () => {
    const d = dtoChuyenMucTinTuc(items(3), DAU);
    expect(chuyenMucTinTucDto.parse(d)).toEqual(d);
    expect(d.bai.map((b) => b.slug)).toEqual(["bai-1", "bai-2", "bai-3"]);
    expect(d.bai.every((b) => b.chiSoChuyenMuc === -1)).toBe(true);
    expect(M.news.findMany).not.toHaveBeenCalled();
    expect(M.news.count).not.toHaveBeenCalled();
  });

  it("[PUB3-CM-01b] không bao giờ ném vì chữ/số do URL quyết định: tên thẻ dài bị cắt; ?page= khổng lồ vẫn cho trang rỗng như V2", () => {
    const d = dtoChuyenMucTinTuc([], { ...DAU, tieuDeNhan: "#" + "x".repeat(500), trangHienTai: 999_999_999, tongTrang: 2 });
    expect(d.tieuDeNhan).toHaveLength(200);
    expect(d.trangHienTai).toBe(999_999_999);
    expect(d.bai).toEqual([]);
  });

  it("[PUB3-CM-01c] baseHref chỉ nhận /tin-tuc/category|tag/<slug> không có ? hay #", () => {
    for (const x of ["/tin-tuc", "/tin-tuc/category/x?a=1", "/tin-tuc/tag/a#b", "https://x.vn/tin-tuc/tag/a", "/admin/news"]) {
      expect(() => dtoChuyenMucTinTuc([], { ...DAU, baseHref: x }), x).toThrow();
    }
    expect(() => dtoChuyenMucTinTuc([], { ...DAU, baseHref: "/tin-tuc/tag/robot%20vui" })).not.toThrow();
  });
});

describe("[PUB3-CM-02] khối vẽ ra", () => {
  const khoi = (posts: ReturnType<typeof items>, o: Partial<typeof DAU> = {}) => ve(<ChuyenMuc props={PROPS} data={{ "tin-tuc.chuyen-muc": dtoChuyenMucTinTuc(posts, { ...DAU, ...o }) }} />);

  it("[PUB3-CM-02a] MỘT h1 (tiêu đề + tên chuyên mục); đường dẫn Trang chủ › Tin tức › tên, mục cuối aria-current; mỗi bài là liên kết tới /tin-tuc/<slug>", () => {
    const h = khoi(items(3));
    expect(h.match(/<h1\b/g)).toHaveLength(1);
    expect(h).toMatch(/<h1[^>]*>Tin tức <span[^>]*>Sự kiện<\/span><\/h1>/);
    expect(h).toContain('<a href="/">Trang chủ</a>');
    expect(h).toContain('<a href="/tin-tuc">Tin tức</a>');
    expect(h).toMatch(/<span aria-current="page">Sự kiện<\/span>/);
    for (let i = 1; i <= 3; i++) expect(h).toContain(`href="/tin-tuc/bai-${i}"`);
    expect(h).toContain("Chuyên mục");
    expect(h).toContain("Tổng hợp bài viết chủ đề Sự kiện.");
  });

  it("[PUB3-CM-02b] phân trang: đường dẫn thật `?page=`, trang hiện tại aria-current, «Trang trước» tắt ở trang 1; một trang ⇒ không có nav", () => {
    const h = khoi(items(POSTS_PER_PAGE), { tongTrang: 3 });
    expect(h).toContain('<nav class="pub-cm-pt" aria-label="Phân trang">');
    expect(h).toContain('href="/tin-tuc/category/su-kien?page=2"');
    expect(h).toContain('href="/tin-tuc/category/su-kien?page=3"');
    expect(h).toMatch(/aria-current="page"[^>]*>1<\/a>|<a[^>]*aria-current="page"[^>]*>1<\/a>/);
    expect(h).not.toContain('aria-label="Trang trước"');
    expect(h).toContain('aria-label="Trang sau"');
    expect(khoi(items(2), { tongTrang: 1 })).not.toContain("pub-cm-pt");
  });

  it("[PUB3-CM-02c] cửa sổ trang như V2: đầu, cuối, ±2, chỗ hở là «…»", () => {
    expect(cuaSoTrang(1, 3)).toEqual([1, 2, 3]);
    expect(cuaSoTrang(10, 20)).toEqual([1, "…", 8, 9, 10, 11, 12, "…", 20]);
    expect(cuaSoTrang(1, 20)).toEqual([1, 2, 3, "…", 20]);
  });

  it("[PUB3-CM-02d] không có bài ⇒ nói rõ bằng câu V2 + «Ba mẹ quay lại sau nhé!», không thẻ, không phân trang", () => {
    const h = khoi([], { trangHienTai: 5, tongTrang: 3 });
    expect(h).toContain("Chưa có bài viết nào trong danh mục này");
    expect(h).toContain("Ba mẹ quay lại sau nhé!");
    expect(h).not.toContain("pub-tt-the");
    expect(h).not.toContain("pub-cm-pt");
  });

  it("[PUB3-CM-02e] data sai hình ⇒ khối ném; props là JSON thuần; hai route dùng cùng một khối", () => {
    expect(() => ve(<ChuyenMuc props={PROPS} data={{ "tin-tuc.chuyen-muc": { sai: true } }} />)).toThrow();
    expect(timLoiPropsJson(trangTinTucChuyenMuc.zones.main[0]!.props)).toBeNull();
    expect(trangTinTucThe.zones.main[0]!.khoi).toBe(trangTinTucChuyenMuc.zones.main[0]!.khoi);
  });
});

type Nut = { type?: unknown; props?: { children?: unknown; [k: string]: unknown } };
function ten(n: unknown, ra: string[] = []): string[] {
  if (Array.isArray(n)) n.forEach((x) => ten(x, ra));
  else if (n && typeof n === "object") {
    const e = n as Nut;
    if (typeof e.type === "function") ra.push((e.type as { name: string }).name);
    ten(e.props?.children, ra);
    for (const [k, v] of Object.entries(e.props ?? {})) if (k !== "children" && v && typeof v === "object" && "$$typeof" in (v as object)) ten(v, ra);
  }
  return ra;
}
function timProps(n: unknown, ten_: string): Record<string, unknown> | null {
  if (Array.isArray(n)) {
    for (const x of n) {
      const r = timProps(x, ten_);
      if (r) return r;
    }
  } else if (n && typeof n === "object") {
    const e = n as Nut;
    if (typeof e.type === "function" && (e.type as { name: string }).name === ten_) return e.props as Record<string, unknown>;
    const r = timProps(e.props?.children, ten_);
    if (r) return r;
    for (const v of Object.values(e.props ?? {})) {
      if (v && typeof v === "object" && "$$typeof" in (v as object)) {
        const r2 = timProps(v, ten_);
        if (r2) return r2;
      }
    }
  }
  return null;
}

describe("[PUB3-CM-03] page.tsx: logic V2 giữ nguyên, cờ rẽ nhánh SAU 404", () => {
  const cu = process.env.PUBLIC_V3_ROUTES;
  beforeEach(() => {
    M.news.findMany.mockReset().mockResolvedValue([hang(1), hang(2)]);
    M.news.count.mockReset().mockResolvedValue(20);
  });
  afterEach(() => {
    if (cu === undefined) delete process.env.PUBLIC_V3_ROUTES;
    else process.env.PUBLIC_V3_ROUTES = cu;
  });
  const chay = async (loai: "category" | "tag", slug: string, page?: string) => {
    const { default: Trang } = await import(loai === "category" ? "@/app/(public)/tin-tuc/category/[slug]/page" : "@/app/(public)/tin-tuc/tag/[slug]/page");
    return Trang({ params: Promise.resolve({ slug }), searchParams: Promise.resolve(page === undefined ? {} : { page }) });
  };

  it("[PUB3-CM-03a] cờ TẮT ⇒ khung V2 (TinTucHero + DanhSachPhanTrang), không có khối V3; truy vấn đúng như V2 (trang, bỏ qua, nhãn)", async () => {
    delete process.env.PUBLIC_V3_ROUTES;
    const t = ten(await chay("category", "phu-huynh", "3"));
    expect(t).toContain("TinTucHero");
    expect(t).toContain("DanhSachPhanTrang");
    expect(t).not.toContain("TinTucChuyenMucV3");
    expect(M.news.findMany.mock.calls[0]![0]).toMatchObject({ where: { ...DIEU_KIEN_CONG_KHAI, category: "phu-huynh" }, take: POSTS_PER_PAGE, skip: 2 * POSTS_PER_PAGE, orderBy: { publishedAt: "desc" } });
    expect(M.news.count.mock.calls[0]![0]).toEqual({ where: { ...DIEU_KIEN_CONG_KHAI, category: "phu-huynh" } });
  });

  it("[PUB3-CM-03b] cờ BẬT đúng khoá ⇒ khối V3 với DTO từ CHÍNH dữ liệu V2; khoá khác (tin-tuc) KHÔNG bật; `?page=` rác ⇒ trang 1; tổng trang = ceil(count/9)", async () => {
    process.env.PUBLIC_V3_ROUTES = "tin-tuc";
    expect(ten(await chay("category", "phu-huynh"))).not.toContain("TinTucChuyenMucV3");
    process.env.PUBLIC_V3_ROUTES = "tin-tuc.category";
    const p = timProps(await chay("category", "phu-huynh", "abc"), "TinTucChuyenMucV3")!;
    expect(p.loai).toBe("chuyen-muc");
    expect(p.dto).toMatchObject({ trangHienTai: 1, tongTrang: Math.ceil(20 / POSTS_PER_PAGE), baseHref: "/tin-tuc/category/phu-huynh", tieuDe: "Tin tức", nhan: "Chuyên mục" });
    expect((p.dto as { bai: unknown[] }).bai).toHaveLength(2);
    const q = timProps(await chay("category", "phu-huynh", "0"), "TinTucChuyenMucV3")!;
    expect((q.dto as { trangHienTai: number }).trangHienTai).toBe(1);
  });

  it("[PUB3-CM-03c] chuyên mục lạ ⇒ 404 TRƯỚC khi đọc cờ hay truy vấn, dù cờ BẬT", async () => {
    process.env.PUBLIC_V3_ROUTES = "*";
    await expect(chay("category", "khong-co-chuyen-muc-nay")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(M.news.findMany).not.toHaveBeenCalled();
  });

  it("[PUB3-CM-03d] thẻ: cờ tin-tuc.tag; thẻ không có bài ở trang 1 ⇒ 404 dù cờ BẬT; chữ V2 «N bài viết gắn thẻ này»", async () => {
    process.env.PUBLIC_V3_ROUTES = "tin-tuc.tag";
    const p = timProps(await chay("tag", "robot", "2"), "TinTucChuyenMucV3")!;
    expect(p.loai).toBe("the");
    expect(p.dto).toMatchObject({ tieuDeNhan: "#robot", moTa: "20 bài viết gắn thẻ này.", nhan: "Thẻ bài viết", tieuDe: "Bài viết gắn thẻ", baseHref: "/tin-tuc/tag/robot", trangHienTai: 2 });
    expect(M.news.findMany.mock.calls[0]![0]).toMatchObject({ where: { ...DIEU_KIEN_CONG_KHAI, tags: { has: "robot" } }, skip: POSTS_PER_PAGE });
    M.news.findMany.mockResolvedValue([]);
    await expect(chay("tag", "khong-ai-gan", undefined)).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("[PUB3-CM-03f] hồi quy qua page.tsx thật — thẻ có khoảng trắng (slug đã giải mã HOẶC còn mã hoá) ⇒ V3 KHÔNG nổ, link phân trang mã hoá theo thẻ đã giải mã; thẻ có `?`/`#`/`/`/`%` cũng an toàn", async () => {
    process.env.PUBLIC_V3_ROUTES = "tin-tuc.tag";
    for (const slug of ["robot vui", "robot%20vui"]) {
      const p = timProps(await chay("tag", slug, "2"), "TinTucChuyenMucV3")!;
      expect((p.dto as { baseHref: string }).baseHref, slug).toBe("/tin-tuc/tag/robot%20vui");
      expect((p.dto as { tieuDeNhan: string }).tieuDeNhan, slug).toBe("#robot vui");
      const h = ve(<ChuyenMuc props={PROPS} data={{ "tin-tuc.chuyen-muc": p.dto }} />);
      expect(h, slug).toContain('href="/tin-tuc/tag/robot%20vui?page=3"');
    }
    for (const the of ["a?b#c/d", "100%", "robot&vui=1"]) {
      const p = timProps(await chay("tag", the, "2"), "TinTucChuyenMucV3")!;
      const bh = (p.dto as { baseHref: string }).baseHref;
      expect(bh, the).toBe(`/tin-tuc/tag/${encodeURIComponent(the)}`);
      expect(bh, the).not.toMatch(/[?#\s]/);
    }
  });

  it("[PUB3-CM-03g] hồi quy qua page.tsx thật — `?page=` là số HỮU HẠN vượt Number.MAX_SAFE_INTEGER ⇒ V3 ra trạng thái RỖNG như V2 (không ném), không phân trang; cả chuyên mục lẫn thẻ", async () => {
    process.env.PUBLIC_V3_ROUTES = "*";
    const khung = "9".repeat(22); // parseInt ⇒ 1e21: hữu hạn, không an toàn
    expect(Number.isFinite(parseInt(khung, 10))).toBe(true);
    for (const [loai, slug] of [["category", "phu-huynh"], ["tag", "robot"]] as const) {
      M.news.findMany.mockReset().mockResolvedValue([]); // skip khổng lồ ⇒ V2 cũng rỗng (hoặc .catch ⇒ [])
      M.news.count.mockReset().mockResolvedValue(20);
      const p = timProps(await chay(loai, slug, khung), "TinTucChuyenMucV3")!;
      const dto = p.dto as { trangHienTai: number; bai: unknown[] };
      expect(dto.trangHienTai, loai).toBe(Number.MAX_SAFE_INTEGER);
      expect(dto.bai, loai).toEqual([]);
      const h = ve(<ChuyenMuc props={PROPS} data={{ "tin-tuc.chuyen-muc": p.dto }} />);
      expect(h, loai).toContain(loai === "tag" ? "Chưa có bài viết nào gắn thẻ này" : "Chưa có bài viết nào trong danh mục này");
      expect(h, loai).not.toContain("pub-cm-pt");
      // V2 (cờ TẮT) với cùng đầu vào cũng không ném
      delete process.env.PUBLIC_V3_ROUTES;
      await expect(chay(loai, slug, khung), loai).resolves.toBeTruthy();
      process.env.PUBLIC_V3_ROUTES = "*";
    }
    // `?page=Infinity` (parseInt ⇒ NaN ⇒ trang 1) và trang tổng/hiện tại cực đại ở lớp DTO
    const d = dtoChuyenMucTinTuc([], { ...DAU, trangHienTai: 1e30, tongTrang: Infinity });
    expect(d.trangHienTai).toBe(Number.MAX_SAFE_INTEGER);
    expect(d.tongTrang).toBe(0);
  });

  it("[PUB3-CM-03e] nguồn: đúng MỘT lời gọi theo cờ, đặt SAU notFound(); không revalidate/force-dynamic/cookies/headers; metadata, static params, canonical, JSON-LD V2 còn nguyên và nằm NGOÀI nhánh cờ", () => {
    for (const [f, khoa] of [
      ["app/(public)/tin-tuc/category/[slug]/page.tsx", "tin-tuc.category"],
      ["app/(public)/tin-tuc/tag/[slug]/page.tsx", "tin-tuc.tag"],
    ] as const) {
      const s = doc(f);
      expect(s.match(/daChuyenV3\(/g), f).toHaveLength(1);
      expect(s).toContain(`daChuyenV3('${khoa}', danhSachRouteV3())`);
      expect(s.replace(/\/\/.*$/gm, "")).not.toMatch(/export const revalidate|force-dynamic|cookies\(|headers\(|connection\(/);
      expect(s.indexOf("notFound()"), f).toBeLessThan(s.indexOf("daChuyenV3("));
      expect(s).toContain("export async function generateMetadata");
      expect(s).toContain("alternates: { canonical:");
      expect(s.match(/breadcrumbJsonLd\(/g), f).toHaveLength(1);
      expect(s.indexOf("breadcrumbJsonLd("), f).toBeLessThan(s.indexOf("{v3 ?"));
      expect(s).toContain("await searchParams");
    }
    expect(doc("app/(public)/tin-tuc/category/[slug]/page.tsx")).toContain("export async function generateStaticParams");
    // lưới CO-02 (lib/public-site/noi-co.test.ts) ghi hai trang này vào danh sách miễn searchParams
    const co = doc("lib/public-site/noi-co.test.ts");
    expect(co).toContain('tep: "app/(public)/tin-tuc/category/[slug]/page.tsx"');
    expect(co).toContain('tep: "app/(public)/tin-tuc/tag/[slug]/page.tsx"');
  });
});
