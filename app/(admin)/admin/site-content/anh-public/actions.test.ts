// @vitest-environment node
// Ảnh public: NHÁP → XEM TRƯỚC → XUẤT BẢN → KHÔI PHỤC (Owner 04/12/2026). DB giả lập bằng một Map theo (pageKey, contentKey).
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  session: { user: { id: "u1", name: "Marketing A", email: "a@x.vn", tokenVersion: 0 } } as { user: { id: string; name: string; email: string; tokenVersion: number } } | null,
  coQuyen: true,
  bang: new Map<string, string>(),
  audit: vi.fn(),
  revalidatePath: vi.fn(),
  host: "test.satarobo.vn",
  ghi: 0,
}));

const k = (p: string, c: string) => `${p}|${c}`;
const sitePageContent = {
  findUnique: async ({ where }: { where: { pageKey_contentKey: { pageKey: string; contentKey: string } } }) => {
    const v = m.bang.get(k(where.pageKey_contentKey.pageKey, where.pageKey_contentKey.contentKey));
    return v === undefined ? null : { contentValue: v };
  },
  upsert: async ({ where, update }: { where: { pageKey_contentKey: { pageKey: string; contentKey: string } }; update: { contentValue: string } }) => {
    m.ghi++;
    m.bang.set(k(where.pageKey_contentKey.pageKey, where.pageKey_contentKey.contentKey), update.contentValue);
  },
  deleteMany: async ({ where }: { where: { pageKey: string; contentKey: string } }) => {
    m.ghi++;
    return { count: m.bang.delete(k(where.pageKey, where.contentKey)) ? 1 : 0 };
  },
};

vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: async () => m.session }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ id: "u1" }) }));
vi.mock("@/lib/auth/check-permission", () => ({
  assertPermission: async (a: string) => {
    if (!m.coQuyen) throw new Error(`thiếu quyền ${a}`);
    expect(a).toBe("site-content:edit");
  },
}));
vi.mock("@/lib/db-scope", () => ({
  scopedDb: () => ({
    sitePageContent,
    // Giao dịch giả: chụp bảng, lỗi ⇒ trả nguyên (đúng ngữ nghĩa rollback).
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const chup = new Map(m.bang);
      try {
        return await fn({ sitePageContent });
      } catch (e) {
        m.bang = chup;
        throw e;
      }
    },
  }),
}));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: m.audit }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: m.host }) }));
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => "k".repeat(40) }));

import { boNhapAnhPublicAction, khoiPhucAnhPublicAction, luuNhapAnhPublicAction, nhapVeMacDinhAction, taoLinkXemTruocAction, xuatBanAnhPublicAction } from "./actions";
import { docVe } from "@/lib/pub-anh/nhap-thuan";

const ID = "659c303937fe76b0d2be11b04c59889e"; // 576×768
const URL_A = "https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-659c3039-aaaa.webp";
const URL_B = "https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-659c3039-bbbb.webp";
const hop = (o: Record<string, unknown> = {}) => ({ id: ID, url: URL_A, w: 1200, h: 1600, ...o });
const chay = () => m.bang.get(k("pub-anh", ID));
const nhap = () => m.bang.get(k("pub-anh-nhap", ID));
const ls = () => JSON.parse(m.bang.get(k("pub-anh-ls", ID)) ?? "[]") as { url?: string; macDinh?: boolean; luc: string }[];

beforeEach(() => {
  m.session = { user: { id: "u1", name: "Marketing A", email: "a@x.vn", tokenVersion: 0 } };
  m.coQuyen = true;
  m.bang = new Map();
  m.host = "test.satarobo.vn";
  m.ghi = 0;
  m.audit.mockReset().mockResolvedValue({});
  m.revalidatePath.mockReset();
});

