import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const assertAnyPermission = vi.fn();
const assertPermission = vi.fn();
const luuAnhTin = vi.fn();
const findUnique = vi.fn();
const storeGet = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: () => auth() }));
vi.mock("@/lib/auth/check-permission", () => ({
  assertAnyPermission: (a: string[]) => assertAnyPermission(a),
  assertPermission: (a: string) => assertPermission(a),
}));
vi.mock("@/lib/media/anh-tin", () => ({ luuAnhTin: (...a: unknown[]) => luuAnhTin(...a), THONG_BAO_DANG_XU_LY: "đang xử lý (thử)" }));
vi.mock("@/lib/media/local-disk-store", () => ({ khoMacDinh: () => ({ get: (k: string) => storeGet(k) }) }));
vi.mock("@/lib/db", () => ({ db: { newsMedia: { findUnique: (...a: unknown[]) => findUnique(...a) } } }));

import { MediaError } from "@/lib/media/store";
import { POST } from "./route";
import { GET } from "./[...key]/route";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
function upload(file: File | null, headers: Record<string, string> = {}) {
  const fd = new FormData();
  if (file) fd.append("file", file);
  return new Request("http://localhost/api/admin/news/media", { method: "POST", body: fd, headers });
}
const ketQua = { key: "news/ab/" + "c".repeat(32) + ".webp", src: "media:x", width: 10, height: 10, bytes: 5, trung: false, kho: { usedBytes: 5, limitBytes: 100, warn: false } };

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NEWS_MEDIA_LOCAL = "true";
  process.env.NEWS_MEDIA_DIR = "/tmp/khong-dung";
  auth.mockResolvedValue({ user: { id: "u1" } });
  assertAnyPermission.mockResolvedValue(undefined);
  assertPermission.mockResolvedValue(undefined);
  luuAnhTin.mockResolvedValue(ketQua);
});

describe("POST /api/admin/news/media — cổng AUTH-02 ngay đầu hàm", () => {
  it("chưa đăng nhập ⇒ 401; thiếu quyền ⇒ 403; không chạm luuAnhTin", async () => {
    auth.mockResolvedValue(null);
    expect((await POST(upload(new File([png], "a.png")))).status).toBe(401);
    auth.mockResolvedValue({ user: { id: "u1" } });
    assertAnyPermission.mockRejectedValue(new Error("no"));
    expect((await POST(upload(new File([png], "a.png")))).status).toBe(403);
    expect(luuAnhTin).not.toHaveBeenCalled();
  });
  it("đòi news:create HOẶC news:edit; cờ TẮT ⇒ 404 (đường R2 cũ không bị đụng)", async () => {
    await POST(upload(new File([png], "a.png")));
    expect(assertAnyPermission).toHaveBeenCalledWith(["news:create", "news:edit"]);
    process.env.NEWS_MEDIA_LOCAL = "false";
    expect((await POST(upload(new File([png], "a.png")))).status).toBe(404);
  });
  it("thiếu tệp ⇒ 400; Content-Length khổng lồ ⇒ 413 trước khi đọc", async () => {
    expect((await POST(upload(null))).status).toBe(400);
    // Dùng đối tượng giống Request (xem nhóm "trần thân" bên dưới) — huỷ trực tiếp `body` của Request thật làm undici đua nội bộ, không thuộc mã của ta.
    const khaiLon = { method: "POST", url: "http://localhost/x", headers: new Headers({ "content-type": "multipart/form-data; boundary=xyz", "content-length": String(50 * 1024 * 1024) }), body: new ReadableStream<Uint8Array>({ start: (c) => c.close() }) } as unknown as Request;
    expect((await POST(khaiLon)).status).toBe(413);
    expect(luuAnhTin).not.toHaveBeenCalled();
  });
  it("tên tệp / Content-Type người gửi KHÔNG đi tới kho: chỉ byte + id người tải; phản hồi không lặp lại tên tệp", async () => {
    const r = await POST(upload(new File([png], "../../etc/passwd.php", { type: "text/html" })));
    expect(r.status).toBe(200);
    const [bytes, opts] = luuAnhTin.mock.calls[0]!;
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(opts).toEqual({ uploadedBy: "u1" });
    expect(JSON.stringify(await r.json())).not.toContain("passwd");
  });
  it("[CẤY-ĐỎ pending] chuyển tệp vào kho lỗi sau commit (dangXuLy) ⇒ 202 + pending/message, KHÔNG 200 im lặng; bình thường ⇒ 200 không có pending", async () => {
    luuAnhTin.mockResolvedValueOnce({ ...ketQua, dangXuLy: true });
    const cho = await POST(upload(new File([png], "a.png")));
    expect(cho.status).toBe(202);
    expect(await cho.json()).toMatchObject({ ok: true, key: ketQua.key, src: "media:x", pending: true, message: "đang xử lý (thử)" });
    const xong = await POST(upload(new File([png], "a.png")));
    expect(xong.status).toBe(200);
    expect(await xong.json()).not.toHaveProperty("pending");
  });
  it("lỗi kho ánh xạ đúng mã: ảnh giả 422, kho đầy 507", async () => {
    luuAnhTin.mockRejectedValueOnce(new MediaError("INVALID_FILE", "x"));
    expect((await POST(upload(new File([png], "a.png")))).status).toBe(422);
    luuAnhTin.mockRejectedValueOnce(new MediaError("QUOTA", "đầy"));
    expect((await POST(upload(new File([png], "a.png")))).status).toBe(507);
  });
});

