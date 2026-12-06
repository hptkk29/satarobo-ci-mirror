// @vitest-environment node
/**
 * [FA-W5-GD-PAGE] Trang `/portal/gia-dinh`: cờ tắt ⇒ 404 (không chạm phiên/DB); còn buộc đổi mật khẩu ⇒ về `/doi-mat-khau`; chưa đăng nhập ⇒ `/login`;
 * `tiep` chỉ nhận đích trong `/portal` (chống open-redirect) và không được là chính trang này. Mock `@/lib/auth`, `@/lib/db`. Dữ liệu giả.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  co: { bat: true },
  auth: vi.fn(),
  phaiDoi: vi.fn(async (_u: string) => false),
  hocSinh: vi.fn(async () => false),
  tuDien: vi.fn(async (_u: string) => ({ hoTen: "A", diaChi: "", vaiTro: null, daXacMinhSdt: false, daXacMinhEmail: false, daCoSo: false, con: [] })),
}));
class Chuyen extends Error {
  constructor(public kieu: string, public dich?: string) {
    super(kieu);
  }
}
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Chuyen("404");
  },
  redirect: (d: string) => {
    throw new Chuyen("redirect", d);
  },
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/lib/auth", () => ({ auth: h.auth }));
// N1 (L5-D): docPhienMienPhi kiểm phiên còn SỐNG qua checkSessionLiveness (DB) — các ca ở đây không phải ca đó, nên coi là sống.
vi.mock("@/lib/auth/live-session", () => ({ checkSessionLiveness: async () => ({ live: true }) }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/flags", () => ({ isGocGiaDinhV2Enabled: () => h.co.bat }));
vi.mock("@/lib/auth/phai-doi-mat-khau", () => ({ docPhaiDoiMatKhau: h.phaiDoi, duongDoiMatKhau: (d?: string) => (d ? `/doi-mat-khau?callbackUrl=${encodeURIComponent(d)}` : "/doi-mat-khau") }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: h.hocSinh }));
vi.mock("@/lib/portal/gia-dinh/tu-dien", () => ({ docTuDienGiaDinh: h.tuDien }));
vi.mock("./gia-dinh-form", () => ({ GiaDinhForm: () => null }));

import GiaDinhPage from "./page";

const sp = (tiep?: string | string[]) => Promise.resolve(tiep === undefined ? {} : { tiep });
const chay = async (tiep?: string | string[]) => {
  const el = (await GiaDinhPage({ searchParams: sp(tiep) })) as { props: { children: { props: { dich: string } } } };
  return el.props.children.props.dich;
};
const batLoi = async (f: () => Promise<unknown>) => {
  try {
    await f();
  } catch (e) {
    return e as Chuyen;
  }
  throw new Error("không có chuyển hướng");
};

beforeEach(() => {
  h.co.bat = true;
  for (const m of [h.auth, h.phaiDoi, h.hocSinh, h.tuDien]) m.mockClear();
  h.auth.mockResolvedValue({ user: { id: "u1", role: "PARENT", roles: ["PARENT"] } });
  h.phaiDoi.mockResolvedValue(false);
  h.hocSinh.mockResolvedValue(false);
});

describe("[FA-W5-GD-PAGE-01] cổng", () => {
  it("cờ tắt ⇒ 404 và không chạm phiên/dữ liệu", async () => {
    h.co.bat = false;
    expect((await batLoi(() => chay())).kieu).toBe("404");
    expect(h.auth).not.toHaveBeenCalled();
    expect(h.tuDien).not.toHaveBeenCalled();
  });
  it("chưa đăng nhập ⇒ /login", async () => {
    h.auth.mockResolvedValue(null);
    expect((await batLoi(() => chay())).dich).toBe("/login");
  });
  it("còn buộc đổi mật khẩu ⇒ về /doi-mat-khau, không đọc dữ liệu", async () => {
    h.phaiDoi.mockResolvedValue(true);
    expect((await batLoi(() => chay())).dich).toContain("/doi-mat-khau");
    expect(h.tuDien).not.toHaveBeenCalled();
  });
  it("chế độ học sinh ⇒ 404", async () => {
    h.hocSinh.mockResolvedValue(true);
    expect((await batLoi(() => chay())).kieu).toBe("404");
  });
});

describe("[FA-W5-GD-PAGE-02] đích `tiep`", () => {
  it("mặc định ⇒ kho quà", async () => expect(await chay()).toBe("/portal/qua-tang"));
  it("đích trong /portal được giữ (kèm query)", async () => expect(await chay("/portal/disc?muc=thanh-vien")).toBe("/portal/disc?muc=thanh-vien"));
  it.each(["https://evil.example/x", "//evil.example", "/admin", "/portal/../admin", "javascript:alert(1)", "\\\\evil.example"])("đích độc %s ⇒ kho quà", async (d) => {
    expect(await chay(d)).toBe("/portal/qua-tang");
  });
  it("`tiep` là chính trang này ⇒ kho quà (không vòng lặp)", async () => expect(await chay("/portal/gia-dinh")).toBe("/portal/qua-tang"));
  it("`tiep` dạng mảng (lặp tham số) ⇒ kho quà", async () => expect(await chay(["/portal/disc", "/portal/disc"])).toBe("/portal/qua-tang"));
});
