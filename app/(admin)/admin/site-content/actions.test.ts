// @vitest-environment node
// [SCN] saveSiteContentAction cho hai trang hợp tác (`nhuong-quyen`, `nha-dau-tu`): mục là JSON kiểm bằng schema Zod KHI LƯU — sai ⇒ từ chối, không ghi DB. PS-v3 B1 (Owner 01/12/2026).
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  session: { user: { id: "u1" } } as { user: { id: string } } | null,
  coQuyen: true,
  upsert: vi.fn(),
  deleteMany: vi.fn(),
  revalidatePath: vi.fn(),
  thuTu: [] as string[],
}));

vi.mock("@/lib/auth", () => ({ auth: async () => (m.thuTu.push("auth"), m.session) }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ id: "u1" }) }));
vi.mock("@/lib/auth/check-permission", () => ({
  assertPermission: async (a: string) => {
    m.thuTu.push("can");
    if (!m.coQuyen) throw new Error(`thiếu quyền ${a}`);
    expect(a).toBe("site-content:edit");
  },
}));
vi.mock("@/lib/db-scope", () => ({ scopedDb: () => ({ sitePageContent: { upsert: m.upsert, deleteMany: m.deleteMany } }) }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidatePath }));

import { saveSiteContentAction } from "./actions";

const HERO = JSON.stringify({ tieuDe: "Tiêu đề do Admin nhập", moTa: "Mô tả", nutChinh: { nhan: "Nhận hồ sơ", href: "#dang-ky" } });
const HERO_NDT = JSON.stringify({ tieuDe: "Tiêu đề nhà đầu tư", moTa: "Mô tả" });
const luu = (pageKey: string, contentKey: string, contentValue: string) => saveSiteContentAction({ pageKey, contentKey, contentValue });

