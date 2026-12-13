/**
 * [TBL-*] Danh sách thông báo khu học tập (Figma 310:3548 / 310:3915): nhóm ngày, hàng chưa đọc, mở mục ⇒ đọc + chuyển trang (hoàn nguyên khi lỗi), rỗng.
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const h = vi.hoisted(() => ({ push: vi.fn(), error: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push, refresh: () => undefined }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("sonner", () => ({ toast: { error: h.error, success: () => undefined } }));

import { DanhSachThongBao } from "./danh-sach-thong-bao";
import type { NotificationItem } from "@/lib/notifications/service";

const hn = new Date().toISOString();
const cu = "2026-11-02T03:00:00.000Z";
const mk = (o: Partial<NotificationItem>): NotificationItem => ({
  id: "n1", title: "T", body: "B", href: null, groupKey: "system", groupLabel: "Hệ thống", priority: 2, aggregateCount: 1, readAt: null, seenAt: null, createdAt: hn, ...o,
});

beforeEach(() => {
  h.push.mockReset();
  h.error.mockReset();
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({}) })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("[TBL-01] bố cục", () => {
  it("«Hôm nay» và «Trước đó» là hai vùng; chưa đọc có chấm + nền nổi, đã đọc thì không", () => {
    render(
      <DanhSachThongBao
        chiChuaDoc={false}
        initialCursor={null}
        initialItems={[mk({ id: "a", title: "Mới" }), mk({ id: "b", title: "Cũ chưa đọc", createdAt: cu }), mk({ id: "c", title: "Cũ đã đọc", createdAt: cu, readAt: cu })]}
      />,
    );
    expect(within(screen.getByRole("region", { name: "Hôm nay" })).getByText("Mới")).toBeTruthy();
    const truoc = within(screen.getByRole("region", { name: "Trước đó" }));
    expect(truoc.getByText("Cũ chưa đọc")).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "Chưa đọc" })).toHaveLength(2); // a + b; c đã đọc không có chấm (đối chứng ÂM)
    expect(truoc.getByText("Cũ đã đọc").closest("button")?.hasAttribute("data-chua-doc")).toBe(false);
    expect(truoc.getByText("Cũ chưa đọc").closest("button")?.getAttribute("data-chua-doc")).toBe("true");
  });
  it("rỗng: tab «Chưa đọc» nói «Hết thông báo chưa đọc», tab «Tất cả» nói khác", () => {
    const { unmount } = render(<DanhSachThongBao chiChuaDoc initialCursor={null} initialItems={[]} />);
    expect(screen.getByText("Hết thông báo chưa đọc")).toBeTruthy();
    unmount();
    render(<DanhSachThongBao chiChuaDoc={false} initialCursor={null} initialItems={[]} />);
    expect(screen.queryByText("Hết thông báo chưa đọc")).toBeNull();
    expect(screen.getByText("Chưa có thông báo nào")).toBeTruthy();
  });
});

describe("[TBL-02] mở mục", () => {
  it("ghi đã đọc rồi chuyển tới đường e-learning; href ngoài khu ⇒ không chuyển, hiện chữ chú thích", async () => {
    render(<DanhSachThongBao chiChuaDoc={false} initialCursor={null} initialItems={[mk({ id: "a", title: "Có đích", href: "/elearning/hoc/e1" }), mk({ id: "b", title: "Đích admin", href: "/classes/9" })]} />);
    fireEvent.click(screen.getByText("Có đích"));
    await waitFor(() => expect(h.push).toHaveBeenCalledWith("/elearning/hoc/e1"));
    const call = (fetch as unknown as { mock: { calls: [string, { body: string }][] } }).mock.calls[0]!;
    expect(JSON.parse(call[1].body)).toEqual({ action: "read", id: "a" });
    expect(screen.getByText("Xem chi tiết trên trang quản trị")).toBeTruthy();
    h.push.mockReset();
    fireEvent.click(screen.getByText("Đích admin"));
    await waitFor(() => expect((fetch as unknown as { mock: { calls: unknown[] } }).mock.calls.length).toBe(2));
    expect(h.push).not.toHaveBeenCalled();
  });
  it("ghi hỏng ⇒ HOÀN NGUYÊN chấm chưa đọc + báo lỗi + KHÔNG chuyển trang", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, json: async () => ({}) })));
    render(<DanhSachThongBao chiChuaDoc={false} initialCursor={null} initialItems={[mk({ id: "a", title: "X", href: "/elearning/hoc/e1" })]} />);
    fireEvent.click(screen.getByText("X"));
    await waitFor(() => expect(h.error).toHaveBeenCalled());
    expect(screen.getAllByRole("img", { name: "Chưa đọc" })).toHaveLength(1);
    expect(h.push).not.toHaveBeenCalled();
  });
});

describe("[TBL-03] tải thêm", () => {
  it("có cursor ⇒ nút «Tải thêm», gọi API kèm cursor và nối mục mới; hết cursor ⇒ nút biến mất", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ items: [mk({ id: "z", title: "Trang 2" })], nextCursor: null }) })));
    render(<DanhSachThongBao chiChuaDoc={false} initialCursor="c1" initialItems={[mk({ id: "a", title: "Trang 1" })]} />);
    fireEvent.click(screen.getByRole("button", { name: "Tải thêm" }));
    await waitFor(() => expect(screen.getByText("Trang 2")).toBeTruthy());
    expect((fetch as unknown as { mock: { calls: string[][] } }).mock.calls[0]![0]).toContain("cursor=c1");
    expect(screen.queryByRole("button", { name: "Tải thêm" })).toBeNull();
  });
});
