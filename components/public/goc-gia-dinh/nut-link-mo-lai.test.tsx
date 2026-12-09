// @vitest-environment jsdom
/** [GGD-MO-UI-*] Nút sao chép link mở lại quà. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NutLinkMoLai } from "./nut-link-mo-lai";

afterEach(cleanup);
const datClipboard = (writeText: (s: string) => Promise<void>) => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });

describe("[GGD-MO-UI-01]", () => {
  it("nói rõ ai mở được, không chứa hồ sơ của con, hạn; bấm thì chép link đầy đủ", async () => {
    const chep = vi.fn(async () => undefined);
    datClipboard(chep);
    render(<NutLinkMoLai duongDan="/goc-gia-dinh/qua/mo?t=abc" hanNgay={90} />);
    expect(screen.getByText(/Ai có link này đều mở được các tài liệu chung.*không chứa hồ sơ hay kết quả của con.*90 ngày/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sao chép link mở lại quà" }));
    expect(await screen.findByText(/Đã sao chép/)).toBeTruthy();
    expect(chep).toHaveBeenCalledWith(`${window.location.origin}/goc-gia-dinh/qua/mo?t=abc`);
  });
  it("máy chặn bộ nhớ tạm ⇒ hiện ô để chép tay, không báo đã chép", async () => {
    datClipboard(async () => {
      throw new Error("chan");
    });
    render(<NutLinkMoLai duongDan="/goc-gia-dinh/qua/mo?t=abc" hanNgay={90} />);
    fireEvent.click(screen.getByRole("button", { name: "Sao chép link mở lại quà" }));
    const o = (await screen.findByLabelText("Link mở lại quà")) as HTMLInputElement;
    expect(o.value).toContain("/goc-gia-dinh/qua/mo?t=abc");
    expect(screen.queryByText(/Đã sao chép/)).toBeNull();
  });
  it("[GGD-TB3-05] máy chặn sao chép ⇒ đưa thẳng tới ô chép tay (cuộn tới + tiêu điểm)", async () => {
    const goc = Element.prototype.scrollIntoView;
    const cuon = vi.fn(function (this: Element) {
      return this;
    });
    Element.prototype.scrollIntoView = cuon as unknown as Element["scrollIntoView"];
    try {
      datClipboard(async () => {
        throw new Error("chan");
      });
      render(<NutLinkMoLai duongDan="/goc-gia-dinh/qua/mo?t=abc" hanNgay={90} />);
      fireEvent.click(screen.getByRole("button", { name: "Sao chép link mở lại quà" }));
      const o = await screen.findByLabelText("Link mở lại quà");
      await waitFor(() => expect(document.activeElement).toBe(o));
      expect(cuon).toHaveBeenLastCalledWith({ block: "center" });
    } finally {
      Element.prototype.scrollIntoView = goc;
    }
  });
});
