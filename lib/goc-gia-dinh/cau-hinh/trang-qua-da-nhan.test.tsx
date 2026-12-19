// @vitest-environment jsdom
// [GGD-DN] «Mở quà đã nhận» (/goc-gia-dinh/qua). Chạy CHÍNH trang; chỉ thay thẻ `sr_qua` và DB cấu hình.
// Luật: chỉ bày bộ có trong THẺ máy này + tính năng đang bật + còn món; không ô nhập nào; cờ V2 tắt ⇒ 404.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const h = vi.hoisted(() => ({
  the: [] as { nguon: string; het: number; tuLink: boolean }[],
  getSetting: vi.fn(async (_k: string): Promise<unknown> => ({})),
}));
vi.mock("@/lib/goc-gia-dinh/doc-the-qua", () => ({ theQuaDaNhan: vi.fn(async () => h.the) }));
vi.mock("@/lib/settings/service", () => ({ getSetting: h.getSetting }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import Trang, { metadata } from "@/app/(public)/goc-gia-dinh/qua/page";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { cauHinhQuaSchema } from "./hinh";

const conHan = (nguon: string, ngay = 10) => ({ nguon, het: Math.floor(Date.now() / 1000) + ngay * 86_400, tuLink: false });
const cauHinh = (v: unknown) => h.getSetting.mockResolvedValue(cauHinhQuaSchema.parse(v));
async function ve() {
  const hop = document.createElement("div");
  hop.innerHTML = renderToStaticMarkup(await Trang());
  return hop;
}
const lienKetMo = (goc: HTMLElement) => Array.from(goc.querySelectorAll<HTMLAnchorElement>(".ggd-ds-bo li a")).map((a) => a.getAttribute("href"));

beforeEach(() => {
  vi.unstubAllEnvs();
  for (const k of ["GOC_GIA_DINH_V2_ENABLED", "DISC_ENABLED", "TU_SACH_ENABLED", "SUC_KHOE_ENABLED"]) vi.stubEnv(k, "true");
  h.the = [];
  h.getSetting.mockReset();
  h.getSetting.mockResolvedValue({});
});

describe("[GGD-DN] mở quà đã nhận", () => {
  it("[GGD-DN-01] cờ V2 TẮT ⇒ 404, kể cả máy đang có thẻ", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    h.the = [conHan("suc-khoe")];
    await expect(Trang()).rejects.toThrow("NOT_FOUND");
  });

  it("[GGD-DN-02] trang không cho máy tìm kiếm đánh chỉ mục", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("[GGD-DN-03] chỉ bày bộ CÓ TRONG THẺ, đúng tên, số món, hạn còn lại; không phiếu, không ô nhập, không Zalo / mã / ngày nhận", async () => {
    h.the = [conHan("suc-khoe", 10)];
    const goc = await ve();
    const bo = boQuaDangBat("suc-khoe")!;
    expect(lienKetMo(goc)).toEqual(["/goc-gia-dinh/qua/suc-khoe"]);
    expect(goc.querySelector(".ggd-ds-bo")!.textContent).toContain(bo.ten);
    expect(goc.querySelector(".ggd-ds-bo")!.textContent).toContain(`${bo.mon.length} món`);
    expect(goc.querySelector(".ggd-ds-bo")!.textContent).toContain("Máy này giữ quyền mở quà tối đa 10 ngày");
    expect(goc.querySelectorAll("h1")).toHaveLength(1);
    expect(goc.querySelector("form, input, select, textarea")).toBeNull();
    expect(goc.textContent).not.toMatch(/Zalo|số điện thoại|[Mm]ã xác|Nhận ngày|30 phút/);
  });

  it("[GGD-DN-04] thẻ nhiều bộ ⇒ đủ các bộ; ảnh bìa là ảnh xem trước tĩnh (không dựng nội dung quà)", async () => {
    h.the = [conHan("disc"), conHan("suc-khoe"), conHan("tu-sach")];
    const goc = await ve();
    expect(lienKetMo(goc)).toEqual(["/goc-gia-dinh/qua/disc", "/goc-gia-dinh/qua/suc-khoe", "/goc-gia-dinh/qua/tu-sach"]);
    const anh = Array.from(goc.querySelectorAll(".ggd-ds-bia img")).map((i) => i.getAttribute("src"));
    expect(anh).toContain("/ggd-xem-truoc/suc-khoe-lich-30-ngay.webp");
    expect(anh.every((s) => s!.startsWith("/ggd-xem-truoc/"))).toBe(true);
    expect(goc.querySelector(".ggd-trang-in")).toBeNull();
  });

  it.each([
    ["máy không có thẻ (hoặc thẻ đã hết hạn)", () => {}],
    ["tính năng của bộ trong thẻ đang tắt", () => (vi.stubEnv("SUC_KHOE_ENABLED", "false"), void (h.the = [conHan("suc-khoe")]))],
    ["quản trị gỡ HẾT món của bộ trong thẻ", () => (cauHinh({ "suc-khoe": { monTat: boQuaDangBat("suc-khoe")!.mon.map((m) => m.id) } }), void (h.the = [conHan("suc-khoe")]))],
  ])("[GGD-DN-05] %s ⇒ một thẻ trạng thái, một h1, không lối mở nào", async (_ten, chuanBi) => {
    chuanBi();
    const goc = await ve();
    expect(goc.querySelector(".g2-tt h1")!.textContent).toBe("Máy này chưa có quà để mở");
    expect(goc.querySelectorAll("h1")).toHaveLength(1);
    expect(Array.from(goc.querySelectorAll("a")).filter((a) => a.getAttribute("href")!.startsWith("/goc-gia-dinh/qua/"))).toEqual([]);
  });

  it("[GGD-DN-06] tắt LỜI MỜI không giấu quà đã cấp", async () => {
    cauHinh({ "suc-khoe": { tat: true } });
    h.the = [conHan("suc-khoe")];
    expect(lienKetMo(await ve())).toEqual(["/goc-gia-dinh/qua/suc-khoe"]);
  });
});
