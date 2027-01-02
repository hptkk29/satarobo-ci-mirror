// @vitest-environment jsdom
/** [HSC-*] «Hồ sơ gia đình» cho phụ huynh CHƯA có bé (Owner 28/12/2026). Dữ liệu giả. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }), usePathname: () => "/portal/ho-so" }));
vi.mock("@/app/(portal)/portal/ho-so/actions", () => ({ updateParentProfile: vi.fn(), changeParentPassword: vi.fn(), requestParentPhoneChangeOtp: vi.fn(), confirmParentPhoneChangeAction: vi.fn() }));
vi.mock("@/app/(portal)/portal/ho-so/google-actions", () => ({ batDauLienKetGoogleAction: vi.fn(), goLienKetGoogleAction: vi.fn() }));
vi.mock("@/components/portal/child-detail-link", () => ({ ChildDetailLink: () => null }));
vi.mock("@/components/portal/anh-dai-dien-con", () => ({ AnhDaiDienCon: () => null }));
vi.mock("@/components/portal/use-set-active-site", () => ({ useSetActiveSite: () => ({ pending: false, switchTo: vi.fn() }) }));
vi.mock("@/components/chat/use-chat-unread", () => ({ useChatUnread: () => 0 }));
vi.mock("@/lib/auth/logout-client", () => ({ logoutToGate: () => undefined }));
vi.mock("@/components/portal/appearance-provider", () => ({ usePortalAppearance: () => ({ isDark: false, setTheme: () => undefined, mounted: true }) }));
vi.mock("@/components/public/dai-link-phap-ly", () => ({ DaiLinkPhapLy: () => null }));

import type { ParentProfile } from "@/lib/portal/parent-profile";
import { HoSoPhuHuynh } from "./ho-so-phu-huynh";
import { SrShell } from "./sr-shell";

const CON: ParentProfile["children"][number] = {
  id: "c1", name: "Bé Giả", initials: "BG", className: null, studentCode: null, courseName: null, classCode: null, centerName: null, school: null, grade: null, active: true, mediaConsent: false, avatarUrl: null,
};
const hoSo = (coCon: boolean, phone: string | null): ParentProfile => ({
  name: "Phụ Huynh Giả", email: "", phone, address: null, phuongXa: null, thanhPho: null, parent2Name: null, parent2Phone: null,
  children: coCon ? [CON] : [], quyDinh: { ap: false, daDongY: false, luc: null },
});
const XM = "/portal/hoan-tat-ho-so/xac-minh";
const hrefs = () => screen.queryAllByRole("link").map((a) => a.getAttribute("href"));
const nut = (ten: string) => screen.queryByRole("button", { name: ten });
afterEach(cleanup);

describe("[HSC-01] chưa có bé", () => {
  it("vào bằng Google, chưa có số ⇒ «Xác minh số»; 🔴 không «Đổi số» (lộ số đã có tài khoản), không đổi mật khẩu, không link tới trang chưa mở được", () => {
    render(<HoSoPhuHuynh profile={hoSo(false, null)} google={{ daLienKet: true, coMatKhau: false }} duongXacMinh={XM} />);
    expect(hrefs().filter((h) => h?.startsWith("/"))).toEqual([XM]);
    expect(nut("Đổi số")).toBeNull();
    expect(nut("Đổi mật khẩu")).toBeNull();
    expect(screen.queryByText(/Phụ huynh thứ hai/)).toBeNull();
    expect(screen.queryByText("Google")).not.toBeNull();
    expect(nut("Lưu")).not.toBeNull();
  });
  it("có số + mật khẩu ⇒ liên kết Google và đổi mật khẩu được; 🔴 vẫn không «Đổi số»", () => {
    render(<HoSoPhuHuynh profile={hoSo(false, "84900000001")} google={{ daLienKet: false, coMatKhau: true }} />);
    expect(nut("Liên kết Google")).not.toBeNull();
    expect(nut("Đổi mật khẩu")).not.toBeNull();
    expect(nut("Đổi số")).toBeNull();
    expect(hrefs().filter((h) => h?.startsWith("/"))).toEqual([]);
  });
});

describe("[HSC-02] đối chứng: có bé ⇒ như cũ", () => {
  it("đủ hướng dẫn, đổi số, đổi mật khẩu, phụ huynh thứ hai, mã thoát; cờ Google tắt ⇒ không có mục Google", () => {
    render(<HoSoPhuHuynh profile={hoSo(true, "84900000001")} />);
    expect(hrefs()).toEqual(expect.arrayContaining(["/portal/huong-dan", "/portal/hoc-sinh/ma"]));
    expect(nut("Đổi số")).not.toBeNull();
    expect(nut("Đổi mật khẩu")).not.toBeNull();
    expect(screen.queryByText(/Phụ huynh thứ hai/)).not.toBeNull();
    expect(screen.queryByText("Google")).toBeNull();
  });
});

describe("[HSC-04] hiển thị (Owner 28/12/2026)", () => {
  it.each([[false, "chưa có bé"], [true, "có bé"]])("số dạng 0…, không 84…; không mã gia đình (có con=%s)", (coCon) => {
    const { container } = render(<HoSoPhuHuynh profile={{ ...hoSo(coCon, "84900000001"), parent2Phone: "84900000002" }} />);
    expect(screen.queryByText("0900000001")).not.toBeNull();
    expect(container.textContent).not.toMatch(/84900000001|mã gia đình|SATAFAM/i);
    const soHai = [...container.querySelectorAll("input")].map((o) => o.value).filter((v) => /0000000\d/.test(v));
    expect(soHai).toEqual(coCon ? ["0900000002"] : []);
  });
  it("chưa có số ⇒ «chưa có», không in null/undefined", () => {
    render(<HoSoPhuHuynh profile={hoSo(false, null)} />);
    expect(screen.queryByText("— chưa có —")).not.toBeNull();
  });
});

describe("[HSC-03] menu và cổng cùng MỘT điều kiện", () => {
  const doc = (f: string) => readFileSync(resolve(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
  it("layout: cờ Google ∧ cổng mới ∧ PARENT ⇒ mở đoạn `ho-so` và truyền `coHoSo` xuống tận SrShell", () => {
    const layout = doc("app/(portal)/portal/layout.tsx");
    expect(layout).toContain('const coHoSo = isPhDangNhapGoogleEnabled() && isPortalV2Enabled() && session.user.role === "PARENT";');
    expect(layout).toContain('...(coHoSo ? ["ho-so"] : [])];');
    expect(layout.match(/coHoSo=\{coHoSo\}/g) ?? []).toHaveLength(1);
    const v2 = doc("components/portal/v2-shell.tsx");
    expect(v2.match(/coHoSo=\{coHoSo\}/g) ?? []).toHaveLength(1);
    expect(v2).toMatch(/\n {2}coHoSo: boolean;/); // bắt buộc, không mặc định (luật 11)
  });
  it.each([[true, true], [false, false]])("vỏ chưa có bé, coHoSo=%s ⇒ mục «Hồ sơ gia đình» hiện=%s; không kéo theo mục học tập", (coHoSo, hien) => {
    render(
      <SrShell coHoSo={coHoSo} soKhuyenMaiMoi={0} quyDinhNgay={null} userId="u1" parentName="Phụ huynh" notifCount={0} coGioiThieu={false} coTuSach={false} coSucKhoe={false} coBaiTap={false} coDisc coHocTap={false}>
        <p>nội dung</p>
      </SrShell>,
    );
    const menu = within(screen.getByRole("complementary", { name: "Menu cổng phụ huynh" }));
    const muc = menu.queryAllByRole("link").map((a) => a.getAttribute("href"));
    expect(muc.includes("/portal/ho-so")).toBe(hien);
    expect(muc).not.toContain("/portal/hoc-phi");
  });
});
