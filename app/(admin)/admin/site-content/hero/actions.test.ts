// @vitest-environment node
// Hero trang chủ (Owner 10/12 «Hoàn thiện Public Site V3» mục 2): cổng quyền, kiểm dữ liệu, nháp → xuất bản → khôi phục, AuditLog.
// DB giả = Map (pageKey, contentKey), `$transaction` chụp / trả lại khi ném (từ chối = throw, không ghi dở).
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

import { boNhapHeroAction, khoiPhucHeroAction, luuNhapHeroAction, nhapVeGocHeroAction, taoLinkXemTruocHeroAction, xuatBanHeroAction } from "./actions";
import type { CauHinhHero } from "@/lib/pub-anh/hero-thuan";

const cfg = (o: Partial<CauHinhHero> = {}): CauHinhHero => ({
  nhan: "Lớp Robotics",
  tieuDe: ["SATA ROBO", "TƯƠNG LAI"],
  moTa: "Học thử miễn phí.",
  hanhDongChinh: { nhan: "Đăng ký học thử", href: "/lien-he?free-trial=true" },
  hanhDongPhu: { nhan: "Xem khoá học", href: "/khoa-hoc" },
  slides: [
    { vt: "trang-chu/hero/anh-3", alt: "Hai bạn nhận chứng nhận", chuThich: "Nhận chứng nhận", tieuDiem: { pc: "50% 25%", mb: "50% 20%" } },
    { vt: "trang-chu/hero/anh-chinh", alt: "Chung kết", chuThich: "Chung kết", tieuDiem: { pc: "50% 100%", mb: "50% 100%" } },
  ],
  dauDienThoai: 1,
  ...o,
});
const chay = () => m.bang.get(k("pub-hero", "trang-chu"));
const nhap = () => m.bang.get(k("pub-hero-nhap", "trang-chu"));
const ls = () => JSON.parse(m.bang.get(k("pub-hero-ls", "trang-chu")) ?? "[]") as { luc: string; ban: { macDinh?: boolean; tieuDe?: string[] } }[];
const xuatBan = () => xuatBanHeroAction({ nhapDaXem: nhap() ?? "" });

beforeEach(() => {
  m.session = { user: { id: "u1", name: "Marketing A", email: "a@x.vn", tokenVersion: 0 } };
  m.coQuyen = true;
  m.bang = new Map();
  m.host = "test.satarobo.vn";
  m.ghi = [];
  m.audit.mockReset().mockResolvedValue({});
  m.revalidatePath.mockReset();
});

describe("[HSA-1] cổng", () => {
  it("[HSA-1a] chưa đăng nhập / thiếu site-content:edit ⇒ từ chối mọi action, KHÔNG ghi, không audit", async () => {
    m.session = null;
    expect(await luuNhapHeroAction(cfg())).toEqual({ ok: false, error: "Chưa đăng nhập hoặc phiên đã hết hiệu lực — hãy đăng nhập lại" });
    m.session = { user: { id: "u1", name: "A", email: "a@x.vn", tokenVersion: 0 } };
    m.coQuyen = false;
    for (const f of [() => luuNhapHeroAction(cfg()), nhapVeGocHeroAction, boNhapHeroAction, () => xuatBanHeroAction({ nhapDaXem: "" }), () => khoiPhucHeroAction({ chiSo: 0 }), taoLinkXemTruocHeroAction])
      expect(await f()).toEqual({ ok: false, error: "Không có quyền" });
    expect(m.ghi).toEqual([]);
    expect(m.audit).not.toHaveBeenCalled();
  });
});

describe("[HSA-2] kiểm dữ liệu (Zod là nguồn luật)", () => {
  it("[HSA-2a] href javascript: / //host / https ngoài, ô ảnh lạ, trùng ô, slide đầu điện thoại vượt số slide, khoá thừa ⇒ từ chối, không ghi", async () => {
    const xau: unknown[] = [
      cfg({ hanhDongChinh: { nhan: "x", href: "javascript:alert(1)" } }),
      cfg({ hanhDongPhu: { nhan: "x", href: "//evil.example/x" } }),
      // Admin không trỏ nút trang chủ ra site ngoài (chặt hơn khối V3 cho tới khi Owner quyết).
      cfg({ hanhDongChinh: { nhan: "x", href: "https://evil.example/" } }),
      { ...cfg(), slides: [{ ...cfg().slides[0]!, vt: "trang-chu/bat-dau/lop-1-4" }] },
      cfg({ slides: [cfg().slides[0]!, cfg().slides[0]!] }),
      cfg({ dauDienThoai: 3 }),
      { ...cfg(), thua: 1 },
      cfg({ slides: [{ ...cfg().slides[0]!, tieuDiem: { pc: "50% 25%; color: red", mb: "50% 50%" } }] }),
      cfg({ tieuDe: [] }),
    ];
    for (const x of xau) {
      const r = await luuNhapHeroAction(x);
      expect(r.ok, JSON.stringify(x).slice(0, 80)).toBe(false);
    }
    expect(m.ghi).toEqual([]);
  });
});

