// PS-v3 N-5b — sitemap.xml: tập URL cố định + động (tin tức, tuyển dụng), chịu lỗi DB, KHÔNG phụ thuộc cờ V3, khớp tệp vàng V2.
// (Phần cờ Góc gia đình đã có lưới riêng `sitemap.goc-gia-dinh.test.ts`.)
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockDb = vi.hoisted(() => ({
  news: { findMany: vi.fn() },
  jobPosting: { findMany: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db: mockDb }));

import sitemap from "./sitemap";
import { allLegalSlugs } from "@/lib/legal-pages";
import { VALID_COURSE_SLUGS } from "@/components/legacy-laptrinhrobot/_data/courses-details";

const BASE = "https://satarobo.vn";
const NGAY = new Date("2026-11-01T00:00:00Z");
const TAT = ["GOC_GIA_DINH_V2_ENABLED", "DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED", "PUBLIC_V3_ROUTES", "PUBLIC_V3_KHUNG"];

beforeEach(() => {
  vi.unstubAllEnvs();
  for (const b of TAT) vi.stubEnv(b, "");
  mockDb.news.findMany.mockReset().mockResolvedValue([]);
  mockDb.jobPosting.findMany.mockReset().mockResolvedValue([]);
});

const urls = async () => (await sitemap()).map((m) => m.url);
const VANG = (JSON.parse(readFileSync(resolve(process.cwd(), "tests/seo-vang/vang-v2.json"), "utf8")) as { golden: { sitemap: { urls: string[] } } }).golden.sitemap.urls;
const TINH = VANG.filter((u) => !/^https:\/\/satarobo\.vn\/(tin-tuc|tuyen-dung)\/./.test(u));

describe("[PUB3-SM-01] tập URL cố định", () => {
  it("[PUB3-SM-01a] DB rỗng ⇒ đúng bằng phần KHÔNG theo DB của tệp vàng V2 (cờ mặc định TẮT)", async () => {
    expect([...(await urls())].sort()).toEqual([...TINH].sort());
  });

  it("[PUB3-SM-01b] trang tĩnh, 10 chính sách pháp lý và các khoá học đều có; mọi URL gốc là satarobo.vn (không lộ host TEST)", async () => {
    const u = await urls();
    for (const p of ["", "/ve-chung-toi", "/khoa-hoc", "/khoa-hoc/laptrinhrobot", "/khoa-hoc/luyenthirobosim", "/tuyen-dung", "/lien-he", "/tin-tuc"]) expect(u, p).toContain(`${BASE}${p}`);
    for (const s of allLegalSlugs()) expect(u, s).toContain(`${BASE}/${s}`);
    for (const s of VALID_COURSE_SLUGS) expect(u, s).toContain(`${BASE}/khoa-hoc/${s}`);
    expect(u.every((x) => x === BASE || x.startsWith(`${BASE}/`))).toBe(true);
    expect(u).not.toContain(`${BASE}/hoc-cu`);
    expect(u).not.toContain(`${BASE}/vinh-danh`);
    expect(new Set(u).size).toBe(u.length);
  });
});

describe("[PUB3-SM-02] nội dung động từ DB", () => {
  it("[PUB3-SM-02a] chỉ bài ĐÃ XUẤT BẢN và việc ĐANG MỞ được hỏi; slug vào URL; lastModified lấy từ updatedAt", async () => {
    mockDb.news.findMany.mockResolvedValue([{ slug: "bai-mot", updatedAt: NGAY }]);
    mockDb.jobPosting.findMany.mockResolvedValue([{ slug: "viec-mot", updatedAt: NGAY }]);
    const m = await sitemap();
    const bai = m.find((x) => x.url === `${BASE}/tin-tuc/bai-mot`);
    const viec = m.find((x) => x.url === `${BASE}/tuyen-dung/viec-mot`);
    expect(bai?.lastModified).toEqual(NGAY);
    expect(viec?.lastModified).toEqual(NGAY);
    expect(mockDb.news.findMany.mock.calls[0]![0]).toMatchObject({ where: { isPublished: true } });
    expect(mockDb.jobPosting.findMany.mock.calls[0]![0]).toMatchObject({ where: { status: "OPEN" } });
  });

  it("[PUB3-SM-02b] DB lỗi ⇒ sitemap vẫn trả phần tĩnh (không 500, không rỗng)", async () => {
    mockDb.news.findMany.mockRejectedValue(new Error("db down"));
    mockDb.jobPosting.findMany.mockRejectedValue(new Error("db down"));
    expect([...(await urls())].sort()).toEqual([...TINH].sort());
  });

  it("[PUB3-SM-02c] URL động đứng SAU URL tĩnh (thứ tự: tĩnh, pháp lý, tin, việc, khoá học)", async () => {
    mockDb.news.findMany.mockResolvedValue([{ slug: "b", updatedAt: NGAY }]);
    mockDb.jobPosting.findMany.mockResolvedValue([{ slug: "v", updatedAt: NGAY }]);
    const u = await urls();
    expect(u.indexOf(`${BASE}/tin-tuc/b`)).toBeGreaterThan(u.indexOf(`${BASE}/lien-he`));
    expect(u.indexOf(`${BASE}/tuyen-dung/v`)).toBeGreaterThan(u.indexOf(`${BASE}/tin-tuc/b`));
  });
});

describe("[PUB3-SM-03] cờ V3 không đổi sitemap", () => {
  it("[PUB3-SM-03a] PUBLIC_V3_ROUTES=* và PUBLIC_V3_KHUNG=true ⇒ tập URL Y HỆT cờ TẮT (chưa trang nào chuyển V3, và V3 không đổi URL)", async () => {
    mockDb.news.findMany.mockResolvedValue([{ slug: "b", updatedAt: NGAY }]);
    const tat = [...(await urls())].sort();
    vi.stubEnv("PUBLIC_V3_ROUTES", "*");
    vi.stubEnv("PUBLIC_V3_KHUNG", "true");
    expect([...(await urls())].sort()).toEqual(tat);
  });

  it("[PUB3-SM-03b] sitemap.ts không đọc cờ V3", () => {
    const s = readFileSync(resolve(process.cwd(), "app/sitemap.ts"), "utf8");
    expect(s).not.toMatch(/PUBLIC_V3_|danhSachRouteV3|isPublicV3KhungEnabled|daChuyenV3/);
  });
});
