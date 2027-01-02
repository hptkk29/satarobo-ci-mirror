// @vitest-environment node
// [NQDUYET] Nội dung trang /nhuong-quyen: nháp (site-content:edit) → DUYỆT (franchise:approve — chỉ SUPER_ADMIN) → bản chạy. DB giả trong bộ nhớ.
import { beforeEach, describe, expect, it, vi } from "vitest";

type Dong = { pageKey: string; contentKey: string; contentValue: string };
const m = vi.hoisted(() => ({
  session: { user: { id: "u1", name: "Admin" } } as { user: { id: string; name: string } } | null,
  quyen: new Set<string>(),
  bang: [] as Dong[],
  audit: vi.fn(),
  revalidate: vi.fn(),
  ghi: 0,
}));

vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: async () => m.session }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ id: "u1" }) }));
vi.mock("@/lib/auth/check-permission", () => ({
  assertPermission: async (a: string) => {
    if (!m.quyen.has(a)) throw new Error(`thiếu ${a}`);
  },
}));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: (x: unknown) => (m.audit(x), Promise.resolve()) }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/db-scope", () => {
  const khop = (d: Dong, w: { pageKey?: string; contentKey?: string }) => (w.pageKey === undefined || d.pageKey === w.pageKey) && (w.contentKey === undefined || d.contentKey === w.contentKey);
  const spc = {
    findUnique: async ({ where }: { where: { pageKey_contentKey: { pageKey: string; contentKey: string } } }) => m.bang.find((d) => khop(d, where.pageKey_contentKey)) ?? null,
    findMany: async ({ where }: { where: { pageKey: string } }) => m.bang.filter((d) => khop(d, where)),
    upsert: async ({ where, update, create }: { where: { pageKey_contentKey: Dong }; update: { contentValue: string }; create: Dong }) => {
      m.ghi++;
      const d = m.bang.find((x) => khop(x, where.pageKey_contentKey));
      if (d) d.contentValue = update.contentValue;
      else m.bang.push({ pageKey: create.pageKey, contentKey: create.contentKey, contentValue: create.contentValue });
    },
    deleteMany: async ({ where }: { where: { pageKey: string; contentKey: string } }) => {
      m.ghi++;
      m.bang = m.bang.filter((d) => !khop(d, where));
    },
  };
  const sdb = { sitePageContent: spc, $transaction: async (f: (tx: { sitePageContent: typeof spc }) => unknown) => f({ sitePageContent: spc }) };
  return { scopedDb: () => sdb };
});

import { boNhapNqAction, duyetXuatBanNqAction, luuNhapNqAction, nhapTuLichSuNqAction } from "./actions";
import { banRong } from "@/lib/doi-tac-nhuong-quyen/noi-dung-thuan";

const PHI = { tieuDe: "Phí", goi: [{ ten: "A" }, { ten: "B" }], dong: [{ nhan: "Phí nhượng quyền", giaTri: ["100 triệu", "200 triệu"] }], ghiChu: "Nguồn: BGĐ" };
const BAN = { ...banRong(), hero: { tieuDe: "Nhượng quyền Sata Robo" }, phi: PHI };
const chay = (k: string) => m.bang.find((d) => d.pageKey === "nhuong-quyen" && d.contentKey === k)?.contentValue;
const nhap = () => m.bang.find((d) => d.pageKey === "nhuong-quyen-nhap")?.contentValue;

beforeEach(() => {
  m.session = { user: { id: "u1", name: "Admin" } };
  m.quyen = new Set(["site-content:edit"]);
  m.bang = [{ pageKey: "nhuong-quyen", contentKey: "hero", contentValue: JSON.stringify({ tieuDe: "Cũ" }) }];
  m.audit.mockReset();
  m.revalidate.mockReset();
  m.ghi = 0;
});

