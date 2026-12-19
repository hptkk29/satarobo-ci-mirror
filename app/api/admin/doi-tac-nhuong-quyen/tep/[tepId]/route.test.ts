// @vitest-environment node
// [NQTAI] Tải giấy tờ đối tác: CHỈ franchise:docs (người được giao KHÔNG còn ngoại lệ — hotfix 17/12/2026), 404 không lộ tồn tại, kho chưa cấu hình ⇒ 503, AUDIT LỖI ⇒ 503 và KHÔNG ký URL.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  session: { user: { id: "u1", name: "A" } } as { user: { id: string; name: string } } | null,
  quyen: new Set<string>(),
  tep: null as null | { id: string; khoaTep: string; tenTep: string; prospectId: string; prospect: { assignedToId: string | null } },
  kho: true,
  auditLoi: false,
  ky: vi.fn(async (..._a: unknown[]) => "https://r2.example/get?sig=1"),
}));
vi.mock("@/lib/auth", () => ({ auth: async () => m.session }));
vi.mock("@/lib/auth/check-permission", () => ({ checkPermission: async (a: string) => m.quyen.has(a) }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ id: "u1" }) }));
vi.mock("@/lib/db-scope", () => ({ scopedDb: () => ({ franchiseDocument: { findFirst: async () => m.tep } }) }));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: async () => { if (m.auditLoi) throw new Error("db"); } }));
vi.mock("@/lib/doi-tac-nhuong-quyen/kho-tep", () => ({ khoDoiTacDaCauHinh: () => m.kho, kyUrlTaiVeDoiTac: m.ky }));

import { GET } from "./route";

const ID = "ckx1234567890abcdefghij";
const KHOA = `doi-tac-nhuong-quyen/${ID}/0123456789abcdef0123456789abcdef.pdf`;
const goi = () => GET(new Request("https://admin.example/api/x"), { params: Promise.resolve({ tepId: "t1" }) });

beforeEach(() => {
  m.session = { user: { id: "u1", name: "A" } };
  m.quyen = new Set(["franchise:view", "franchise:docs"]);
  m.tep = { id: "t1", khoaTep: KHOA, tenTep: "hd.pdf", prospectId: ID, prospect: { assignedToId: null } };
  m.kho = true;
  m.auditLoi = false;
  m.ky.mockClear();
});

describe("[NQTAI] tải giấy tờ đối tác", () => {
  it("[NQTAI-01] đủ quyền ⇒ 302 tới URL ký 120 giây, no-store", async () => {
    const r = await goi();
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("https://r2.example/get?sig=1");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(m.ky).toHaveBeenCalledWith(KHOA, "hd.pdf", 120);
  });
  it("[NQTAI-02] chưa đăng nhập 401; thiếu franchise:view 403", async () => {
    m.session = null;
    expect((await goi()).status).toBe(401);
    m.session = { user: { id: "u1", name: "A" } };
    m.quyen = new Set();
    expect((await goi()).status).toBe(403);
    expect(m.ky).not.toHaveBeenCalled();
  });
  it("[NQTAI-03] có view (+ edit) nhưng KHÔNG docs ⇒ 404 — KỂ CẢ khi là người được giao (tự giao không mở giấy tờ); thêm docs ⇒ 302", async () => {
    // Chuỗi vượt quyền đã vá: `franchise:edit` ⇒ `giaoNguoiAction` giao hồ sơ cho CHÍNH MÌNH ⇒ trước đây route cho qua theo assignedToId.
    m.quyen = new Set(["franchise:view", "franchise:edit"]);
    m.tep!.prospect.assignedToId = "u2";
    expect((await goi()).status).toBe(404);
    m.tep!.prospect.assignedToId = "u1";
    expect((await goi()).status).toBe(404);
    expect(m.ky).not.toHaveBeenCalled();
    m.quyen.add("franchise:docs");
    expect((await goi()).status).toBe(302);
  });
  it("[NQTAI-04] kho chưa cấu hình ⇒ 503, không ký", async () => {
    m.kho = false;
    expect((await goi()).status).toBe(503);
    expect(m.ky).not.toHaveBeenCalled();
  });
  it("[NQTAI-05] AUDIT LỖI ⇒ 503 và KHÔNG ký URL", async () => {
    m.auditLoi = true;
    expect((await goi()).status).toBe(503);
    expect(m.ky).not.toHaveBeenCalled();
  });
  it("[NQTAI-06] khoá trong DB sai hình dạng ⇒ 404, không ký", async () => {
    m.tep!.khoaTep = "pub/anh-cong-khai.png";
    expect((await goi()).status).toBe(404);
    expect(m.ky).not.toHaveBeenCalled();
  });
});
