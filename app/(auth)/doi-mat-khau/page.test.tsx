// @vitest-environment node
/**
 * [FA-W5-DMK-PAGE] Đích sau khi PH đổi mật khẩu (M2): đi qua «Hồ sơ gia đình» rồi mới tới đích cuối (`tiep`). Mock `@/lib/auth`, `@/lib/db`. Dữ liệu giả.
 *  • PH + cờ V2: đích ngay sau đổi = `/portal/gia-dinh?tiep=<đích cuối đã lọc>`; callbackUrl độc ⇒ đích cuối là kho quà.
 *  • Đích đã là bước hồ sơ ⇒ không bọc lần nữa.
 *  • DB không còn buộc đổi: đi THẲNG đích cuối (không ép qua hồ sơ).
 *  • Cờ tắt / nhân sự: hành vi cũ (không có `/portal/gia-dinh`).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ co: { bat: true, v3: undefined as string | undefined }, auth: vi.fn(), findUnique: vi.fn() }));
class Chuyen extends Error {
  constructor(public dich: string) {
    super(dich);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (d: string) => {
    throw new Chuyen(d);
  },
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/lib/auth", () => ({ auth: h.auth }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: h.findUnique } } }));
vi.mock("@/lib/flags", () => ({ isGocGiaDinhV2Enabled: () => h.co.bat, danhSachRouteV3: () => h.co.v3 }));
vi.mock("@/components/public/v3/trang/xac-thuc-v3", () => ({ DoiMatKhauV3: () => null }));
vi.mock("@/components/public/xac-thuc/khung-xac-thuc", () => ({ KhungXacThuc: () => null }));
vi.mock("@/components/public/xac-thuc/tranh-dangnhap", () => ({ TranhDangNhap: () => null }));
vi.mock("./change-form", () => ({ ChangePasswordForm: () => null }));

import ForceChangePasswordPage from "./page";

const sp = (callbackUrl?: string) => Promise.resolve(callbackUrl === undefined ? {} : { callbackUrl });
const dichForm = async (cb?: string) => {
  const el = (await ForceChangePasswordPage({ searchParams: sp(cb) })) as { props: { children: { props: { dich?: string; bienThe?: string } } } };
  return el.props.children.props.dich;
};
const chuyenTu = async (cb?: string) => {
  try {
    await ForceChangePasswordPage({ searchParams: sp(cb) });
  } catch (e) {
    return (e as Chuyen).dich;
  }
  throw new Error("không chuyển hướng");
};

beforeEach(() => {
  h.co.bat = true;
  h.co.v3 = undefined;
  h.auth.mockReset();
  h.findUnique.mockReset();
  h.auth.mockResolvedValue({ user: { id: "u1", role: "PARENT", roles: ["PARENT"] } });
  h.findUnique.mockResolvedValue({ mustChangePassword: true });
});

describe("[FA-W5-DMK-PAGE-01] PH + cờ V2", () => {
  it("mặc định ⇒ hồ sơ gia đình, rồi kho quà", async () => {
    expect(await dichForm()).toBe("/portal/gia-dinh?tiep=%2Fportal%2Fqua-tang");
  });
  it("callbackUrl hợp lệ trong /portal ⇒ trở thành đích cuối", async () => {
    expect(await dichForm("/portal/disc?muc=thanh-vien")).toBe("/portal/gia-dinh?tiep=%2Fportal%2Fdisc%3Fmuc%3Dthanh-vien");
  });
  it.each(["https://evil.example", "//evil.example", "/admin", "/portal/../admin"])("callbackUrl độc %s ⇒ đích cuối là kho quà", async (d) => {
    expect(await dichForm(d)).toBe("/portal/gia-dinh?tiep=%2Fportal%2Fqua-tang");
  });
  it("callbackUrl đã là bước hồ sơ ⇒ không bọc lần nữa", async () => {
    expect(await dichForm("/portal/gia-dinh?tiep=/portal/disc")).toBe("/portal/gia-dinh?tiep=/portal/disc");
  });
  it("DB không còn buộc đổi (đã đổi ở thiết bị khác) ⇒ đi THẲNG đích cuối, không ép qua hồ sơ", async () => {
    h.findUnique.mockResolvedValue({ mustChangePassword: false });
    expect(await chuyenTu()).toBe("/portal/qua-tang");
  });
  it("claim còn `true` mà DB đã `false` ⇒ qua /dang-xuat mang ĐÍCH CUỐI (không phải bước hồ sơ)", async () => {
    h.findUnique.mockResolvedValue({ mustChangePassword: false });
    h.auth.mockResolvedValue({ user: { id: "u1", role: "PARENT", roles: ["PARENT"], mustChangePassword: true } });
    const d = await chuyenTu();
    expect(d.startsWith("/dang-xuat?")).toBe(true);
    expect(new URL(d, "http://x").searchParams.get("callbackUrl")).toBe("/portal/qua-tang");
  });
});

describe("[FA-W5-DMK-PAGE-02] hành vi cũ khi cờ tắt / nhân sự", () => {
  it("cờ tắt ⇒ PH nhận biến thể nhân sự, không có đích gia-dinh", async () => {
    h.co.bat = false;
    const el = (await ForceChangePasswordPage({ searchParams: sp("/portal/disc") })) as { props: unknown };
    expect(JSON.stringify(el.props)).not.toContain("gia-dinh");
  });
  it("DB không buộc đổi + cờ tắt ⇒ /dashboard như cũ", async () => {
    h.co.bat = false;
    h.findUnique.mockResolvedValue({ mustChangePassword: false });
    expect(await chuyenTu()).toBe("/dashboard");
  });
});

describe("[TK1-DMK-V3] Tài khoản PH Đợt 1 — khung V3 cho PH khi cờ route «dang-nhap» BẬT", () => {
  const goc = async () => (await ForceChangePasswordPage({ searchParams: sp() })) as { type: { name?: string }; props: { children: { props: Record<string, unknown> } } };

  it("PH + cờ V2 + «dang-nhap» ⇒ khung DoiMatKhauV3, biểu mẫu v3, CÙNG đích (hồ sơ gia đình rồi kho quà)", async () => {
    h.co.v3 = "trang-chu,dang-nhap";
    const el = await goc();
    expect(el.props.children.props).toMatchObject({ bienThe: "phu-huynh", v3: true, dich: "/portal/gia-dinh?tiep=%2Fportal%2Fqua-tang" });
  });

  it("cờ route vắng / không có «dang-nhap» ⇒ PH giữ màn cũ (không prop v3)", async () => {
    for (const v of [undefined, "trang-chu,kich-hoat"]) {
      h.co.v3 = v;
      const el = await goc();
      expect(el.props.children.props.v3, String(v)).toBeUndefined();
      expect(el.props.children.props.bienThe).toBe("phu-huynh");
    }
  });

  it("nhân sự + «dang-nhap» ⇒ vẫn khung V2 nhân sự (không v3, không phu-huynh)", async () => {
    h.co.v3 = "*";
    h.auth.mockResolvedValue({ user: { id: "u2", role: "SALES_CSM", roles: ["SALES_CSM"] } });
    const el = (await ForceChangePasswordPage({ searchParams: sp() })) as { props: { children: Array<{ props?: Record<string, unknown> }> } };
    expect(el.props.children.at(-1)?.props).toEqual({}); // <ChangePasswordForm /> nhân sự, không prop
    expect(JSON.stringify(el.props)).not.toContain("phu-huynh");
  });
});
