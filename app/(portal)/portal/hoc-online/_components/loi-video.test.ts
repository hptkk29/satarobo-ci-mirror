// @vitest-environment node
/** [LOI-VIDEO] P1 UAT 16/12/2026 — lỗi kho/hệ thống không được bảo ba mẹ «kiểm tra mạng»; không thử lại khi route đã nói rõ là không được. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { CAU_LOI_VIDEO, hoiRouteVideo, quyetDinhLoiVideo } from "./loi-video";

const qd = (route: Parameters<typeof quyetDinhLoiVideo>[0]["route"], extra: Partial<{ online: boolean; soLanDaThu: number }> = {}) =>
  quyetDinhLoiVideo({ route, online: extra.online ?? true, soLanDaThu: extra.soLanDaThu ?? 0, toiDa: 5 });

describe("[LOI-VIDEO] quyetDinhLoiVideo", () => {
  it("[LOI-VIDEO-01] route 503 (kho chưa cấu hình) ⇒ DỪNG, câu lỗi hệ thống, KHÔNG nhắc kiểm tra mạng", () => {
    const r = qd({ loai: "ma", status: 503 });
    expect(r).toEqual({ thuLai: false, thongBao: CAU_LOI_VIDEO.KHO });
    expect(CAU_LOI_VIDEO.KHO).not.toMatch(/kiểm tra mạng/);
  });
  it("[LOI-VIDEO-02] route 404/403/401/400 ⇒ DỪNG, bảo tải lại trang (hết quyền / bài đổi)", () => {
    for (const s of [400, 401, 403, 404]) expect(qd({ loai: "ma", status: s })).toEqual({ thuLai: false, thongBao: CAU_LOI_VIDEO.KHONG_CON_QUYEN });
  });
  it("[LOI-VIDEO-03] route 500/502 ⇒ DỪNG, lỗi hệ thống", () => {
    for (const s of [500, 502]) expect(qd({ loai: "ma", status: s })).toEqual({ thuLai: false, thongBao: CAU_LOI_VIDEO.KHO });
  });
  it("[LOI-VIDEO-04] route vẫn chuyển hướng (URL ký hết hạn) ⇒ THỬ LẠI tới trần; quá trần ⇒ dừng, KHÔNG đổ cho mạng", () => {
    expect(qd({ loai: "chuyen-huong" }, { soLanDaThu: 0 })).toEqual({ thuLai: true });
    expect(qd({ loai: "chuyen-huong" }, { soLanDaThu: 4 })).toEqual({ thuLai: true });
    const het = qd({ loai: "chuyen-huong" }, { soLanDaThu: 5 });
    expect(het).toEqual({ thuLai: false, thongBao: CAU_LOI_VIDEO.HET_LUOT });
    expect(CAU_LOI_VIDEO.HET_LUOT).not.toMatch(/kiểm tra mạng/);
  });
  it("[LOI-VIDEO-05] CHỈ khi gọi route hỏng hoặc trình duyệt ngoại tuyến mới là lỗi mạng", () => {
    expect(qd({ loai: "mang-loi" })).toEqual({ thuLai: false, thongBao: CAU_LOI_VIDEO.MANG });
    expect(qd({ loai: "chuyen-huong" }, { online: false })).toEqual({ thuLai: false, thongBao: CAU_LOI_VIDEO.MANG });
    expect(CAU_LOI_VIDEO.MANG).toMatch(/mạng/);
  });
});

describe("[LOI-VIDEO] hoiRouteVideo", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("[LOI-VIDEO-06] opaqueredirect ⇒ chuyển hướng; 503 ⇒ mã; fetch ném ⇒ mạng lỗi; gọi KHÔNG theo chuyển hướng", async () => {
    const f = vi.fn(async (_u: string, _i: RequestInit) => ({ type: "opaqueredirect", status: 0 }) as Response);
    vi.stubGlobal("fetch", f);
    expect(await hoiRouteVideo("/api/x")).toEqual({ loai: "chuyen-huong" });
    expect(f.mock.calls[0]![1]).toMatchObject({ redirect: "manual", cache: "no-store" });
    vi.stubGlobal("fetch", async () => ({ type: "basic", status: 503 }) as Response);
    expect(await hoiRouteVideo("/api/x")).toEqual({ loai: "ma", status: 503 });
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await hoiRouteVideo("/api/x")).toEqual({ loai: "mang-loi" });
  });
});
