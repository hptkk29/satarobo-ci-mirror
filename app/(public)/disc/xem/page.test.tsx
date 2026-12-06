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
const cuV2 = process.env.GOC_GIA_DINH_V2_ENABLED;
const cuMoi = process.env.DISC_MOI_ENABLED;
beforeEach(() => {
  process.env.DISC_ENABLED = "true";
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.DISC_MOI_ENABLED = "true";
});
afterEach(() => {
  if (cu === undefined) delete process.env.DISC_ENABLED;
  else process.env.DISC_ENABLED = cu;
  if (cuV2 === undefined) delete process.env.GOC_GIA_DINH_V2_ENABLED;
  else process.env.GOC_GIA_DINH_V2_ENABLED = cuV2;
  if (cuMoi === undefined) delete process.env.DISC_MOI_ENABLED;
  else process.env.DISC_MOI_ENABLED = cuMoi;
});

describe("[DISC-XEM-PG-01] trang vỏ", () => {
  it("cờ DISC tắt ⇒ notFound; bật ⇒ vẽ vỏ client", () => {
    delete process.env.DISC_ENABLED;
    expect(() => HoSoPage()).toThrow(NotFoundGia);
    process.env.DISC_ENABLED = "true";
    expect(HoSoPage()).toBeTruthy();
  });
  // FLAG-AUDIT-0512 L3 → W15: DISC bật (PROD hiện true) mà cờ DISC MỚI tắt/vắng ⇒ 404 BẤT KỂ cờ V2, không dựng vỏ hồ sơ.
  it.each([["vắng", undefined], ["false", "false"], ["TRUE (sai chữ hoa)", "TRUE"]])("[L3/W15] DISC bật + DISC MỚI %s ⇒ notFound (V2 bật hay tắt)", (_ten, moi) => {
    for (const v2 of ["true", undefined]) {
      if (v2 === undefined) delete process.env.GOC_GIA_DINH_V2_ENABLED;
      else process.env.GOC_GIA_DINH_V2_ENABLED = v2;
      if (moi === undefined) delete process.env.DISC_MOI_ENABLED;
      else process.env.DISC_MOI_ENABLED = moi;
      expect(() => HoSoPage()).toThrow(NotFoundGia);
    }
  });
  it("[W15-S2] DISC MỚI bật + V2 TẮT ⇒ vẽ vỏ (không theo cờ V2)", () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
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
