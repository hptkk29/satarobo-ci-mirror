/**
 * [DNF-*] Form gửi đề nghị đào tạo (Figma 310:4130): nhãn + gợi ý theo thiết kế, gửi đúng payload, xoá ô sau khi gửi được, giữ nguyên + báo lỗi khi máy chủ từ chối.
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ gui: vi.fn(), refresh: vi.fn(), error: vi.fn(), ok: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: h.refresh }) }));
vi.mock("sonner", () => ({ toast: { error: h.error, success: h.ok } }));
vi.mock("../_actions", () => ({ guiDeNghiAction: h.gui }));

import { DeNghiForm } from "./de-nghi-form";

const QUY = [{ gia: "2026-Q4", nhan: "Q4/2026" }, { gia: "2027-Q1", nhan: "Q1/2027" }];
beforeEach(() => {
  h.gui.mockReset().mockResolvedValue({ ok: true, data: { code: "NC.2026.001" } });
  h.refresh.mockReset();
  h.error.mockReset();
  h.ok.mockReset();
});
afterEach(cleanup);

const dien = () => {
  fireEvent.change(screen.getByLabelText("Nhu cầu là gì"), { target: { value: "Cách nói chuyện với phụ huynh" } });
  fireEvent.change(screen.getByLabelText("Đối tượng cần đào tạo"), { target: { value: "Giáo viên CS2" } });
  fireEvent.change(screen.getByLabelText("Lý do"), { target: { value: "Có nhiều phụ huynh phàn nàn." } });
  fireEvent.change(screen.getByLabelText("Kết quả mong đợi"), { target: { value: "Có kịch bản trả lời chung." } });
};

describe("[DNF-01] bố cục theo Figma", () => {
  it("5 nhãn đúng thiết kế, gợi ý (placeholder) có, quý mặc định là quý đầu của danh sách", () => {
    render(<DeNghiForm quy={QUY} />);
    expect(screen.getByLabelText("Nhu cầu là gì").getAttribute("placeholder")).toMatch(/^Ví dụ: cách xử lý khi phụ huynh/);
    expect(screen.getByLabelText("Đối tượng cần đào tạo").getAttribute("placeholder")).toBe("Ví dụ: giáo viên dạy trial ở CS2");
    expect((screen.getByLabelText("Quý dự kiến") as HTMLSelectElement).value).toBe("2026-Q4");
    expect(screen.queryByLabelText("Bạn muốn được đào tạo về gì")).toBeNull(); // nhãn cũ không còn (đối chứng ÂM)
  });
});

describe("[DNF-02] gửi", () => {
  it("gửi đúng 5 trường (quý chọn từ danh sách), báo thành công, làm mới danh sách và xoá 4 ô chữ nhưng GIỮ quý đã chọn", async () => {
    render(<DeNghiForm quy={QUY} />);
    dien();
    fireEvent.change(screen.getByLabelText("Quý dự kiến"), { target: { value: "2027-Q1" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi đề nghị" }));
    await waitFor(() => expect(h.gui).toHaveBeenCalledTimes(1));
    expect(h.gui).toHaveBeenCalledWith({
      title: "Cách nói chuyện với phụ huynh",
      targetGroupText: "Giáo viên CS2",
      reason: "Có nhiều phụ huynh phàn nàn.",
      expectedOutcome: "Có kịch bản trả lời chung.",
      proposedQuarter: "2027-Q1",
    });
    await waitFor(() => expect(h.refresh).toHaveBeenCalled());
    expect((screen.getByLabelText("Nhu cầu là gì") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Lý do") as HTMLTextAreaElement).value).toBe("");
    expect((screen.getByLabelText("Quý dự kiến") as HTMLSelectElement).value).toBe("2027-Q1");
  });
  it("máy chủ từ chối ⇒ hiện lỗi (role=alert) + toast, KHÔNG xoá ô, KHÔNG làm mới", async () => {
    h.gui.mockResolvedValue({ ok: false, error: { message: "Quý không hợp lệ" } });
    render(<DeNghiForm quy={QUY} />);
    dien();
    fireEvent.click(screen.getByRole("button", { name: "Gửi đề nghị" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Quý không hợp lệ"));
    expect(h.error).toHaveBeenCalledWith("Quý không hợp lệ");
    expect(h.refresh).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Nhu cầu là gì") as HTMLInputElement).value).toBe("Cách nói chuyện với phụ huynh");
  });
});
