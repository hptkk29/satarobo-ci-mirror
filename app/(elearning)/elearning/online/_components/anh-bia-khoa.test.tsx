/**
 * [ONL-ABK-*] Ô «Ảnh bìa» của khoá Online (Owner 22/12/2026): tải tệp lên route → lưu khoá qua action; gỡ ảnh = lưu `null`.
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AnhBiaKhoa } from "./anh-bia-khoa";

const h = vi.hoisted(() => ({
  dat: vi.fn(async (_: unknown) => ({ ok: true as const, data: { coverImageKey: null } })),
  refresh: vi.fn(),
  loi: vi.fn(),
  xong: vi.fn(),
}));
vi.mock("../_actions", () => ({ datAnhBiaAction: h.dat }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock("sonner", () => ({ toast: { success: h.xong, error: h.loi } }));
vi.mock("next/image", () => ({ default: (p: { src: string; alt: string }) => <span data-testid="anh" data-src={p.src} aria-label={p.alt} /> }));

const fetchGia = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchGia);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const chonTep = (tep: File) => fireEvent.change(screen.getByLabelText("Chọn ảnh bìa"), { target: { files: [tep] } });

describe("[ONL-ABK] ô ảnh bìa", () => {
  it("[ONL-ABK-01] chưa có ảnh ⇒ khung giữ chỗ + «Tải ảnh lên», không có «Gỡ ảnh»", () => {
    render(<AnhBiaKhoa courseId="khoa1" urlHienTai={null} tenKhoa="RoboSim R1" />);
    expect(screen.getByText("Chưa có ảnh bìa")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tải ảnh lên" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gỡ ảnh" })).toBeNull();
  });

  it("[ONL-ABK-02] chọn ảnh ⇒ POST multipart (c + file) tới route, rồi lưu ĐÚNG khoá route trả qua action", async () => {
    fetchGia.mockResolvedValue({ json: async () => ({ ok: true, data: { key: "onl/anh-bia/khoa1/k.png", url: "https://cdn.example/k.png" } }) });
    render(<AnhBiaKhoa courseId="khoa1" urlHienTai={null} tenKhoa="RoboSim R1" />);
    chonTep(new File([new Uint8Array([0x89, 0x50])], "bia.png", { type: "image/png" }));
    await waitFor(() => expect(h.dat).toHaveBeenCalledWith({ courseId: "khoa1", coverImageKey: "onl/anh-bia/khoa1/k.png" }));
    const [url, init] = fetchGia.mock.calls[0] as [string, { method: string; body: FormData }];
    expect(url).toBe("/api/elearning/online/anh-bia");
    expect(init.method).toBe("POST");
    expect(init.body.get("c")).toBe("khoa1");
    expect((init.body.get("file") as File).name).toBe("bia.png");
    await waitFor(() => expect(h.refresh).toHaveBeenCalled());
  });

  it("[ONL-ABK-03] route báo lỗi ⇒ hiện lỗi, KHÔNG gọi action lưu", async () => {
    fetchGia.mockResolvedValue({ json: async () => ({ ok: false, error: { message: "Chỉ nhận ảnh JPG, PNG hoặc WebP" } }) });
    render(<AnhBiaKhoa courseId="khoa1" urlHienTai={null} tenKhoa="RoboSim R1" />);
    chonTep(new File([new Uint8Array([1])], "bia.png", { type: "image/png" }));
    await waitFor(() => expect(h.loi).toHaveBeenCalledWith("Chỉ nhận ảnh JPG, PNG hoặc WebP"));
    expect(h.dat).not.toHaveBeenCalled();
  });

  it("[ONL-ABK-04] tệp sai loại (SVG) hoặc > 5 MB ⇒ báo ngay, không gửi lên", () => {
    render(<AnhBiaKhoa courseId="khoa1" urlHienTai={null} tenKhoa="RoboSim R1" />);
    chonTep(new File(["<svg/>"], "a.svg", { type: "image/svg+xml" }));
    chonTep(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "to.png", { type: "image/png" }));
    expect(h.loi).toHaveBeenCalledTimes(2);
    expect(fetchGia).not.toHaveBeenCalled();
  });

  it("[ONL-ABK-05] đã có ảnh ⇒ hiện ảnh + «Đổi ảnh»; «Gỡ ảnh» lưu `null`", async () => {
    render(<AnhBiaKhoa courseId="khoa1" urlHienTai="https://cdn.example/k.png" tenKhoa="RoboSim R1" />);
    expect(screen.getByTestId("anh").getAttribute("data-src")).toBe("https://cdn.example/k.png");
    expect(screen.getByRole("button", { name: "Đổi ảnh" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Gỡ ảnh" }));
    await waitFor(() => expect(h.dat).toHaveBeenCalledWith({ courseId: "khoa1", coverImageKey: null }));
  });

  it("[ONL-ABK-06] hai nút nhìn rõ là nút (Owner 23/12 «hơi mờ»): Đổi ảnh nền đặc chính, Gỡ ảnh viền đỏ đậm + nền đỏ nhạt", () => {
    render(<AnhBiaKhoa courseId="khoa1" urlHienTai="https://cdn.example/k.png" tenKhoa="RoboSim R1" />);
    const doi = screen.getByRole("button", { name: "Đổi ảnh" }).className.split(/\s+/);
    const go = screen.getByRole("button", { name: "Gỡ ảnh" }).className.split(/\s+/);
    expect(doi).toContain("bg-primary");
    expect(doi).not.toContain("bg-card");
    expect(go).toEqual(expect.arrayContaining(["border-state-danger", "bg-state-danger-soft"]));
    expect(go).not.toContain("bg-card");
    expect(go).not.toContain("border-state-danger/40");
  });
});