describe("[HSA-3] nháp → xuất bản → khôi phục", () => {
  it("[HSA-3a] lưu nháp KHÔNG đụng bản chạy; xuất bản: bản chạy cũ (gốc) vào lịch sử, nháp thành bản chạy, nháp xoá; revalidate «/»; audit", async () => {
    expect(await luuNhapHeroAction(cfg())).toEqual({ ok: true });
    expect(chay()).toBeUndefined();
    expect(JSON.parse(nhap()!)).toMatchObject({ tieuDe: ["SATA ROBO", "TƯƠNG LAI"] });
    expect(await xuatBan()).toEqual({ ok: true });
    expect(JSON.parse(chay()!)).toMatchObject({ slides: [{ vt: "trang-chu/hero/anh-3" }, { vt: "trang-chu/hero/anh-chinh" }] });
    expect(nhap()).toBeUndefined();
    expect(ls()).toHaveLength(1);
    expect(ls()[0]!.ban).toEqual({ macDinh: true });
    expect(m.revalidatePath).toHaveBeenCalledWith("/");
    expect(m.audit).toHaveBeenLastCalledWith(expect.objectContaining({ module: "site-content", entityType: "PubHero", entityId: "trang-chu", action: "pub-hero.published" }));
  });

  it("[HSA-3b] không có nháp / nháp vừa bị người khác đổi ⇒ từ chối, KHÔNG ghi gì (cổng trước phép ghi đầu)", async () => {
    expect(await xuatBanHeroAction({ nhapDaXem: "" })).toEqual({ ok: false, error: "Chưa có bản nháp để xuất bản" });
    await luuNhapHeroAction(cfg());
    const daXem = nhap()!;
    await luuNhapHeroAction(cfg({ moTa: "Người khác vừa sửa." }));
    m.ghi = [];
    const r = await xuatBanHeroAction({ nhapDaXem: daXem });
    expect(r).toEqual({ ok: false, error: "Bản nháp vừa được người khác đổi — hãy tải lại trang, xem lại rồi xuất bản" });
    expect(m.ghi).toEqual([]);
    expect(chay()).toBeUndefined();
  });

  it("[HSA-3c] «về cấu hình gốc» xuất bản ⇒ XOÁ dòng chạy (trang dùng cấu hình trong mã); khôi phục đưa bản cũ lên lại và giữ bản đang chạy trong lịch sử", async () => {
    await luuNhapHeroAction(cfg());
    await xuatBan();
    await nhapVeGocHeroAction();
    expect(JSON.parse(nhap()!)).toEqual({ macDinh: true });
    expect(await xuatBan()).toEqual({ ok: true });
    expect(chay()).toBeUndefined();
    expect(ls().map((b) => (b.ban.macDinh ? "goc" : "cfg"))).toEqual(["cfg", "goc"]);
    expect(await khoiPhucHeroAction({ chiSo: 0 })).toEqual({ ok: true });
    expect(JSON.parse(chay()!)).toMatchObject({ tieuDe: ["SATA ROBO", "TƯƠNG LAI"] });
    expect(ls()[0]!.ban).toEqual({ macDinh: true });
    expect(m.audit).toHaveBeenLastCalledWith(expect.objectContaining({ action: "pub-hero.restored", entityType: "PubHero" }));
    expect(await khoiPhucHeroAction({ chiSo: 9 })).toEqual({ ok: false, error: "Không còn bản này trong lịch sử" });
  });

  it("[HSA-3d] lịch sử tối đa 10 bản (mới nhất trước)", async () => {
    for (let i = 0; i < 13; i++) {
      await luuNhapHeroAction(cfg({ moTa: `Bản ${i}` }));
      await xuatBan();
    }
    expect(ls()).toHaveLength(10);
  });

  it("[HSA-3e] bỏ nháp chỉ xoá nháp", async () => {
    await luuNhapHeroAction(cfg());
    await xuatBan();
    await luuNhapHeroAction(cfg({ moTa: "nháp" }));
    m.ghi = [];
    expect(await boNhapHeroAction()).toEqual({ ok: true });
    expect(m.ghi).toEqual(["pub-hero-nhap"]);
    expect(chay()).toBeDefined();
  });
});

describe("[HSA-4] xem trước", () => {
  it("[HSA-4a] link mở trang chủ qua route xem trước có vé; admin.satarobo.vn ⇒ gốc satarobo.vn", async () => {
    const r = await taoLinkXemTruocHeroAction();
    expect(r.ok && r.url.startsWith("/api/pub-anh/xem-truoc?ve=")).toBe(true);
    expect(r.ok && new URL(r.url, "https://x").searchParams.get("p")).toBe("/");
    m.host = "admin.satarobo.vn";
    const r2 = await taoLinkXemTruocHeroAction();
    expect(r2.ok && r2.url.startsWith("https://satarobo.vn/api/pub-anh/xem-truoc?")).toBe(true);
  });
});
