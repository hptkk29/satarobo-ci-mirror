// @vitest-environment node
/**
 * [ONL-ABR-*] POST /api/elearning/online/anh-bia — vỏ route tải ảnh bìa khoá Online (Owner 22/12/2026).
 * Gác theo thứ tự: cờ chung → cờ Online → phiên sống → `onl:course:manage` (Marketing chỉ có `view` ⇒ 403) → tần suất → tham số → lõi.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  chanApiKhiTat: vi.fn((): Response | null => null),
  chanApiOnlineKhiTat: vi.fn((): Response | null => null),
  requireLiveSession: vi.fn(),
  resolveActor: vi.fn(),
  can: vi.fn(),
  rateLimit: vi.fn(),
  xinTaiAnhBia: vi.fn(),
}));

vi.mock("@/lib/elearning/api-gate", () => ({ chanApiKhiTat: h.chanApiKhiTat, chanApiOnlineKhiTat: h.chanApiOnlineKhiTat }));
vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: h.requireLiveSession }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: h.resolveActor }));
vi.mock("@/lib/auth/can", () => ({ can: h.can }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: h.rateLimit }));
vi.mock("@/lib/elearning-online/anh-bia-luu", () => ({ xinTaiAnhBia: h.xinTaiAnhBia }));

import { POST } from "./route";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const goi = (o: { c?: string | null; tep?: Blob | string | null; ten?: string } = {}) => {
  const fd = new FormData();
  if (o.c !== null) fd.set("c", o.c ?? "khoa1");
  if (o.tep !== null) {
    const t = o.tep ?? new Blob([PNG], { type: "image/png" });
    if (typeof t === "string") fd.set("file", t);
    else fd.set("file", t, o.ten ?? "bia.png");
  }
  return POST(new Request("https://admin.example/api/elearning/online/anh-bia", { method: "POST", body: fd }));
};
const ma = async (r: Response) => ((await r.json()) as { error?: { code: string } }).error?.code;

beforeEach(() => {
  vi.clearAllMocks();
  h.chanApiKhiTat.mockReturnValue(null);
  h.chanApiOnlineKhiTat.mockReturnValue(null);
  h.requireLiveSession.mockResolvedValue({ user: { id: "u-dao-tao" } });
  h.resolveActor.mockResolvedValue({ id: "u-dao-tao" });
  h.can.mockImplementation((_a: unknown, q: string) => q === "onl:course:manage");
  h.rateLimit.mockResolvedValue({ success: true });
  h.xinTaiAnhBia.mockResolvedValue({ ok: true, key: "onl/anh-bia/khoa1/x.png", url: "https://cdn.example/onl/anh-bia/khoa1/x.png" });
});

describe("[ONL-ABR] route tải ảnh bìa", () => {
  it("[ONL-ABR-01] đủ quyền ⇒ 200 { key, url }, không cache; lõi nhận đúng courseId + BYTE tệp (không nhận tên/MIME)", async () => {
    const r = await goi();
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(await r.json()).toEqual({ ok: true, data: { key: "onl/anh-bia/khoa1/x.png", url: "https://cdn.example/onl/anh-bia/khoa1/x.png" } });
    expect(h.can).toHaveBeenCalledWith({ id: "u-dao-tao" }, "onl:course:manage");
    const arg = h.xinTaiAnhBia.mock.calls[0]?.[0] as { courseId: string; bytes: Uint8Array };
    expect(Object.keys(arg).sort()).toEqual(["bytes", "courseId"]);
    expect(arg.courseId).toBe("khoa1");
    expect(Array.from(arg.bytes)).toEqual(Array.from(PNG));
  });

  it("[ONL-ABR-02] cờ tắt ⇒ trả đúng phản hồi của cổng cờ, không đọc phiên", async () => {
    h.chanApiOnlineKhiTat.mockReturnValue(new Response(null, { status: 404 }));
    expect((await goi()).status).toBe(404);
    h.chanApiOnlineKhiTat.mockReturnValue(null);
    h.chanApiKhiTat.mockReturnValue(new Response(null, { status: 404 }));
    expect((await goi()).status).toBe(404);
    expect(h.requireLiveSession).not.toHaveBeenCalled();
    expect(h.xinTaiAnhBia).not.toHaveBeenCalled();
  });

  it("[ONL-ABR-03] chưa đăng nhập ⇒ 401; chỉ có `onl:course:view` (Marketing) ⇒ 403; cả hai không chạm lõi", async () => {
    h.requireLiveSession.mockResolvedValueOnce(null);
    const r1 = await goi();
    expect(r1.status).toBe(401);
    h.can.mockImplementation((_a: unknown, q: string) => q === "onl:course:view");
    const r2 = await goi();
    expect(r2.status).toBe(403);
    expect(await ma(r2)).toBe("PERMISSION_DENIED");
    expect(h.xinTaiAnhBia).not.toHaveBeenCalled();
  });

  it("[ONL-ABR-04] vượt tần suất ⇒ 429, không chạm lõi", async () => {
    h.rateLimit.mockResolvedValue({ success: false });
    expect((await goi()).status).toBe(429);
    expect(h.rateLimit).toHaveBeenCalledWith(expect.objectContaining({ key: "onl-anh-bia:u-dao-tao" }));
    expect(h.xinTaiAnhBia).not.toHaveBeenCalled();
  });

  it("[ONL-ABR-05] thiếu courseId / thiếu tệp / `file` là chuỗi ⇒ 400; tệp > 5 MB ⇒ 413 trước khi đọc byte", async () => {
    expect((await goi({ c: null })).status).toBe(400);
    expect((await goi({ tep: null })).status).toBe(400);
    expect((await goi({ tep: "khong-phai-tep" })).status).toBe(400);
    const to = await goi({ tep: new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/png" }) });
    expect(to.status).toBe(413);
    expect(h.xinTaiAnhBia).not.toHaveBeenCalled();
  });

  it("[ONL-ABR-06] mã lỗi của lõi ⇒ đúng mã HTTP", async () => {
    const cap: [string, number, string][] = [
      ["TEP_KHONG_PHAI_ANH", 415, "UNSUPPORTED_FILE"],
      ["TEP_QUA_LON", 413, "FILE_TOO_LARGE"],
      ["KHOA_KHONG_TON_TAI", 404, "NOT_FOUND"],
      ["KHO_LOI", 503, "STORAGE_ERROR"],
    ];
    for (const [loi, status, code] of cap) {
      h.xinTaiAnhBia.mockResolvedValueOnce({ ok: false, ma: loi });
      const r = await goi();
      expect(r.status, loi).toBe(status);
      expect(await ma(r), loi).toBe(code);
    }
  });
});
