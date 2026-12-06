// [GGD-SM] Sitemap theo cờ: chỉ ba trang giới thiệu, chỉ khi cờ V2 VÀ cờ tính năng cùng bật.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: { news: { findMany: vi.fn(async () => []) }, jobPosting: { findMany: vi.fn(async () => []) } } }));

import sitemap, { dynamic } from "./sitemap";

const CUA_GOC = ["/disc", "/suc-khoe", "/tu-sach"];
const duong = async () => (await sitemap()).map((m) => new URL(m.url).pathname);
const cuaGoc = async () => (await duong()).filter((p) => CUA_GOC.includes(p));
const bat = (...bien: string[]) => bien.forEach((b) => vi.stubEnv(b, "true"));

beforeEach(() => {
  vi.unstubAllEnvs();
  for (const b of ["GOC_GIA_DINH_V2_ENABLED", "DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED"]) vi.stubEnv(b, "");
});

describe("[GGD-SM-01] sitemap theo cờ", () => {
  it("cờ V2 tắt ⇒ không thêm gì dù ba tính năng bật; sitemap y hệt lúc mọi cờ tắt", async () => {
    const goc = await duong();
    bat("DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED");
    expect(await duong()).toEqual(goc);
    expect(await cuaGoc()).toEqual([]);
  });

  it("V2 bật mà tính năng tắt ⇒ không thêm", async () => {
    bat("GOC_GIA_DINH_V2_ENABLED");
    expect(await cuaGoc()).toEqual([]);
  });

  it.each([
    ["DISC_ENABLED", "/disc"],
    ["SUC_KHOE_ENABLED", "/suc-khoe"],
    ["TU_SACH_ENABLED", "/tu-sach"],
  ])("chỉ %s bật ⇒ chỉ thêm %s", async (bien, mong) => {
    bat("GOC_GIA_DINH_V2_ENABLED", bien);
    expect(await cuaGoc()).toEqual([mong]);
  });

  it("đối chứng dương: bật đủ ⇒ cả ba; KHÔNG BAO GIỜ có trang làm bài hay trang quà", async () => {
    bat("GOC_GIA_DINH_V2_ENABLED", "DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED");
    expect(await cuaGoc()).toEqual(CUA_GOC);
    const tatCa = await duong();
    expect(tatCa.filter((p) => p.startsWith("/disc/") || p.startsWith("/goc-gia-dinh"))).toEqual([]);
    expect(tatCa).toContain("/khoa-hoc");
  });

  it("sitemap đọc cờ lúc CHẠY — không dựng sẵn lúc build", () => {
    expect(dynamic).toBe("force-dynamic");
  });
});