describe("[PAA-N] lưu NHÁP", () => {
  it("[PAA-N01] hợp lệ ⇒ chỉ ghi dòng nháp (pub-anh-nhap), KHÔNG đụng bản chạy, KHÔNG làm mới trang public", async () => {
    expect(await luuNhapAnhPublicAction(hop())).toEqual({ ok: true });
    expect(JSON.parse(nhap()!)).toEqual({ url: URL_A, w: 1200, h: 1600 });
    expect(chay()).toBeUndefined();
    expect(m.revalidatePath).not.toHaveBeenCalledWith("/", "layout");
    expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "pub-anh.draft-saved", entityId: ID }));
  });

  it("[PAA-N02] ĐỐI CHỨNG ÂM: chưa đăng nhập / thiếu quyền ⇒ từ chối, không ghi", async () => {
    m.session = null;
    expect(await luuNhapAnhPublicAction(hop())).toEqual({ ok: false, error: "Chưa đăng nhập hoặc phiên đã hết hiệu lực — hãy đăng nhập lại" });
    m.session = { user: { id: "u1", name: "x", email: "x@x.vn", tokenVersion: 0 } };
    m.coQuyen = false;
    expect(await luuNhapAnhPublicAction(hop())).toEqual({ ok: false, error: "Không có quyền" });
    for (const f of [xuatBanAnhPublicAction, boNhapAnhPublicAction, nhapVeMacDinhAction, taoLinkXemTruocAction]) expect((await f({ id: ID })).ok).toBe(false);
    expect((await khoiPhucAnhPublicAction({ id: ID, chiSo: 0 })).ok).toBe(false);
    expect(m.ghi).toBe(0);
    expect(m.audit).not.toHaveBeenCalled();
  });

  it.each([
    ["mã ảnh lạ", hop({ id: "0".repeat(32) })],
    ["mã ảnh sai dạng", hop({ id: "../x" })],
    ["URL host lạ", hop({ url: "https://evil.com/uploads/images/a.webp" })],
    ["URL http", hop({ url: URL_A.replace("https", "http") })],
    ["URL ngoài thư mục ảnh", hop({ url: "https://cdn.satarobo.vn/khac/a.webp" })],
    ["tỉ lệ sai", hop({ w: 1600, h: 1200 })],
    ["kích thước ngoài biên", hop({ w: 50, h: 70 })],
    ["khoá thừa", hop({ thua: 1 })],
    ["không phải object", "abc"],
  ])("[PAA-N03] từ chối: %s — không ghi gì", async (_t, input) => {
    expect((await luuNhapAnhPublicAction(input)).ok).toBe(false);
    expect(m.ghi).toBe(0);
  });
});

describe("[PAA-X] XUẤT BẢN", () => {
  it("[PAA-X01] nháp → bản chạy; bản chạy cũ (ảnh gốc) vào lịch sử; nháp bị xoá; làm mới trang public; audit cũ→mới", async () => {
    await luuNhapAnhPublicAction(hop());
    m.revalidatePath.mockReset();
    expect(await xuatBanAnhPublicAction({ id: ID })).toEqual({ ok: true });
    expect(JSON.parse(chay()!)).toEqual({ url: URL_A, w: 1200, h: 1600 });
    expect(nhap()).toBeUndefined();
    expect(ls()).toEqual([expect.objectContaining({ macDinh: true })]);
    expect(m.revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "pub-anh.published", oldValues: { anh: "ảnh gốc" }, newValues: { anh: URL_A } }));
  });

  it("[PAA-X02] không có nháp ⇒ từ chối, KHÔNG ghi gì (từ chối trong giao dịch = throw, cổng trước phép ghi đầu)", async () => {
    m.bang.set(k("pub-anh", ID), JSON.stringify({ url: URL_A, w: 1200, h: 1600 }));
    const truoc = new Map(m.bang);
    expect(await xuatBanAnhPublicAction({ id: ID })).toEqual({ ok: false, error: "Ô này chưa có bản nháp để xuất bản" });
    expect(m.bang).toEqual(truoc);
    expect(m.revalidatePath).not.toHaveBeenCalled();
  });

  it("[PAA-X03] nháp «về ảnh gốc» ⇒ xoá bản chạy, bản ảnh thay cũ vào lịch sử", async () => {
    m.bang.set(k("pub-anh", ID), JSON.stringify({ url: URL_A, w: 1200, h: 1600 }));
    await nhapVeMacDinhAction({ id: ID });
    expect(await xuatBanAnhPublicAction({ id: ID })).toEqual({ ok: true });
    expect(chay()).toBeUndefined();
    expect(ls()[0]).toMatchObject({ url: URL_A });
  });

  it("[PAA-X04] bỏ nháp ⇒ xoá nháp, bản chạy giữ nguyên; không có nháp vẫn ok và không audit rỗng", async () => {
    m.bang.set(k("pub-anh", ID), JSON.stringify({ url: URL_A, w: 1200, h: 1600 }));
    await luuNhapAnhPublicAction(hop({ url: URL_B }));
    m.audit.mockClear();
    expect(await boNhapAnhPublicAction({ id: ID })).toEqual({ ok: true });
    expect(nhap()).toBeUndefined();
    expect(JSON.parse(chay()!).url).toBe(URL_A);
    expect(m.audit).toHaveBeenCalledTimes(1);
    expect(await boNhapAnhPublicAction({ id: ID })).toEqual({ ok: true });
    expect(m.audit).toHaveBeenCalledTimes(1);
  });
});