describe("[SCN] lưu nội dung JSON của trang hợp tác", () => {
  beforeEach(() => {
    m.session = { user: { id: "u1" } };
    m.coQuyen = true;
    m.thuTu = [];
    for (const f of [m.upsert, m.deleteMany, m.revalidatePath]) f.mockReset();
    m.upsert.mockResolvedValue({});
    m.deleteMany.mockResolvedValue({ count: 1 });
  });

  it("[SCN-01] JSON ĐÚNG schema ⇒ lưu (upsert theo pageKey+contentKey, giữ nguyên chuỗi), làm mới đúng đường /nha-dau-tu", async () => {
    expect(await luu("nha-dau-tu", "hero", HERO_NDT)).toEqual({ ok: true });
    expect(m.upsert).toHaveBeenCalledTimes(1);
    const a = m.upsert.mock.calls[0]![0];
    expect(a.where).toEqual({ pageKey_contentKey: { pageKey: "nha-dau-tu", contentKey: "hero" } });
    expect(a.create.contentValue).toBe(HERO_NDT);
    expect(m.revalidatePath).toHaveBeenCalledWith("/nha-dau-tu");
    expect((await luu("nha-dau-tu", "trao-doi", JSON.stringify({ tieuDe: "Trao đổi" }))).ok).toBe(true);
  });

  it.each([
    ["bản chạy /nhuong-quyen (JSON đúng schema)", "nhuong-quyen", "hero"],
    ["nháp nhượng quyền", "nhuong-quyen-nhap", "trang"],
    ["lịch sử nhượng quyền", "nhuong-quyen-ls", "trang"],
  ])("[SCN-09] %s — trang có LUỒNG DUYỆT riêng ⇒ cửa ghi thô TỪ CHỐI, không ghi, không xoá, không làm mới", async (_ten, pageKey, contentKey) => {
    expect((await luu(pageKey, contentKey, HERO)).ok).toBe(false);
    expect((await luu(pageKey, contentKey, "")).ok).toBe(false);
    expect(m.upsert).not.toHaveBeenCalled();
    expect(m.deleteMany).not.toHaveBeenCalled();
    expect(m.revalidatePath).not.toHaveBeenCalled();
  });

  it.each([
    ["JSON hỏng", "nhuong-quyen", "hero", "{không phải json"],
    ["thiếu trường bắt buộc (tieuDe)", "nhuong-quyen", "hero", JSON.stringify({ moTa: "x" })],
    ["trường lạ (strict)", "nhuong-quyen", "hero", JSON.stringify({ tieuDe: "x", chen: 1 })],
    ["liên kết javascript:", "nhuong-quyen", "hero", JSON.stringify({ tieuDe: "x", nutChinh: { nhan: "a", href: "javascript:alert(1)" } })],
    ["liên kết //host", "nhuong-quyen", "hero", JSON.stringify({ tieuDe: "x", nutChinh: { nhan: "a", href: "//evil.example" } })],
    ["bảng phí: số giá trị ≠ số gói", "nhuong-quyen", "phi", JSON.stringify({ tieuDe: "Phí", goi: [{ ten: "A" }, { ten: "B" }], dong: [{ nhan: "Phí", giaTri: ["1"] }] })],
    ["bảng tỉnh: số ô ≠ số cột", "nhuong-quyen", "so-lieu-tinh", JSON.stringify({ tieuDe: "T", cot: ["A", "B"], dong: [["1"]] })],
    ["chỉ số: trạng thái lạ", "nha-dau-tu", "chi-so", JSON.stringify({ tieuDe: "C", dong: [{ chiSo: "X", trangThai: "dung-roi" }] })],
  ])("[SCN-02] %s ⇒ TỪ CHỐI lưu, KHÔNG ghi DB, KHÔNG làm mới", async (_ten, pageKey, contentKey, giaTri) => {
    const r = await luu(pageKey, contentKey, giaTri);
    expect(r.ok).toBe(false);
    expect(r.error).toBeTruthy();
    expect(m.upsert).not.toHaveBeenCalled();
    expect(m.revalidatePath).not.toHaveBeenCalled();
  });

  it("[SCN-03] khoá mục lạ của trang hợp tác bị từ chối (không cho rác vào SitePageContent); mục hợp lệ của trang KHÁC không lọt sang", async () => {
    expect((await luu("nha-dau-tu", "khong-co", HERO_NDT)).ok).toBe(false);
    expect((await luu("nha-dau-tu", "phi", "{}")).ok).toBe(false); // `phi` chỉ thuộc nhượng quyền
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it("[SCN-04] để TRỐNG ⇒ xoá mục (ẩn khỏi trang), vẫn cho phép", async () => {
    expect(await luu("nha-dau-tu", "hero", "   ")).toEqual({ ok: true });
    expect(m.deleteMany).toHaveBeenCalledWith({ where: { pageKey: "nha-dau-tu", contentKey: "hero" } });
    expect(m.upsert).not.toHaveBeenCalled();
  });

  it("[SCN-05] auth() rồi can() ĐỨNG ĐẦU: chưa đăng nhập hoặc thiếu quyền ⇒ từ chối, không ghi", async () => {
    m.session = null;
    expect((await luu("nhuong-quyen", "hero", HERO)).ok).toBe(false);
    m.session = { user: { id: "u1" } };
    m.coQuyen = false;
    expect((await luu("nhuong-quyen", "hero", HERO)).ok).toBe(false);
    expect(m.upsert).not.toHaveBeenCalled();
    expect(m.thuTu.slice(0, 2)).toEqual(["auth", "auth"]); // lượt đầu dừng ở auth; lượt hai qua auth rồi mới tới can
    expect(m.thuTu).toContain("can");
  });

  it("[SCN-06] trang cũ KHÔNG bị ảnh hưởng: ô thường của /tuyen-dung vẫn lưu chuỗi tự do, không bị đòi JSON", async () => {
    expect(await luu("tuyen-dung", "hero-title", "Tiêu đề thường, không phải JSON")).toEqual({ ok: true });
    expect(m.upsert).toHaveBeenCalledTimes(1);
    expect(m.revalidatePath).toHaveBeenCalledWith("/tuyen-dung");
  });

  it.each([
    ["contentValue là số", { pageKey: "nhuong-quyen", contentKey: "hero", contentValue: 123 }],
    ["contentValue là object", { pageKey: "nhuong-quyen", contentKey: "hero", contentValue: { tieuDe: "x" } }],
    ["contentValue là null", { pageKey: "nhuong-quyen", contentKey: "hero", contentValue: null }],
    ["thiếu contentValue", { pageKey: "nhuong-quyen", contentKey: "hero" }],
    ["pageKey là mảng", { pageKey: ["nhuong-quyen"], contentKey: "hero", contentValue: "{}" }],
    ["input là null", null],
    ["input là chuỗi", "nhuong-quyen"],
    ["contentValue quá dài", { pageKey: "nhuong-quyen", contentKey: "hero", contentValue: "x".repeat(400_001) }],
  ])("[SCN-07] phong bì sai: %s ⇒ TỪ CHỐI (không ném, không ghi, không làm mới) — kiểm SAU auth/quyền, TRƯỚC khi đọc thuộc tính", async (_ten, input) => {
    const r = await saveSiteContentAction(input as never);
    expect(r).toEqual({ ok: false, error: "Dữ liệu gửi lên không hợp lệ" });
    expect(m.upsert).not.toHaveBeenCalled();
    expect(m.deleteMany).not.toHaveBeenCalled();
    expect(m.revalidatePath).not.toHaveBeenCalled();
  });

  it("[SCN-08] thứ tự cổng: input hỏng NHƯNG chưa đăng nhập ⇒ báo «Chưa đăng nhập» (auth đứng trước phong bì); thiếu quyền ⇒ «Không có quyền»", async () => {
    m.session = null;
    expect(await saveSiteContentAction(null as never)).toEqual({ ok: false, error: "Chưa đăng nhập" });
    m.session = { user: { id: "u1" } };
    m.coQuyen = false;
    expect(await saveSiteContentAction({ contentValue: 5 } as never)).toEqual({ ok: false, error: "Không có quyền" });
  });

  it("[SCN-09] KHÔNG đi vòng luồng duyệt: pageKey của hero / ảnh public / kiểm ảnh nghi / khoá lạ ⇒ từ chối, KHÔNG ghi, KHÔNG xoá", async () => {
    const { PUB_HERO_PAGE_KEY, PUB_HERO_NHAP_PAGE_KEY, PUB_HERO_LS_PAGE_KEY } = await import("@/lib/pub-anh/hero-thuan");
    const { PUB_ANH_PAGE_KEY } = await import("@/lib/pub-anh/ghi-de-thuan");
    const { PUB_ANH_NHAP_PAGE_KEY, PUB_ANH_LS_PAGE_KEY } = await import("@/lib/pub-anh/nhap-thuan");
    const { PUB_ANH_VT_PAGE_KEY, PUB_ANH_VT_NHAP_PAGE_KEY } = await import("@/lib/pub-anh/vi-tri-thuan");
    const { PUB_ANH_TEP_NHAP_PAGE_KEY } = await import("@/lib/pub-anh/tep-nhap-thuan");
    const { KIEM_TOAN_ANH_NGHI_PAGE_KEY } = await import("@/lib/pub-anh/anh-nghi");
    const cam = [
      PUB_HERO_PAGE_KEY, PUB_HERO_NHAP_PAGE_KEY, PUB_HERO_LS_PAGE_KEY, PUB_ANH_PAGE_KEY, PUB_ANH_NHAP_PAGE_KEY, PUB_ANH_LS_PAGE_KEY,
      PUB_ANH_VT_PAGE_KEY, PUB_ANH_VT_NHAP_PAGE_KEY, PUB_ANH_TEP_NHAP_PAGE_KEY, KIEM_TOAN_ANH_NGHI_PAGE_KEY, "trang-la", "HOME", "home/",
    ];
    expect(new Set(cam).size).toBe(cam.length);
    for (const pageKey of cam) {
      for (const v of ['{"x":1}', ""]) {
        const r = await luu(pageKey, "hero-trang-chu", v);
        expect(r.ok, `${pageKey} «${v}»`).toBe(false);
      }
    }
    expect(m.upsert).not.toHaveBeenCalled();
    expect(m.deleteMany).not.toHaveBeenCalled();
    expect(m.revalidatePath).not.toHaveBeenCalled();
  });

  it("[SCN-10] trang được phép nhưng ô LẠ ⇒ từ chối; đúng ô của màn này ⇒ vẫn lưu (đối chứng dương)", async () => {
    expect(await luu("home", "hero-trang-chu", "x")).toEqual({ ok: false, error: "Mục «hero-trang-chu» không có trong trang này" });
    expect(m.upsert).not.toHaveBeenCalled();
    expect(await luu("home", "hero-title", "Tiêu đề")).toEqual({ ok: true });
    expect(m.upsert).toHaveBeenCalledTimes(1);
  });
});
