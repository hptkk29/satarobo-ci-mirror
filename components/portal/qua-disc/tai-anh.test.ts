// @vitest-environment jsdom
/** [HF6-W1-TAI-ANH] taiTepTuRoute: chỉ lưu khi máy chủ trả ĐÚNG ảnh; chuyển hướng/HTML/lỗi ⇒ ném, không lưu gì. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { taiTepTuRoute } from "./tai-anh";

const nhan = vi.fn();
const click = vi.fn();
const fetchGia = vi.fn();

const phanHoi = (o: { ok?: boolean; redirected?: boolean; type?: string; ct?: string | null }) => ({
  ok: o.ok ?? true,
  redirected: o.redirected ?? false,
  headers: { get: (k: string) => (k.toLowerCase() === "content-type" ? (o.ct === undefined ? "image/webp" : o.ct) : null) },
  blob: async () => new Blob(["x"], { type: "image/webp" }),
});

beforeEach(() => {
  nhan.mockReset();
  click.mockReset();
  fetchGia.mockReset();
  vi.stubGlobal("fetch", fetchGia);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined }));
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    click(this.download);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("[HF6-W1-TAI-ANH-01] taiTepTuRoute", () => {
  it("ảnh hợp lệ ⇒ lưu với đúng tên tệp; không đi theo chuyển hướng", async () => {
    fetchGia.mockResolvedValue(phanHoi({}));
    await taiTepTuRoute("/api/portal/qua-tang/tai/disc/hinh-nen/an-mung.webp", "satarobo-an-mung.webp", "hinh-nen");
    expect(click).toHaveBeenCalledWith("satarobo-an-mung.webp");
    expect(fetchGia).toHaveBeenCalledWith("/api/portal/qua-tang/tai/disc/hinh-nen/an-mung.webp", expect.objectContaining({ redirect: "manual", credentials: "same-origin" }));
  });
  it.each([
    ["máy chủ từ chối (404)", { ok: false }],
    ["bị chuyển hướng (vd về trang đăng nhập)", { redirected: true }],
    ["chuyển hướng thủ công trả về opaque (ok=false)", { ok: false, type: "opaqueredirect", ct: null }],
    ["200 nhưng là HTML (trang đăng nhập)", { ct: "text/html; charset=utf-8" }],
    ["200 không có content-type", { ct: null }],
  ])("%s ⇒ ném, không lưu tệp", async (_ten, o) => {
    fetchGia.mockResolvedValue(phanHoi(o));
    await expect(taiTepTuRoute("/x", "a.webp", "hinh-nen")).rejects.toThrow();
    expect(click).not.toHaveBeenCalled();
  });
});
