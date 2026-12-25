// @vitest-environment node
// [PUB3-RBS] /khoa-hoc/luyenthirobosim (Owner 22/12): khoá luyện thi RoboSim R1/R2 online nay bán trong «Khoá online» ⇒ chuyển hướng VĨNH VIỄN
// sang /khoa-online — CHỈ khi trang đích có (cờ route `khoa-online` được gọi đúng tên); cờ tắt thì giữ trang cũ (không chuyển hướng vào 404).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dieu = vi.hoisted(() => ({ permanentRedirect: vi.fn((url: string) => { throw new Error(`NEXT_REDIRECT ${url}`); }) }));
vi.mock("next/navigation", () => ({ permanentRedirect: dieu.permanentRedirect }));
vi.mock("@/components/public/khoa-hoc/trang-nhom", () => ({ TrangLuyenThiOnline: () => "V2" }));
vi.mock("@/components/public/v3/trang/khoa-hoc-v3", () => ({ LuyenThiOnlineV3: () => "V3" }));

import Page from "./page";

beforeEach(() => {
  dieu.permanentRedirect.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("[PUB3-RBS-01] chuyển hướng RoboSim online → /khoa-online", () => {
  it("[PUB3-RBS-01a] cờ `khoa-online` được gọi tên (như TEST/PROD 22/12) ⇒ permanentRedirect('/khoa-online') (308), không vẽ trang cũ", () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "trang-chu,khoa-hoc,khoa-online,gio-hang");
    expect(() => Page()).toThrow("NEXT_REDIRECT /khoa-online");
    expect(dieu.permanentRedirect).toHaveBeenCalledExactlyOnceWith("/khoa-online");
  });

  it.each([
    ["vắng cờ", ""],
    ["chỉ `*` (không gọi đúng tên)", "*"],
    ["route khác", "trang-chu,khoa-hoc"],
  ])("[PUB3-RBS-01b] ĐỐI CHỨNG %s ⇒ KHÔNG chuyển hướng, trang cũ vẫn vẽ", (_ten, routes) => {
    vi.stubEnv("PUBLIC_V3_ROUTES", routes);
    expect(() => Page()).not.toThrow();
    expect(dieu.permanentRedirect).not.toHaveBeenCalled();
  });
});
