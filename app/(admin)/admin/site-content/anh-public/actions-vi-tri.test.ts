// @vitest-environment node
// D2 — ảnh THEO VỊ TRÍ: nháp → xem trước → xuất bản → khôi phục, độc lập từng vị trí (Owner 04/12/2026 mục IV). DB giả = Map (pageKey, contentKey).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  session: { user: { id: "u1", name: "Marketing A", email: "a@x.vn", tokenVersion: 0 } } as { user: { id: string; name: string; email: string; tokenVersion: number } } | null,
  coQuyen: true,
  bang: new Map<string, string>(),
  audit: vi.fn(),
  revalidatePath: vi.fn(),
  host: "test.satarobo.vn",
  ghi: [] as string[],
}));

const k = (p: string, c: string) => `${p}|${c}`;
const sitePageContent = {
  findUnique: async ({ where }: { where: { pageKey_contentKey: { pageKey: string; contentKey: string } } }) => {
    const v = m.bang.get(k(where.pageKey_contentKey.pageKey, where.pageKey_contentKey.contentKey));
    return v === undefined ? null : { contentValue: v };
  },
  findMany: async ({ where }: { where: { pageKey: { in: string[] } } }) =>
    [...m.bang.entries()]
      .map(([kk, v]) => ({ pageKey: kk.split("|")[0]!, contentKey: kk.split("|")[1]!, contentValue: v }))
      .filter((d) => where.pageKey.in.includes(d.pageKey)),
  upsert: async ({ where, update }: { where: { pageKey_contentKey: { pageKey: string; contentKey: string } }; update: { contentValue: string } }) => {
    m.ghi.push(where.pageKey_contentKey.pageKey);
    m.bang.set(k(where.pageKey_contentKey.pageKey, where.pageKey_contentKey.contentKey), update.contentValue);
  },
  deleteMany: async ({ where }: { where: { pageKey: string; contentKey: string } }) => {
    m.ghi.push(where.pageKey);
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

import {
  boNhapAnhViTriAction,
  dungLaiAnhViTriAction,
  khoiPhucAnhViTriAction,
  luuNhapAnhViTriAction,
  nhapTheoAnhChungViTriAction,
  taoLinkXemTruocViTriAction,
  xuatBanAnhViTriAction,
} from "./actions-vi-tri";

const MA = "ae64602080af6eeebb18341c8404c4e4"; // 726×682 — linh vật khối «Tìm cơ sở» /lien-he, vẽ một lần cho MỖI cơ sở
const CS1 = "lien-he/co-so/anh/cs1";
const CS2 = "lien-he/co-so/anh/cs2";
const URL_A = "https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-ae646020-aaaa.webp";
const URL_B = "https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-ae646020-bbbb.webp";
const URL_MA = "https://cdn.satarobo.vn/uploads/images/2026-12/anh-public-ae646020-chung.webp";
const hop = (o: Record<string, unknown> = {}) => ({ vt: CS1, url: URL_A, w: 1452, h: 1364, ...o });
const chay = (vt = CS1) => m.bang.get(k("pub-anh-vt", vt));
const nhap = (vt = CS1) => m.bang.get(k("pub-anh-vt-nhap", vt));
const ls = (vt = CS1) => JSON.parse(m.bang.get(k("pub-anh-vt-ls", vt)) ?? "[]") as { url?: string; macDinh?: boolean; luc: string }[];

beforeEach(() => {
  m.session = { user: { id: "u1", name: "Marketing A", email: "a@x.vn", tokenVersion: 0 } };
  m.coQuyen = true;
  m.bang = new Map();
  m.host = "test.satarobo.vn";
  m.ghi = [];
  m.audit.mockReset().mockResolvedValue({});
  m.revalidatePath.mockReset();
});

describe("[PAV-A1] cổng", () => {
  it("[PAV-A1a] chưa đăng nhập / thiếu quyền ⇒ từ chối, KHÔNG ghi", async () => {
    m.session = null;
    expect(await luuNhapAnhViTriAction(hop())).toEqual({ ok: false, error: "Chưa đăng nhập hoặc phiên đã hết hiệu lực — hãy đăng nhập lại" });
    m.session = { user: { id: "u1", name: "A", email: "a@x.vn", tokenVersion: 0 } };
    m.coQuyen = false;
    for (const f of [() => luuNhapAnhViTriAction(hop()), () => xuatBanAnhViTriAction({ vt: CS1 }), () => khoiPhucAnhViTriAction({ vt: CS1, chiSo: 0 }), () => dungLaiAnhViTriAction({ vt: CS1, url: URL_A })])
      expect(await f()).toEqual({ ok: false, error: "Không có quyền" });
    expect(m.ghi).toEqual([]);
  });
  it("[PAV-A1b] khoá vị trí lạ / khoá gốc của khối / sai dạng ⇒ «Không có vị trí ảnh này», không ghi", async () => {
    for (const vt of ["lien-he/co-so/anh", "lien-he/co-so/anh/cs9", "../x/y/z", MA])
      expect(await luuNhapAnhViTriAction(hop({ vt }))).toEqual({ ok: false, error: "Không có vị trí ảnh này" });
    expect(m.ghi).toEqual([]);
  });
});

describe("[PAV-A2] lưu NHÁP riêng", () => {
  it("[PAV-A2a] ảnh đúng host + đúng tỉ lệ khung vị trí ⇒ chỉ ghi `pub-anh-vt-nhap`, KHÔNG làm mới trang public", async () => {
    expect(await luuNhapAnhViTriAction(hop())).toEqual({ ok: true });
    expect(JSON.parse(nhap()!)).toEqual({ url: URL_A, w: 1452, h: 1364 });
    expect(m.ghi).toEqual(["pub-anh-vt-nhap"]);
    expect(m.revalidatePath).not.toHaveBeenCalledWith("/", "layout");
    expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({ entityType: "PubAnhViTri", entityId: CS1, action: "pub-anh-vt.draft-saved" }));
  });
  it("[PAV-A2b] sai tỉ lệ / host lạ ⇒ từ chối", async () => {
    expect((await luuNhapAnhViTriAction(hop({ w: 1000, h: 1000 }))).ok).toBe(false);
    expect((await luuNhapAnhViTriAction(hop({ url: "https://evil.example/a.webp" }))).ok).toBe(false);
    expect(m.ghi).toEqual([]);
  });
});

describe("[PAV-A3] XUẤT BẢN độc lập từng vị trí", () => {
  it("[PAV-A3a] cs1 xuất bản ⇒ cs1 có ảnh riêng; cs2 và ảnh theo mã KHÔNG đổi; lịch sử nhận «theo ảnh chung»", async () => {
    m.bang.set(k("pub-anh", MA), JSON.stringify({ url: URL_MA, w: 726, h: 682 })); // ảnh dùng chung đang chạy
    m.bang.set(k("pub-anh-ls", MA), JSON.stringify([{ macDinh: true, luc: "2026-12-01T00:00:00.000Z" }]));
    const truoc = new Map(m.bang);
    await luuNhapAnhViTriAction(hop());
    expect(await xuatBanAnhViTriAction({ vt: CS1 })).toEqual({ ok: true });
    expect(JSON.parse(chay()!)).toEqual({ url: URL_A, w: 1452, h: 1364 });
    expect(nhap()).toBeUndefined();
    expect(ls()).toEqual([expect.objectContaining({ macDinh: true })]);
    expect(chay(CS2)).toBeUndefined();
    // Ảnh theo mã (bản chạy + lịch sử) giữ nguyên từng byte.
    expect(m.bang.get(k("pub-anh", MA))).toBe(truoc.get(k("pub-anh", MA)));
    expect(m.bang.get(k("pub-anh-ls", MA))).toBe(truoc.get(k("pub-anh-ls", MA)));
    expect(new Set(m.ghi)).toEqual(new Set(["pub-anh-vt-nhap", "pub-anh-vt-ls", "pub-anh-vt"]));
    expect(m.revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "pub-anh-vt.published", entityId: CS1 }));
  });
  it("[PAV-A3b] chưa có nháp ⇒ từ chối, bảng không đổi, không làm mới trang", async () => {
    m.bang.set(k("pub-anh-vt", CS1), JSON.stringify({ url: URL_A, w: 1452, h: 1364 }));
    const truoc = new Map(m.bang);
    expect(await xuatBanAnhViTriAction({ vt: CS1 })).toEqual({ ok: false, error: "Vị trí này chưa có bản nháp để xuất bản" });
    expect(m.bang).toEqual(truoc);
    expect(m.revalidatePath).not.toHaveBeenCalled();
  });
  it("[PAV-A3c] «Theo ảnh chung» rồi xuất bản ⇒ gỡ ảnh riêng; bản riêng cũ vào lịch sử", async () => {
    m.bang.set(k("pub-anh-vt", CS1), JSON.stringify({ url: URL_A, w: 1452, h: 1364 }));
    expect(await nhapTheoAnhChungViTriAction({ vt: CS1 })).toEqual({ ok: true });
    expect(JSON.parse(nhap()!)).toEqual({ macDinh: true });
    expect(await xuatBanAnhViTriAction({ vt: CS1 })).toEqual({ ok: true });
    expect(chay()).toBeUndefined();
    expect(ls()[0]).toEqual(expect.objectContaining({ url: URL_A }));
  });
  it("[PAV-A3d] «Bỏ nháp» chỉ xoá nháp của vị trí đó", async () => {
    await luuNhapAnhViTriAction(hop());
    await luuNhapAnhViTriAction(hop({ vt: CS2, url: URL_B }));
    expect(await boNhapAnhViTriAction({ vt: CS1 })).toEqual({ ok: true });
    expect(nhap()).toBeUndefined();
    expect(JSON.parse(nhap(CS2)!).url).toBe(URL_B);
  });
});

