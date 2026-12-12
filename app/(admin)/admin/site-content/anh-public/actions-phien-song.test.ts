// @vitest-environment node
/**
 * Owner 05/12 «Media Safety Closure» mục 4 — tài khoản bị KHOÁ khi phiên còn hiệu lực (cookie/JWT còn hạn).
 * Dùng `requireLiveSession` THẬT (chỉ giả `auth()` + bảng User) ⇒ đo đúng đường soi DB, không giả cổng.
 *
 *  [PSA-01] isActive=false (khoá) ⇒ MỌI action ảnh (13) từ chối, không đọc/ghi SitePageContent, không vé xem trước.
 *  [PSA-02] tokenVersion lệch (thu hồi / thao tác khoá của Admin tăng tokenVersion) ⇒ từ chối.
 *  [PSA-03] xoá mềm ⇒ từ chối.
 *  [PSA-04] đối chứng: phiên sống ⇒ qua cổng (lỗi nghiệp vụ, không phải lỗi phiên).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  nguoi: { isActive: true, tokenVersion: 3, deletedAt: null as Date | null },
  cham: 0,
}));

vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "u-khoa", name: "QA khoá", tokenVersion: 3 } }) }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: async () => ({ ...m.nguoi }) } } }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ id: "u-khoa" }) }));
vi.mock("@/lib/auth/check-permission", () => ({ assertPermission: async () => {} }));
const bang = new Proxy({}, { get: () => async () => { m.cham++; return null; } });
vi.mock("@/lib/db-scope", () => ({ scopedDb: () => ({ sitePageContent: bang, $transaction: async () => { m.cham++; } }) }));
vi.mock("@/lib/storage/r2-client", () => ({ getR2Bucket: () => "b", getPublicUrl: (x: string) => x, getR2Client: () => ({ send: async () => { m.cham++; } }) }));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: async () => { m.cham++; } }));
vi.mock("next/cache", () => ({ revalidatePath: () => { m.cham++; } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "test.satarobo.vn" }) }));
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => "k".repeat(40) }));

import * as A from "./actions";
import * as V from "./actions-vi-tri";

const LOI = "Chưa đăng nhập hoặc phiên đã hết hiệu lực — hãy đăng nhập lại";
const ID = "659c303937fe76b0d2be11b04c59889e";
const VT = "lien-he/co-so/anh/cs1";
const ANH = { url: "/api/pub-anh/tep-nhap/" + "a".repeat(32), w: 576, h: 768 };
const GOI: [string, () => Promise<{ ok: boolean; error?: string }>][] = [
  ["luuNhapAnhPublicAction", () => A.luuNhapAnhPublicAction({ id: ID, ...ANH })],
  ["nhapVeMacDinhAction", () => A.nhapVeMacDinhAction({ id: ID })],
  ["boNhapAnhPublicAction", () => A.boNhapAnhPublicAction({ id: ID })],
  ["xuatBanAnhPublicAction", () => A.xuatBanAnhPublicAction({ id: ID })],
  ["khoiPhucAnhPublicAction", () => A.khoiPhucAnhPublicAction({ id: ID, luc: "2026-12-05T00:00:00.000Z" })],
  ["taoLinkXemTruocAction", () => A.taoLinkXemTruocAction({ id: ID })],
  ["luuNhapAnhViTriAction", () => V.luuNhapAnhViTriAction({ vt: VT, ...ANH })],
  ["dungLaiAnhViTriAction", () => V.dungLaiAnhViTriAction({ vt: VT, url: ANH.url })],
  ["nhapTheoAnhChungViTriAction", () => V.nhapTheoAnhChungViTriAction({ vt: VT })],
  ["boNhapAnhViTriAction", () => V.boNhapAnhViTriAction({ vt: VT })],
  ["xuatBanAnhViTriAction", () => V.xuatBanAnhViTriAction({ vt: VT })],
  ["khoiPhucAnhViTriAction", () => V.khoiPhucAnhViTriAction({ vt: VT, luc: "2026-12-05T00:00:00.000Z" })],
  ["taoLinkXemTruocViTriAction", () => V.taoLinkXemTruocViTriAction({ vt: VT })],
];

describe("[PSA] action ảnh public — phiên phải SỐNG so với DB", () => {
  beforeEach(() => {
    m.nguoi = { isActive: true, tokenVersion: 3, deletedAt: null };
    m.cham = 0;
  });

  it("[PSA-00] bảng gọi phủ đủ mọi action xuất ra của hai tệp", () => {
    const ten = [...Object.keys(A), ...Object.keys(V)].filter((x) => x.endsWith("Action")).sort();
    expect(GOI.map(([t]) => t).sort()).toEqual(ten);
  });

  it.each(GOI)("[PSA-01] khoá (isActive=false) — %s từ chối, không chạm dữ liệu/R2/audit/cache", async (_t, goi) => {
    m.nguoi.isActive = false;
    expect(await goi()).toEqual({ ok: false, error: LOI });
    expect(m.cham).toBe(0);
  });

  it.each(GOI)("[PSA-02] tokenVersion lệch — %s từ chối", async (_t, goi) => {
    m.nguoi.tokenVersion = 4;
    expect(await goi()).toEqual({ ok: false, error: LOI });
    expect(m.cham).toBe(0);
  });

  it("[PSA-03] xoá mềm ⇒ từ chối", async () => {
    m.nguoi.deletedAt = new Date();
    expect(await A.xuatBanAnhPublicAction({ id: ID })).toEqual({ ok: false, error: LOI });
    expect(await V.xuatBanAnhViTriAction({ vt: VT })).toEqual({ ok: false, error: LOI });
  });

  it("[PSA-04] đối chứng: phiên sống ⇒ qua cổng phiên", async () => {
    for (const [, goi] of GOI) {
      const kq = await goi().catch(() => ({ ok: false, error: "nem" }));
      expect(kq.error).not.toBe(LOI);
    }
  });
});
