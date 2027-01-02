// PS-v3 N-5b — lưới SEO vàng: bộ so + tệp vàng V2 + tệp «lệch đã duyệt». Mỗi phép so có ca ĐỎ (cấy lệch vào bản sao tệp vàng thật).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { kiemTepDuyet, lamPhang, soVang, tinhLech, type TepLechDaDuyet } from "./seo-vang";

type Vang = Parameters<typeof soVang>[0];
type G = {
  sitemap: { urls: string[]; status: number };
  robotsTxt: { body: string; status: number };
  routes: Record<string, Record<string, unknown>>;
  legacySlugRedirectsMeasured: Record<string, Record<string, unknown>>;
};

const doc = (f: string) => JSON.parse(readFileSync(resolve(process.cwd(), f), "utf8")) as Record<string, unknown>;
const VANG = (doc("tests/seo-vang/vang-v2.json") as { golden: Vang }).golden;
const DUYET = doc("tests/seo-vang/lech-da-duyet.json") as unknown as TepLechDaDuyet;
const sao = <U>(o: U): U => JSON.parse(JSON.stringify(o)) as U;
const moi = (sua: (g: G) => void): Vang => {
  const g = sao(VANG) as unknown as G;
  sua(g);
  return g as unknown as Vang;
};

describe("[PUB3-SEO-01] tệp vàng V2", () => {
  it("[PUB3-SEO-01a] đủ phần: 114 URL sitemap, 138 route, thân robots, 8 redirect slug cũ; không lẫn meta của lượt chụp", () => {
    const g = VANG as unknown as G;
    expect(g.sitemap.urls).toHaveLength(114);
    expect(Object.keys(g.routes)).toHaveLength(138);
    expect(g.robotsTxt.body).toBe("User-Agent: *\nDisallow: /\n\n");
    expect(Object.keys(g.legacySlugRedirectsMeasured)).toHaveLength(8);
    expect(Object.keys(doc("tests/seo-vang/vang-v2.json")).sort()).toEqual(["ghiChu", "golden"]);
  });

  it("[PUB3-SEO-01b] tệp «lệch đã duyệt» hợp lệ và RỖNG (chưa trang nào chuyển V3 ⇒ cờ BẬT cũng phải khớp tuyệt đối)", () => {
    expect(kiemTepDuyet(DUYET)).toEqual([]);
    expect(DUYET.lech).toEqual([]);
  });
});

describe("[PUB3-SEO-02] cờ TẮT: khớp tuyệt đối", () => {
  it("[PUB3-SEO-02a] chính nó ⇒ 0 lệch (cả hai chế độ)", () => {
    expect(soVang(VANG, sao(VANG), "tat")).toEqual({ loi: [], daDuyet: [], soLech: 0 });
    expect(soVang(VANG, sao(VANG), "bat", DUYET).loi).toEqual([]);
  });

  it("[PUB3-SEO-02b] thứ tự mảng JSON-LD không phải lệch", () => {
    const m = moi((g) => (g.routes["/lien-he"]!.jsonLdTypes as string[]).reverse());
    expect(soVang(VANG, m, "tat").soLech).toBe(0);
  });

  const LECH: [string, (g: G) => void, string][] = [
    ["title", (g) => (g.routes["/lien-he"]!.title = "Khác"), "routes[/lien-he].title"],
    ["description", (g) => (g.routes["/lien-he"]!.description = "Khác"), "routes[/lien-he].description"],
    ["canonical", (g) => (g.routes["/lien-he"]!.canonical = "https://satarobo.vn/khac"), "routes[/lien-he].canonical"],
    ["robots meta", (g) => (g.routes["/lien-he"]!.robotsMeta = "noindex"), "routes[/lien-he].robotsMeta"],
    ["og:url", (g) => (g.routes["/lien-he"]!.ogUrl = null), "routes[/lien-he].ogUrl"],
    ["số h1", (g) => (g.routes["/lien-he"]!.h1Count = 2), "routes[/lien-he].h1Count"],
    ["loại JSON-LD", (g) => (g.routes["/lien-he"]!.jsonLdTypes = ["BreadcrumbList"]), "routes[/lien-he].jsonLdTypes"],
    ["mã trạng thái", (g) => (g.routes["/lien-he"]!.status = 500), "routes[/lien-he].status"],
    ["trang 404 thành 200", (g) => (g.routes["/khong-ton-tai-psv3"]!.status = 200), "routes[/khong-ton-tai-psv3].status"],
    ["mất một route", (g) => delete g.routes["/lien-he"], "routes[/lien-he]"],
    ["thừa một route", (g) => (g.routes["/moi"] = { status: 200 }), "routes[/moi]"],
    ["sitemap thêm URL", (g) => g.sitemap.urls.push("https://satarobo.vn/moi"), "sitemap.urls+https://satarobo.vn/moi"],
    ["sitemap mất URL", (g) => g.sitemap.urls.shift(), "sitemap.urls+"],
    ["sitemap status", (g) => (g.sitemap.status = 500), "sitemap.status"],
    ["robots.txt", (g) => (g.robotsTxt.body = "User-Agent: *\nAllow: /\n"), "robotsTxt.body"],
    ["redirect slug cũ", (g) => (g.legacySlugRedirectsMeasured["/khoa-hoc/sp1"]!.location = "/khoa-hoc/khac"), "legacy[/khoa-hoc/sp1].location"],
    ["redirect slug cũ mã", (g) => (g.legacySlugRedirectsMeasured["/khoa-hoc/sp1"]!.get = 302), "legacy[/khoa-hoc/sp1].get"],
  ];

  it.each(LECH)("[PUB3-SEO-02c] cờ TẮT, lệch %s ⇒ ĐỎ", (_t, sua, khoa) => {
    const kq = soVang(VANG, moi(sua), "tat");
    expect(kq.loi.length).toBeGreaterThanOrEqual(1);
    expect(kq.loi.some((l) => l.includes(khoa)), kq.loi.join("\n")).toBe(true);
  });

  it.each(LECH)("[PUB3-SEO-02d] cờ BẬT + tệp duyệt RỖNG, lệch %s ⇒ ĐỎ", (_t, sua, khoa) => {
    const kq = soVang(VANG, moi(sua), "bat", DUYET);
    expect(kq.loi.some((l) => l.startsWith("LỆCH CHƯA DUYỆT") && l.includes(khoa))).toBe(true);
  });
});

