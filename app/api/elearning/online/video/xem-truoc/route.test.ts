// @vitest-environment node
/**
 * [ONL-XTR-*] GET /api/elearning/online/video/xem-truoc — vỏ route xem trước video cho nhân viên (Owner 22/12/2026).
 * Gác theo thứ tự: cờ chung → cờ Online → phiên sống → `onl:course:manage` (Marketing chỉ có `view` ⇒ 403) → tham số → tần suất → lõi ký link.
 * Chỉ `c` + `l` đi vào lõi — khoá media đưa qua query bị bỏ qua.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  chanApiKhiTat: vi.fn((): Response | null => null),
  chanApiOnlineKhiTat: vi.fn((): Response | null => null),
  requireLiveSession: vi.fn(),
  resolveActor: vi.fn(),
  can: vi.fn(),
  rateLimit: vi.fn(),
  kyLinkVideoXemTruoc: vi.fn(),
}));

vi.mock("@/lib/elearning/api-gate", () => ({ chanApiKhiTat: h.chanApiKhiTat, chanApiOnlineKhiTat: h.chanApiOnlineKhiTat }));
vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: h.requireLiveSession }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: h.resolveActor }));
vi.mock("@/lib/auth/can", () => ({ can: h.can }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: h.rateLimit }));
vi.mock("@/lib/elearning-online/xem-truoc-video", () => ({ xinLinkVideoXemTruoc: h.kyLinkVideoXemTruoc }));

import { GET } from "./route";

const goi = (q = "c=khoa1&l=bai1") => GET(new Request(`https://admin.example/api/elearning/online/video/xem-truoc?${q}`));

beforeEach(() => {
  vi.clearAllMocks();
  h.chanApiKhiTat.mockReturnValue(null);
  h.chanApiOnlineKhiTat.mockReturnValue(null);
  h.requireLiveSession.mockResolvedValue({ user: { id: "u-dao-tao" } });
  h.resolveActor.mockResolvedValue({ id: "u-dao-tao" });
  h.can.mockImplementation((_a: unknown, q: string) => q === "onl:course:manage");
  h.rateLimit.mockResolvedValue({ success: true });
  h.kyLinkVideoXemTruoc.mockResolvedValue({ ok: true, url: "https://r2.example/ky?sig=1" });
});

describe("[ONL-XTR] route xem trước video", () => {
  it("[ONL-XTR-01] đủ quyền ⇒ 302 sang URL ký, không cache; lõi nhận ĐÚNG c + l, khoá media trên query bị bỏ qua", async () => {
    const r = await goi("c=khoa1&l=bai1&mediaRef=online/video/khac/x/y.mp4&k=elearning/master/a.mp4");
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("https://r2.example/ky?sig=1");
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(h.kyLinkVideoXemTruoc).toHaveBeenCalledWith({ courseId: "khoa1", lessonId: "bai1" });
    expect(h.can).toHaveBeenCalledWith({ id: "u-dao-tao" }, "onl:course:manage");
  });

  it("[ONL-XTR-02] cờ tắt ⇒ trả đúng phản hồi của cổng cờ, không đọc phiên", async () => {
    h.chanApiOnlineKhiTat.mockReturnValue(new Response(null, { status: 404 }));
    expect((await goi()).status).toBe(404);
    expect(h.requireLiveSession).not.toHaveBeenCalled();
    h.chanApiOnlineKhiTat.mockReturnValue(null);
    h.chanApiKhiTat.mockReturnValue(new Response(null, { status: 404 }));
    expect((await goi()).status).toBe(404);
    expect(h.kyLinkVideoXemTruoc).not.toHaveBeenCalled();
  });

  it("[ONL-XTR-03] chưa đăng nhập ⇒ 401; chỉ có onl:course:view (Marketing) ⇒ 403 — lõi không được gọi", async () => {
    h.requireLiveSession.mockResolvedValue(null);
    expect((await goi()).status).toBe(401);
    h.requireLiveSession.mockResolvedValue({ user: { id: "u-mkt" } });
    h.can.mockImplementation((_a: unknown, q: string) => q === "onl:course:view");
    expect((await goi()).status).toBe(403);
    expect(h.kyLinkVideoXemTruoc).not.toHaveBeenCalled();
  });

  it("[ONL-XTR-04] thiếu tham số ⇒ 400; quá tần suất ⇒ 429 — lõi không được gọi", async () => {
    expect((await goi("c=khoa1")).status).toBe(400);
    expect((await goi("l=bai1")).status).toBe(400);
    h.rateLimit.mockResolvedValue({ success: false });
    expect((await goi()).status).toBe(429);
    expect(h.kyLinkVideoXemTruoc).not.toHaveBeenCalled();
  });

  it("[ONL-XTR-05] lõi từ chối ⇒ 404 cùng một kiểu (không lộ lý do); thiếu kho ⇒ 503", async () => {
    for (const ma of ["BAI_KHONG_TON_TAI", "BAI_KHONG_PHAI_VIDEO", "CHUA_CO_VIDEO", "MEDIA_NGOAI_VUNG"]) {
      h.kyLinkVideoXemTruoc.mockResolvedValue({ ok: false, ma });
      const r = await goi();
      expect(r.status, ma).toBe(404);
      expect(await r.json()).toMatchObject({ ok: false, error: { code: "NOT_FOUND", message: "Không xem được video này" } });
    }
    h.kyLinkVideoXemTruoc.mockResolvedValue({ ok: false, ma: "KHO_CHUA_CAU_HINH" });
    expect((await goi()).status).toBe(503);
  });
});