describe("[PAA-K] KHÔI PHỤC", () => {
  it("[PAA-K01] A → B rồi khôi phục bản 0 ⇒ A chạy lại; B vào lịch sử (khôi phục lại được); làm mới trang public", async () => {
    await luuNhapAnhPublicAction(hop());
    await xuatBanAnhPublicAction({ id: ID });
    await luuNhapAnhPublicAction(hop({ url: URL_B }));
    await xuatBanAnhPublicAction({ id: ID });
    expect(ls().map((b) => b.url ?? "goc")).toEqual([URL_A, "goc"]);
    m.revalidatePath.mockReset();
    expect(await khoiPhucAnhPublicAction({ id: ID, chiSo: 0 })).toEqual({ ok: true });
    expect(JSON.parse(chay()!).url).toBe(URL_A);
    expect(ls().map((b) => b.url ?? "goc")).toEqual([URL_B, "goc"]);
    expect(m.revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "pub-anh.restored", oldValues: { anh: URL_B }, newValues: { anh: URL_A } }));
    // khôi phục bản «ảnh gốc» ⇒ gỡ ảnh thay
    expect(await khoiPhucAnhPublicAction({ id: ID, chiSo: 1 })).toEqual({ ok: true });
    expect(chay()).toBeUndefined();
  });

  it("[PAA-K02] chỉ số ngoài lịch sử ⇒ từ chối, không ghi", async () => {
    expect(await khoiPhucAnhPublicAction({ id: ID, chiSo: 0 })).toEqual({ ok: false, error: "Không còn bản này trong lịch sử" });
    expect((await khoiPhucAnhPublicAction({ id: ID, chiSo: -1 })).ok).toBe(false);
    expect(m.ghi).toBe(0);
  });
});

describe("[PAA-V] link XEM TRƯỚC", () => {
  it("[PAA-V01] TEST/localhost ⇒ link cùng host tới /api/pub-anh/xem-truoc, vé hợp lệ ~30 phút, trang = nhóm đầu của ô", async () => {
    const r = await taoLinkXemTruocAction({ id: ID });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const u = new URL(r.url, "https://test.satarobo.vn");
    expect(r.url.startsWith("/api/pub-anh/xem-truoc?")).toBe(true);
    expect(u.searchParams.get("p")).toMatch(/^\//);
    const ve = docVe(u.searchParams.get("ve"), "k".repeat(40), Date.now());
    expect(ve?.con).toBeGreaterThan(29 * 60);
    // Vé gắn NGƯỜI PHÁT (phiên vừa qua cổng sống) — Owner 05/12 mục 4.
    expect(ve && { uid: ve.uid, tv: ve.tv }).toEqual({ uid: "u1", tv: 0 });
    expect(m.ghi).toBe(0);
  });
  it("[PAA-V02] PROD: đang ở admin.satarobo.vn ⇒ link sang https://satarobo.vn", async () => {
    m.host = "admin.satarobo.vn";
    const r = await taoLinkXemTruocAction({ id: ID });
    expect(r.ok && r.url.startsWith("https://satarobo.vn/api/pub-anh/xem-truoc?")).toBe(true);
  });
});