describe("[PAV-A4] KHÔI PHỤC", () => {
  it("[PAV-A4a] khôi phục bản «theo ảnh chung» ⇒ gỡ ảnh riêng; bản đang chạy vào lịch sử (khôi phục lại được)", async () => {
    await luuNhapAnhViTriAction(hop());
    await xuatBanAnhViTriAction({ vt: CS1 });
    expect(await khoiPhucAnhViTriAction({ vt: CS1, chiSo: 0 })).toEqual({ ok: true });
    expect(chay()).toBeUndefined();
    expect(ls()[0]).toEqual(expect.objectContaining({ url: URL_A }));
    expect(await khoiPhucAnhViTriAction({ vt: CS1, chiSo: 0 })).toEqual({ ok: true });
    expect(JSON.parse(chay()!).url).toBe(URL_A);
  });
  it("[PAV-A4b] chỉ số ngoài lịch sử ⇒ từ chối, không ghi", async () => {
    expect(await khoiPhucAnhViTriAction({ vt: CS1, chiSo: 3 })).toEqual({ ok: false, error: "Không còn bản này trong lịch sử" });
    expect(m.bang.size).toBe(0);
  });
});

describe("[PAV-A5] DÙNG LẠI ẢNH CÓ SẴN (không chép tệp)", () => {
  it("[PAV-A5a] URL có trong kho (ảnh theo mã đang chạy) ⇒ nháp trỏ đúng URL đó, kích thước lấy từ kho", async () => {
    m.bang.set(k("pub-anh", MA), JSON.stringify({ url: URL_MA, w: 726, h: 682 }));
    expect(await dungLaiAnhViTriAction({ vt: CS2, url: URL_MA })).toEqual({ ok: true });
    expect(JSON.parse(nhap(CS2)!)).toEqual({ url: URL_MA, w: 726, h: 682 });
  });
  it("[PAV-A5b] URL trong LỊCH SỬ của vị trí khác cũng dùng được", async () => {
    m.bang.set(k("pub-anh-vt-ls", CS1), JSON.stringify([{ url: URL_B, w: 1452, h: 1364, luc: "2026-12-02T00:00:00.000Z" }]));
    expect(await dungLaiAnhViTriAction({ vt: CS2, url: URL_B })).toEqual({ ok: true });
    expect(JSON.parse(nhap(CS2)!).url).toBe(URL_B);
  });
  it("[PAV-A5c] URL không có trong kho / sai tỉ lệ / client gửi kèm w,h ⇒ từ chối", async () => {
    expect(await dungLaiAnhViTriAction({ vt: CS2, url: URL_A })).toEqual({ ok: false, error: "Ảnh này không có trong kho ảnh đã dùng" });
    m.bang.set(k("pub-anh", "4e64fe8d1416507464a6f0265d287e76"), JSON.stringify({ url: URL_B, w: 1600, h: 900 }));
    expect(await dungLaiAnhViTriAction({ vt: CS2, url: URL_B })).toEqual({ ok: false, error: "Tỉ lệ ảnh không khớp khung của vị trí" });
    expect(await dungLaiAnhViTriAction({ vt: CS2, url: URL_B, w: 726, h: 682 })).toEqual({ ok: false, error: "Dữ liệu không hợp lệ" });
    expect(nhap(CS2)).toBeUndefined();
  });
});