describe("GET /api/admin/news/media/<khoá> — xem ảnh trong Admin", () => {
  const goi = (doan: string[]) => GET(new Request("http://localhost/x"), { params: Promise.resolve({ key: doan }) });
  it("chưa đăng nhập ⇒ 401; thiếu news:view ⇒ 403; không chạm DB/kho", async () => {
    auth.mockResolvedValue(null);
    expect((await goi(["news", "ab", "x.webp"])).status).toBe(401);
    auth.mockResolvedValue({ user: { id: "u1" } });
    assertPermission.mockRejectedValue(new Error("no"));
    expect((await goi(["news", "ab", "x.webp"])).status).toBe(403);
    expect(findUnique).not.toHaveBeenCalled();
    expect(storeGet).not.toHaveBeenCalled();
  });
  it("khoá lạ / traversal ⇒ 404 TRƯỚC khi tra DB; khoá thật ⇒ 200 cache riêng tư", async () => {
    expect((await goi(["news", "..", "..", "x"])).status).toBe(404);
    expect((await goi(["etc", "passwd"])).status).toBe(404);
    expect(findUnique).not.toHaveBeenCalled();
    findUnique.mockResolvedValue({ sha256: "f".repeat(64), mime: "image/webp", bytes: 3 });
    storeGet.mockResolvedValue(new Uint8Array([1, 2, 3]));
    const r = await goi(["news", "ab", "c".repeat(32) + ".webp"]);
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toMatch(/^private/);
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("[CẤY-ĐỎ cờ trước auth] cờ NEWS_MEDIA_LOCAL TẮT ⇒ 404 NGAY, trước cả đăng nhập (nhất quán với route agent)", () => {
  it("POST: không gọi auth()/quyền/luuAnhTin", async () => {
    process.env.NEWS_MEDIA_LOCAL = "false";
    auth.mockResolvedValue(null); // kể cả chưa đăng nhập vẫn 404, KHÔNG 401
    const r = await POST(upload(new File([png], "a.png")));
    expect(r.status).toBe(404);
    expect(auth).not.toHaveBeenCalled();
    expect(assertAnyPermission).not.toHaveBeenCalled();
    expect(luuAnhTin).not.toHaveBeenCalled();
  });
  it("GET: 404 trước auth()", async () => {
    process.env.NEWS_MEDIA_LOCAL = "false";
    auth.mockResolvedValue(null);
    const r = await GET(new Request("http://localhost/x"), { params: Promise.resolve({ key: ["news", "ab", "x.webp"] }) });
    expect(r.status).toBe(404);
    expect(auth).not.toHaveBeenCalled();
    expect(findUnique).not.toHaveBeenCalled();
  });
});

describe("[CẤY-ĐỎ trần thân] multipart đọc theo STREAM có trần tổng byte", () => {
  const stream = (chunk: number) => {
    const t = { daDay: 0, daHuy: false };
    const body = new ReadableStream<Uint8Array>({
      async pull(c) {
        await new Promise((r) => setTimeout(r, 1)); // như mạng thật: từng đoạn đến lần lượt, không phát đồng bộ vô hạn
        if (t.daHuy) return;
        t.daDay += chunk;
        try {
          c.enqueue(new Uint8Array(chunk).fill(65));
        } catch {
          /* stream đã đóng do bị huỷ */
        }
      },
      cancel() {
        t.daHuy = true;
      },
    });
    return { t, body };
  };
  // Route chỉ dùng `req.headers` + `req.body` (đọc theo reader). Dùng đối tượng giống Request với `body` là ReadableStream THẬT của test — tránh bộ bọc luồng của undici
  // (có điều kiện đua nội bộ khi huỷ giữa lúc đang đọc trước, gây Unhandled Rejection không thuộc mã của ta).
  const yeuCau = (body: ReadableStream<Uint8Array>, headers: Record<string, string>) =>
    ({ method: "POST", url: "http://localhost/api/admin/news/media", headers: new Headers(headers), body }) as unknown as Request;
  const goi = (body: ReadableStream<Uint8Array>) => POST(yeuCau(body, { "content-type": "multipart/form-data; boundary=xyz" }));

  it("thân vô hạn KHÔNG Content-Length ⇒ 413, stream bị HUỶ, không đọc tới hết, luuAnhTin không được gọi", async () => {
    const { t, body } = stream(256 * 1024);
    const r = await goi(body);
    expect(r.status).toBe(413);
    expect(t.daHuy).toBe(true);
    expect(t.daDay).toBeLessThanOrEqual(10 * 1024 * 1024 + 64 * 1024 + 2 * 256 * 1024);
    expect(luuAnhTin).not.toHaveBeenCalled();
  });
  it("Content-Length nói dối (nhỏ) nhưng thân thật lớn ⇒ vẫn 413 theo byte THỰC NHẬN", async () => {
    const { t, body } = stream(128 * 1024);
    const r = await POST(yeuCau(body, { "content-type": "multipart/form-data; boundary=xyz", "content-length": "100" }));
    expect([r.status, t.daHuy]).toEqual([413, true]);
  });
  it("không phải multipart ⇒ 422 (không buffer thân); busy từ sharp ⇒ 503", async () => {
    const r = await POST(new Request("http://localhost/api/admin/news/media", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }));
    expect(r.status).toBe(422);
    luuAnhTin.mockRejectedValueOnce(new MediaError("BUSY", "bận"));
    expect((await POST(upload(new File([png], "a.png")))).status).toBe(503);
  });
});
