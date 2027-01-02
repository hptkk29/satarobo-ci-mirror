// @vitest-environment jsdom
// [DAN-ANH-*] Dán ảnh vào hộp "Đăng ảnh lớp" (02/01/2027).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ ctx: vi.fn(), gui: vi.fn(), loi: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { error: h.loi, success: vi.fn() } }));
vi.mock("@/app/(admin)/admin/media/actions", () => ({ getClassUploadContext: h.ctx, uploadSessionMediaAction: h.gui }));

import { UploadPhotoDialog } from "./upload-photo-dialog";

const CTX = { canUpload: true, canPublish: true, nonConsent: [], sessions: [{ id: "b1", label: "Buổi 1" }] };
const anh = (ten = "image.png", type = "image/png") => new File(["x"], ten, { type });
const dan = (files: File[]) => fireEvent.paste(document.body, { clipboardData: { files } });
const ky = () => vi.mocked(fetch).mock.calls.filter(([u]) => u === "/api/admin/upload-url").map(([, o]) => JSON.parse(String(o?.body)));

beforeEach(() => {
  vi.clearAllMocks();
  h.ctx.mockResolvedValue(CTX);
  h.gui.mockResolvedValue({ ok: true, count: 1, status: "PENDING" });
  let n = 0;
  vi.stubGlobal("fetch", vi.fn(async (u: string) =>
    u === "/api/admin/upload-url"
      ? { ok: true, json: async () => ({ uploadUrl: "https://r2/put", publicUrl: `https://r2/${++n}.png` }) }
      : { ok: true },
  ));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
async function mo() {
  render(<UploadPhotoDialog classId="l1" initialSessionId="b1" />);
  fireEvent.click(screen.getByRole("button", { name: "Đăng ảnh lớp" }));
  await screen.findByText("Chọn ảnh / video");
}

describe("[DAN-ANH] dán ảnh buổi học", () => {
  it("[DAN-ANH-01] Ctrl+V ⇒ ảnh vào lô rồi gửi duyệt được như ảnh chọn từ máy", async () => {
    await mo();
    dan([anh(), anh()]);
    await screen.findByText("Thêm ảnh (2/40)");
    expect(new Set(ky().map((k) => k.filename)).size).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "Gửi duyệt (2)" }));
    await waitFor(() => expect(h.gui).toHaveBeenCalledTimes(1));
    expect(h.gui.mock.calls[0]![0]).toMatchObject({ classId: "l1", classSessionId: "b1" });
    expect(h.gui.mock.calls[0]![0].files).toHaveLength(2);
  });
  it("[DAN-ANH-02] dán chữ ⇒ báo rõ, không tải gì", async () => {
    await mo();
    dan([]);
    expect(h.loi).toHaveBeenCalledWith(expect.stringContaining("Chưa có ảnh nào"));
    expect(ky()).toHaveLength(0);
  });
  it("[DAN-ANH-03] hộp đóng hoặc lớp không được đăng ⇒ dán không tải gì", async () => {
    render(<UploadPhotoDialog classId="l1" />);
    dan([anh()]);
    h.ctx.mockResolvedValue({ ...CTX, canUpload: false });
    fireEvent.click(screen.getByRole("button", { name: "Đăng ảnh lớp" }));
    await screen.findByText(/không phụ trách lớp này/);
    dan([anh()]);
    expect(ky()).toHaveLength(0);
  });
  it("[DAN-ANH-04] nút “Dán ảnh” đọc bộ nhớ tạm; bị chặn quyền thì chỉ đường khác", async () => {
    const read = vi.fn().mockResolvedValueOnce([{ types: ["text/html", "image/png"], getType: async (t: string) => new Blob(["x"], { type: t }) }]).mockRejectedValueOnce(new Error("denied"));
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { clipboard: { read } }));
    await mo();
    fireEvent.click(screen.getByRole("button", { name: "Dán ảnh" }));
    await screen.findByText("Thêm ảnh (1/40)");
    fireEvent.click(screen.getByRole("button", { name: "Dán ảnh" }));
    await waitFor(() => expect(h.loi).toHaveBeenCalledWith(expect.stringContaining("Ctrl+V")));
  });
});