describe("[NQDUYET] nháp → duyệt trang nhượng quyền", () => {
  it("[NQDUYET-01] Marketing lưu nháp ⇒ CHỈ ghi nháp, bản chạy + trang công khai KHÔNG đổi", async () => {
    expect(await luuNhapNqAction({ ban: BAN })).toEqual({ ok: true });
    expect(chay("hero")).toBe(JSON.stringify({ tieuDe: "Cũ" }));
    expect(chay("phi")).toBeUndefined();
    expect(JSON.parse(nhap()!).phi).toEqual(PHI);
    expect(m.revalidate).not.toHaveBeenCalledWith("/nhuong-quyen");
  });

  it("[NQDUYET-02] người chỉ có site-content:edit KHÔNG duyệt được (số liệu lên trang chỉ khi SUPER_ADMIN duyệt)", async () => {
    await luuNhapNqAction({ ban: BAN });
    const r = await duyetXuatBanNqAction({ nhapDaXem: nhap()! });
    expect(r.ok).toBe(false);
    expect(chay("phi")).toBeUndefined();
  });

  it("[NQDUYET-03] SUPER_ADMIN duyệt ⇒ bản chạy = nháp (mục null ⇒ xoá dòng), bản cũ vào lịch sử, nháp xoá, làm mới /nhuong-quyen, audit", async () => {
    await luuNhapNqAction({ ban: { ...BAN, hero: null } });
    m.quyen = new Set(["franchise:approve"]);
    expect(await duyetXuatBanNqAction({ nhapDaXem: nhap()! })).toEqual({ ok: true });
    expect(JSON.parse(chay("phi")!)).toEqual(PHI);
    expect(chay("hero")).toBeUndefined();
    expect(nhap()).toBeUndefined();
    const ls = JSON.parse(m.bang.find((d) => d.pageKey === "nhuong-quyen-ls")!.contentValue);
    expect(ls[0].ban.hero).toEqual({ tieuDe: "Cũ" });
    expect(m.revalidate).toHaveBeenCalledWith("/nhuong-quyen");
    expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({ action: "nq-noi-dung.approved", newValues: { mucThayDoi: ["hero", "phi"] } }));
  });

  it("[NQDUYET-04] nháp vừa đổi sau khi người duyệt mở trang ⇒ từ chối, không ghi bản chạy", async () => {
    await luuNhapNqAction({ ban: BAN });
    const daXem = nhap()!;
    await luuNhapNqAction({ ban: { ...BAN, phi: { ...PHI, ghiChu: "Đổi số" } } });
    m.quyen = new Set(["franchise:approve"]);
    m.ghi = 0;
    const r = await duyetXuatBanNqAction({ nhapDaXem: daXem });
    expect(r).toEqual({ ok: false, error: expect.stringContaining("vừa được sửa") });
    expect(m.ghi).toBe(0);
  });

  it.each([
    ["bảng phí số giá trị ≠ số gói", { ...BAN, phi: { ...PHI, dong: [{ nhan: "x", giaTri: ["1"] }] } }, "Chính sách phí"],
    ["liên kết javascript:", { ...BAN, hero: { tieuDe: "T", nutChinh: { nhan: "a", href: "javascript:alert(1)" } } }, "Đầu trang"],
    ["tiêu đề bắt buộc trống", { ...BAN, hero: { tieuDe: "" } }, "Đầu trang"],
  ])("[NQDUYET-05] nháp sai schema công khai (%s) ⇒ từ chối, báo ĐÚNG mục, không ghi", async (_t, ban, muc) => {
    const r = await luuNhapNqAction({ ban });
    expect(r.ok).toBe(false);
    expect(r.ok ? "" : r.error).toContain(muc);
    expect(m.ghi).toBe(0);
  });

  it("[NQDUYET-06] đưa bản lịch sử vào NHÁP (không lên thẳng trang); bỏ nháp; chưa đăng nhập / thiếu quyền ⇒ từ chối", async () => {
    await luuNhapNqAction({ ban: BAN });
    m.quyen = new Set(["franchise:approve"]);
    await duyetXuatBanNqAction({ nhapDaXem: nhap()! });
    m.quyen = new Set(["site-content:edit"]);
    expect(await nhapTuLichSuNqAction({ chiSo: 0 })).toEqual({ ok: true });
    expect(JSON.parse(nhap()!).hero).toEqual({ tieuDe: "Cũ" });
    expect(JSON.parse(chay("phi")!)).toEqual(PHI); // bản chạy chưa đổi
    expect(await boNhapNqAction()).toEqual({ ok: true });
    expect(nhap()).toBeUndefined();
    m.session = null;
    expect((await luuNhapNqAction({ ban: BAN })).ok).toBe(false);
    m.session = { user: { id: "u1", name: "A" } };
    m.quyen = new Set();
    expect((await luuNhapNqAction({ ban: BAN })).ok).toBe(false);
    expect((await nhapTuLichSuNqAction({ chiSo: 0 })).ok).toBe(false);
  });

  it("[NQDUYET-07] phong bì sai (khoá mục lạ, mục không phải object) ⇒ từ chối", async () => {
    expect((await luuNhapNqAction({ ban: { ...BAN, la: {} } })).ok).toBe(false);
    expect((await luuNhapNqAction({ ban: { ...BAN, hero: "chuỗi" } })).ok).toBe(false);
    expect((await luuNhapNqAction(null)).ok).toBe(false);
    expect(m.ghi).toBe(0);
  });
});
