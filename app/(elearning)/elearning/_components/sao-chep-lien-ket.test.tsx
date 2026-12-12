// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { SaoChepLienKet } from "./sao-chep-lien-ket";

const URL_XAC_MINH = "https://satarobo.vn/xac-thuc/abc123";

function datClipboard(writeText: (s: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("[SCLK] Sao chép đường dẫn xác minh", () => {
  it("[SCLK-01] bấm ⇒ chép ĐÚNG địa chỉ máy chủ truyền vào, rồi mới báo «Đã sao chép»", async () => {
    const ghi = vi.fn().mockResolvedValue(undefined);
    datClipboard(ghi);
    render(<SaoChepLienKet url={URL_XAC_MINH} />);
    expect(screen.getByRole("status").textContent).toBe("");
    fireEvent.click(
      screen.getByRole("button", { name: "Sao chép đường dẫn xác minh" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toMatch(/Đã sao chép/),
    );
    expect(ghi).toHaveBeenCalledTimes(1);
    expect(ghi).toHaveBeenCalledWith(URL_XAC_MINH);
  });

  it("[SCLK-02] 🔴 clipboard từ chối ⇒ nói LỖI, tuyệt đối không báo «Đã sao chép» (đối chứng dương: ca trên)", async () => {
    datClipboard(vi.fn().mockRejectedValue(new Error("NotAllowedError")));
    render(<SaoChepLienKet url={URL_XAC_MINH} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Sao chép đường dẫn xác minh" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toMatch(
        /Không sao chép được/,
      ),
    );
    expect(screen.getByRole("status").textContent).not.toMatch(/Đã sao chép/);
  });

  it("[SCLK-03] không có API clipboard ⇒ vẫn là lỗi nói rõ, không ném ngoại lệ ra ngoài", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    render(<SaoChepLienKet url={URL_XAC_MINH} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Sao chép đường dẫn xác minh" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toMatch(
        /Không sao chép được/,
      ),
    );
  });
});