describe("[PUB3-SEO-03] cờ BẬT: chỉ lệch có trong tệp «lệch đã duyệt»", () => {
  const sua = (g: G) => (g.routes["/lien-he"]!.title = "Tiêu đề V3");
  const duyet = (them: Partial<TepLechDaDuyet["lech"][number]> = {}): TepLechDaDuyet => ({
    lech: [{ khoa: "routes[/lien-he].title", lyDo: "Owner duyệt đổi tiêu đề trang liên hệ (PS-OD-xx).", ...them }],
  });

  it("[PUB3-SEO-03a] lệch có mục duyệt ⇒ XANH và ghi nhận lý do", () => {
    const kq = soVang(VANG, moi(sua), "bat", duyet());
    expect(kq.loi).toEqual([]);
    expect(kq.daDuyet).toHaveLength(1);
    expect(kq.daDuyet[0]).toContain("Owner duyệt");
  });

  it("[PUB3-SEO-03b] mục duyệt ràng giá trị mới: đúng ⇒ xanh; giá trị khác ⇒ ĐỎ", () => {
    expect(soVang(VANG, moi(sua), "bat", duyet({ den: JSON.stringify("Tiêu đề V3") })).loi).toEqual([]);
    expect(soVang(VANG, moi(sua), "bat", duyet({ den: JSON.stringify("Tiêu đề khác") })).loi.length).toBeGreaterThan(0);
  });

  it("[PUB3-SEO-03c] chỉ duyệt đúng khoá: lệch THỨ HAI (canonical) vẫn ĐỎ", () => {
    const m = moi((g) => {
      sua(g);
      g.routes["/lien-he"]!.canonical = "https://satarobo.vn/khac";
    });
    const kq = soVang(VANG, m, "bat", duyet());
    expect(kq.loi).toHaveLength(1);
    expect(kq.loi[0]).toContain("canonical");
  });

  it("[PUB3-SEO-03d] mục duyệt THỪA (không còn lệch) ⇒ ĐỎ — tệp phải sạch", () => {
    const kq = soVang(VANG, sao(VANG), "bat", duyet());
    expect(kq.loi).toEqual(["MỤC DUYỆT THỪA (không còn lệch này): routes[/lien-he].title"]);
  });

  it("[PUB3-SEO-03e] mục duyệt hỏng: thiếu lý do / lý do ngắn / trùng ⇒ ĐỎ", () => {
    expect(kiemTepDuyet({ lech: [{ khoa: "x", lyDo: "" }] })).toHaveLength(1);
    expect(kiemTepDuyet({ lech: [{ khoa: "x", lyDo: "ngắn" }] })).toHaveLength(1);
    expect(kiemTepDuyet({ lech: [{ khoa: "", lyDo: "đủ dài để qua cổng" }] }).length).toBeGreaterThan(0);
    expect(kiemTepDuyet({ lech: [{ khoa: "x", den: "1", lyDo: "lý do đủ dài 1" }, { khoa: "x", den: "2", lyDo: "lý do đủ dài 2" }] })).toHaveLength(0);
    expect(kiemTepDuyet({ lech: [{ khoa: "x", lyDo: "lý do đủ dài 1" }, { khoa: "x", lyDo: "lý do khác nhưng cùng khoá" }] })).toHaveLength(1);
    const kq = soVang(VANG, moi(sua), "bat", { lech: [{ khoa: "routes[/lien-he].title", lyDo: "ngắn" }] });
    expect(kq.loi.some((l) => l.includes("lý do duyệt"))).toBe(true);
  });

  it("[PUB3-SEO-03f] sitemap thêm URL cần duyệt TỪNG URL", () => {
    const m = moi((g) => g.sitemap.urls.push("https://satarobo.vn/a", "https://satarobo.vn/b"));
    const kq = soVang(VANG, m, "bat", { lech: [{ khoa: "sitemap.urls+https://satarobo.vn/a", lyDo: "trang mới đã duyệt vào sitemap" }] });
    expect(kq.loi).toHaveLength(1);
    expect(kq.loi[0]).toContain("/b");
  });
});

describe("[PUB3-SEO-04] bộ làm phẳng", () => {
  it("[PUB3-SEO-04a] không bỏ sót phần nào: số khoá = URL + 2 + 2 + (1 + trường) mỗi route + (1 + trường) mỗi redirect", () => {
    const g = VANG as unknown as G;
    const phang = lamPhang(VANG);
    const dem = (o: Record<string, Record<string, unknown>>) => Object.values(o).reduce((s, r) => s + 1 + Object.keys(r).length, 0);
    expect(Object.keys(phang)).toHaveLength(g.sitemap.urls.length + 2 + 2 + dem(g.routes) + dem(g.legacySlugRedirectsMeasured));
  });

  it("[PUB3-SEO-04b] tinhLech: khoá chỉ có một phía ⇒ tu/den undefined", () => {
    expect(tinhLech({ a: "1" }, { b: "2" })).toEqual([
      { khoa: "a", tu: "1", den: undefined },
      { khoa: "b", tu: undefined, den: "2" },
    ]);
  });
});
