// @vitest-environment node
/**
 * Hai route của nháp ảnh RIÊNG TƯ (Owner 05/12 mục 5):
 *  [TNA-01..05] POST /api/pub-anh/tep-nhap — tải lên: phiên chết 401, thiếu quyền 403, không phải ảnh (theo BYTE) 400, quá trần 413,
 *               hợp lệ ⇒ dòng `pub-anh-tep-nhap` + URL nội bộ, KHÔNG gọi R2.
 *  [TNA-06..10] GET /api/pub-anh/tep-nhap/<mã> — vô danh 404, vé xem trước còn hạn 200, admin có site-content:view 200, phiên admin
 *               thiếu quyền 404, tệp đã xoá 404 kể cả có vé; luôn `private, no-store` + nosniff.
 *  [TNA-11]     vé còn hạn nhưng NGƯỜI PHÁT bị khoá / xoá mềm / thu hồi phiên / không còn ⇒ 404 (Owner 05/12 mục 4).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  phien: { user: { id: "u1" } } as { user: { id: string } } | null,
  quyenSua: true,
  quyenXem: true,
  ve: undefined as string | undefined,
  bang: new Map<string, string>(),
  r2: 0,
  nguoi: { isActive: true, tokenVersion: 0, deletedAt: null } as { isActive: boolean; tokenVersion: number; deletedAt: Date | null } | null,
}));
const NG = { uid: "nguoiphat01", tv: 0 };

const sitePageContent = vi.hoisted(() => ({
  create: async ({ data }: { data: { pageKey: string; contentKey: string; contentValue: string } }) => {
    m.bang.set(`${data.pageKey}|${data.contentKey}`, data.contentValue);
  },
  findMany: async () => [],
  deleteMany: async () => ({ count: 0 }),
  findUnique: async ({ where }: { where: { pageKey_contentKey: { pageKey: string; contentKey: string } } }) => {
    const v = m.bang.get(`${where.pageKey_contentKey.pageKey}|${where.pageKey_contentKey.contentKey}`);
    return v === undefined ? null : { contentValue: v };
  },
}));

// Phiên admin giả lập; kiểm NGƯỜI PHÁT VÉ dùng hàm THẬT `checkSessionLiveness` (đọc `db.user` giả bên dưới).
vi.mock("@/lib/auth/live-session", async (goc) => ({
  ...(await goc<typeof import("@/lib/auth/live-session")>()),
  requireLiveSession: async () => m.phien,
}));
vi.mock("@/lib/auth/check-permission", () => ({
  assertPermission: async () => {
    if (!m.quyenSua) throw new Error("thiếu quyền");
  },
  checkAnyPermission: async () => m.quyenXem,
}));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ id: "u1" }) }));
vi.mock("@/lib/db-scope", () => ({ scopedDb: () => ({ sitePageContent }) }));
vi.mock("@/lib/db", () => ({ db: { sitePageContent, user: { findUnique: async () => m.nguoi } } }));
vi.mock("@/lib/storage/r2-client", () => ({
  getR2Client: () => ({ send: async () => void m.r2++ }),
  getR2Bucket: () => "b",
  getPublicUrl: (x: string) => x,
}));
// Kiểm người phát vé dùng `checkSessionLiveness` THẬT (chỉ đọc db.user giả); `@/lib/auth` (next-auth) không nạp được trong vitest.
vi.mock("@/lib/auth", () => ({ auth: async () => null }));
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => "k".repeat(40) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (m.ve ? { value: m.ve } : undefined) }) }));

import { POST } from "./route";
import { GET } from "./[ma]/route";
import { taoVe } from "@/lib/pub-anh/nhap-thuan";

const WEBP = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 abcdef");
function tai(byte: Uint8Array<ArrayBuffer>, ten = "anh-public-x.webp") {
  const f = new FormData();
  f.append("file", new File([byte], ten, { type: "image/webp" }));
  return new NextRequest("https://test.satarobo.vn/api/pub-anh/tep-nhap", { method: "POST", body: f });
}
const xem = (ma: string) => GET(new NextRequest(`https://test.satarobo.vn/api/pub-anh/tep-nhap/${ma}`), { params: Promise.resolve({ ma }) });

beforeEach(() => {
  m.phien = { user: { id: "u1" } };
  m.nguoi = { isActive: true, tokenVersion: 0, deletedAt: null };
  m.quyenSua = true;
  m.quyenXem = true;
  m.ve = undefined;
  m.bang = new Map();
  m.r2 = 0;
});

describe("[TNA] POST tải ảnh nháp", () => {
  it("[TNA-01] phiên chết / chưa đăng nhập ⇒ 401, không ghi", async () => {
    m.phien = null;
    expect((await POST(tai(WEBP))).status).toBe(401);
    expect(m.bang.size).toBe(0);
  });
  it("[TNA-02] thiếu site-content:edit ⇒ 403", async () => {
    m.quyenSua = false;
    expect((await POST(tai(WEBP))).status).toBe(403);
    expect(m.bang.size).toBe(0);
  });
  it("[TNA-03] không phải ảnh theo BYTE (tên .webp vẫn bị chặn) ⇒ 400", async () => {
    expect((await POST(tai(new TextEncoder().encode("<svg onload=alert(1)>")))).status).toBe(400);
    expect(m.bang.size).toBe(0);
  });
  it("[TNA-04] quá trần ⇒ 413", async () => {
    const lon = new Uint8Array(4 * 1024 * 1024 + 1);
    lon.set(WEBP);
    expect((await POST(tai(lon))).status).toBe(413);
  });
  it("[TNA-05] hợp lệ ⇒ URL nội bộ, dòng pub-anh-tep-nhap, KHÔNG gọi R2", async () => {
    const r = await POST(tai(WEBP));
    expect(r.status).toBe(200);
    const { url } = (await r.json()) as { url: string };
    expect(url).toMatch(/^\/api\/pub-anh\/tep-nhap\/[0-9a-f]{32}$/);
    expect([...m.bang.keys()]).toEqual([`pub-anh-tep-nhap|${url.split("/").pop()}`]);
    expect(m.r2).toBe(0);
    expect(r.headers.get("cache-control")).toContain("no-store");
  });
});

describe("[TNA] GET phát ảnh nháp", () => {
  async function coTep() {
    const { url } = (await (await POST(tai(WEBP))).json()) as { url: string };
    return url.split("/").pop()!;
  }
  it("[TNA-06] vô danh (không phiên, không vé) ⇒ 404", async () => {
    const ma = await coTep();
    m.phien = null;
    const r = await xem(ma);
    expect(r.status).toBe(404);
    expect(r.headers.get("cache-control")).toContain("no-store");
  });
  it("[TNA-07] vé xem trước còn hạn ⇒ 200, đúng byte, private no-store + nosniff", async () => {
    const ma = await coTep();
    m.phien = null;
    m.ve = taoVe("k".repeat(40), Date.now(), NG);
    const r = await xem(ma);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("image/webp");
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(WEBP);
  });
  it("[TNA-08] vé hết hạn ⇒ 404", async () => {
    const ma = await coTep();
    m.phien = null;
    m.ve = taoVe("k".repeat(40), Date.now() - 31 * 60 * 1000, NG);
    expect((await xem(ma)).status).toBe(404);
  });
  it("[TNA-09] admin có quyền xem ⇒ 200; phiên thiếu quyền ⇒ 404", async () => {
    const ma = await coTep();
    expect((await xem(ma)).status).toBe(200);
    m.quyenXem = false;
    expect((await xem(ma)).status).toBe(404);
  });
  it("[TNA-10] tệp đã xoá (bỏ nháp) ⇒ 404 kể cả có vé; mã sai dạng ⇒ 404", async () => {
    const ma = await coTep();
    m.bang.clear();
    m.ve = taoVe("k".repeat(40), Date.now(), NG);
    expect((await xem(ma)).status).toBe(404);
    expect((await xem("../../etc")).status).toBe(404);
  });
  it("[TNA-11] vé còn hạn của người phát đã bị khoá / xoá mềm / thu hồi phiên / không còn ⇒ 404", async () => {
    const ma = await coTep();
    m.phien = null;
    m.ve = taoVe("k".repeat(40), Date.now(), NG);
    expect((await xem(ma)).status).toBe(200); // đối chứng: người phát còn sống
    for (const nguoi of [
      { isActive: false, tokenVersion: 0, deletedAt: null },
      { isActive: false, tokenVersion: 1, deletedAt: null },
      { isActive: true, tokenVersion: 0, deletedAt: new Date() },
      { isActive: true, tokenVersion: 1, deletedAt: null },
      null,
    ]) {
      m.nguoi = nguoi;
      expect((await xem(ma)).status, JSON.stringify(nguoi)).toBe(404);
    }
  });
});
