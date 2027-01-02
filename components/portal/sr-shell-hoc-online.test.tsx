// @vitest-environment jsdom
/**
 * [HOCON-NAV-*] — mục «Học online» của vỏ Cổng phụ huynh (W8, 03/12/2026): hiện CHỈ khi cờ Online bật ∧ đã có bé.
 * Cờ tắt ⇒ route `/portal/hoc-online` 404, nên menu không được vẽ link chết (luật 12).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/portal",
  useRouter: () => ({ push: () => undefined, refresh: () => undefined }),
}));
vi.mock("@/components/chat/use-chat-unread", () => ({ useChatUnread: (_id: string, n: number) => n }));
vi.mock("@/lib/auth/logout-client", () => ({ logoutToGate: () => undefined }));
vi.mock("@/components/portal/use-set-active-site", () => ({ useSetActiveSite: () => ({ pending: false, switchTo: () => undefined }) }));
vi.mock("@/components/portal/appearance-provider", () => ({
  usePortalAppearance: () => ({ isDark: false, setTheme: () => undefined, mounted: true }),
}));
vi.mock("@/components/public/dai-link-phap-ly", () => ({ DaiLinkPhapLy: () => null }));

import { SrShell } from "@/components/portal/sr-shell";

afterEach(cleanup);

const hrefs = (c: HTMLElement) => [...c.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "");
const dung = (o: { coHocOnline?: boolean; coHocTap?: boolean }) =>
  render(
    <SrShell coHoSo={false} soKhuyenMaiMoi={0} quyDinhNgay={null} userId="u1" parentName="Phụ huynh" notifCount={0} coGioiThieu={false} coTuSach={false} coSucKhoe={false} coBaiTap={false} coHocTap={o.coHocTap ?? true} coHocOnline={o.coHocOnline}>
      <p>nội dung</p>
    </SrShell>,
  );

describe("[HOCON-NAV-01] mục «Học online»", () => {
  it("cờ bật ∧ có bé ⇒ có liên kết /portal/hoc-online", () => {
    expect(hrefs(dung({ coHocOnline: true }).container)).toContain("/portal/hoc-online");
  });
  it("cờ tắt (hoặc quên truyền) ⇒ KHÔNG có liên kết", () => {
    expect(hrefs(dung({ coHocOnline: false }).container).some((h) => h.startsWith("/portal/hoc-online"))).toBe(false);
    cleanup();
    expect(hrefs(dung({}).container).some((h) => h.startsWith("/portal/hoc-online"))).toBe(false);
  });
  it("chưa có bé nào ⇒ KHÔNG có liên kết dù cờ bật (trang chỉ là thông báo «chưa liên kết»)", () => {
    expect(hrefs(dung({ coHocOnline: true, coHocTap: false }).container).some((h) => h.startsWith("/portal/hoc-online"))).toBe(false);
  });
});
