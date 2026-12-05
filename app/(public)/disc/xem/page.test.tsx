// @vitest-environment jsdom
/**
 * [DISC-XEM-PG-*] Trang vỏ `/disc/xem` (token ở FRAGMENT ⇒ trang KHÔNG biết token và không chứa dữ liệu của trẻ).
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class NotFoundGia extends Error {
  readonly digest = "NEXT_NOT_FOUND";
}

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new NotFoundGia("NEXT_NOT_FOUND");
  },
}));
vi.mock("./ho-so-tu-lien-ket", () => ({ HoSoTuLienKet: () => null }));

import HoSoPage, { dynamic, metadata } from "./page";

const cu = process.env.DISC_ENABLED;
beforeEach(() => {
  process.env.DISC_ENABLED = "true";
});
afterEach(() => {
  if (cu === undefined) delete process.env.DISC_ENABLED;
  else process.env.DISC_ENABLED = cu;
});

describe("[DISC-XEM-PG-01] trang vỏ", () => {
  it("cờ DISC tắt ⇒ notFound; bật ⇒ vẽ vỏ client", () => {
    delete process.env.DISC_ENABLED;
    expect(() => HoSoPage()).toThrow(NotFoundGia);
    process.env.DISC_ENABLED = "true";
    expect(HoSoPage()).toBeTruthy();
  });
  it("động (không cache), không lập chỉ mục, không bản chụp, KHÔNG gửi Referer; tiêu đề trung tính", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(metadata.robots).toMatchObject({ index: false, follow: false, nocache: true, noarchive: true });
    expect(metadata.referrer).toBe("no-referrer");
    expect(String(metadata.title)).toBe("Hồ sơ Robot tính cách | Sata Robo");
  });
  it("trang là Server Component KHÔNG nhận params/searchParams (không có đường nào để token tới máy chủ qua URL) và không đọc cookie/header", () => {
    const t = readFileSync("app/(public)/disc/xem/page.tsx", "utf8");
    expect(t).not.toMatch(/params|searchParams|cookies\(|headers\(|rateLimit|moHoSo|db\b/);
    expect(t).toContain("pub-design/disc-v2.css");
    expect(t).toContain("pub-design/disc.css");
  });
  it("không còn route đường-dẫn-token `/disc/xem/[token]`", async () => {
    const { existsSync } = await import("node:fs");
    expect(existsSync("app/(public)/disc/xem/[token]")).toBe(false);
  });
});