describe("[PAV-A6] XEM TRƯỚC", () => {
  it("[PAV-A6a] link mở ĐÚNG trang của vị trí; admin PROD ⇒ sang satarobo.vn", async () => {
    const r = await taoLinkXemTruocViTriAction({ vt: "ve-chung-toi/doi-ngu/nguyen-khiem" });
    expect(r.ok && new URL(r.url, "https://x").searchParams.get("p")).toBe("/ve-chung-toi");
    m.host = "admin.satarobo.vn";
    const r2 = await taoLinkXemTruocViTriAction({ vt: CS1 });
    expect(r2.ok && r2.url.startsWith("https://satarobo.vn/api/pub-anh/xem-truoc?")).toBe(true);
    expect(r2.ok && new URL(r2.url).searchParams.get("p")).toBe("/lien-he");
  });
});

describe("[PAV-W] dây nối", () => {
  it("[PAV-W1] MỌI action export: câu đầu là cổng (auth → site-content:edit → scopedDb); chỉ ghi pageKey `pub-anh-vt*`", () => {
    const a = readFileSync(resolve(process.cwd(), "app/(admin)/admin/site-content/anh-public/actions-vi-tri.ts"), "utf8").replace(/\r\n/g, "\n");
    const cong = a.slice(a.indexOf("async function cong("), a.indexOf("\n}\n", a.indexOf("async function cong(")));
    expect(cong.indexOf("auth()")).toBeLessThan(cong.indexOf('assertPermission("site-content:edit")'));
    expect(cong.indexOf('assertPermission("site-content:edit")')).toBeLessThan(cong.indexOf("scopedDb("));
    const ham = [...a.matchAll(/export async function (\w+)\([^)]*\)[^\n]*\{\n {2}const c = await cong\(\);\n {2}if \(!c\.ok\) return c;/g)].map((x) => x[1]);
    const tatCa = [...a.matchAll(/export async function (\w+)/g)].map((x) => x[1]);
    expect(tatCa.length).toBe(7);
    expect(ham).toEqual(tatCa);
    // Ghi (upsert/deleteMany/create) chỉ với khoá vị trí — không bao giờ PUB_ANH_PAGE_KEY / PUB_ANH_LS_PAGE_KEY / PUB_ANH_NHAP_PAGE_KEY.
    const ghi = [...a.matchAll(/(?:upsert|deleteMany)\(\{[\s\S]*?pageKey(?:_contentKey)?[^\n]*\n?[^\n]*/g)].map((x) => x[0]);
    expect(ghi.length).toBeGreaterThan(0);
    for (const g of ghi) expect(g, g).toMatch(/PUB_ANH_VT_(?:NHAP_|LS_)?PAGE_KEY/);
  });
});
