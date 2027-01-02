// @vitest-environment jsdom
/** [SG-UI-BE] Màn của bé khi máy đang khoá: làm tiếp đúng chỗ sau khi tải lại, nộp xong không thấy điểm, báo PIN sai đúng một chỗ. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { ManBe } from "./man-be";

const DE = { boDe: "TH", cauDan: "Chọn mức đúng với con", cauMoiMan: 1, thang: [{ gia: 1, nhan: "Ít" }, { gia: 2, nhan: "Nhiều" }], cau: [{ viTri: 0, noiDung: "Câu một" }, { viTri: 1, noiDung: "Câu hai" }], ve: "v.e.x", traLoi: {}, tiepTuc: true };
const gui = vi.fn();
const than = () => gui.mock.calls.map((c) => JSON.parse((c[1] as { body: string }).body) as Record<string, unknown>);
const tra = (o: object) => gui.mockResolvedValue({ status: 200, json: async () => o });

beforeEach(() => {
  window.scrollTo = vi.fn() as never;
  gui.mockReset();
  tra({ ok: true });
  vi.stubGlobal("fetch", gui);
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe("[SG-UI-BE]", () => {
  it("tải lại giữa chừng ⇒ vào đúng câu đang dở, giữ câu đã chọn", () => {
    render(<ManBe ten="Bé" tenChuSo="Mẹ" daXong={false} de={{ ...DE, traLoi: { "0": 2 } }} />);
    expect(screen.getByText("Câu hai")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Câu trước" }));
    expect(screen.getByRole("radio", { name: "Nhiều" }).getAttribute("aria-checked")).toBe("true");
  });
  it("tải lại trước khi máy chủ kịp lưu ⇒ câu vừa chọn vẫn còn; đề khác thì không ghép nhầm", () => {
    render(<ManBe ten="Bé" tenChuSo="Mẹ" daXong={false} de={DE} />);
    fireEvent.click(screen.getByRole("radio", { name: "Nhiều" }));
    cleanup();
    render(<ManBe ten="Bé" tenChuSo="Mẹ" daXong={false} de={DE} />);
    expect(screen.getByRole("radio", { name: "Nhiều" }).getAttribute("aria-checked")).toBe("true");
    cleanup();
    render(<ManBe ten="Bé" tenChuSo="Mẹ" daXong={false} de={{ ...DE, ve: "de.khac" }} />);
    expect(screen.getByRole("radio", { name: "Nhiều" }).getAttribute("aria-checked")).toBe("false");
  });
  it("nộp bài ⇒ chỉ lời cảm ơn + ô PIN, không có đường nào khác", async () => {
    render(<ManBe ten="Bé" tenChuSo="Mẹ" daXong={false} de={{ ...DE, traLoi: { "0": 2, "1": 1 } }} />);
    fireEvent.click(screen.getByRole("button", { name: "Nộp bài" }));
    await screen.findByText("Cảm ơn Bé!");
    expect(than().at(-1)).toEqual({ viec: "nop", ve: "v.e.x", traLoi: { "0": 2, "1": 1 } });
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByLabelText("Mã PIN")).toBeTruthy();
  });
  it("PIN sai ⇒ báo đúng MỘT chỗ, gõ lại thì hết báo; đóng ô PIN thì báo mất theo", async () => {
    tra({ ok: false, error: "Mã PIN chưa đúng. Còn 4 lần thử." });
    render(<ManBe ten="Bé" tenChuSo="Mẹ" daXong={false} de={DE} />);
    fireEvent.click(screen.getByRole("button", { name: /Thoát/ }));
    fireEvent.change(screen.getByLabelText("Mã PIN"), { target: { value: "0000" } });
    fireEvent.click(screen.getByRole("button", { name: "Mở khoá" }));
    await waitFor(() => expect(screen.getAllByRole("alert").map((x) => x.textContent)).toEqual(["Mã PIN chưa đúng. Còn 4 lần thử."]));
    fireEvent.change(screen.getByLabelText("Mã PIN"), { target: { value: "1" } });
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ở lại làm bài" }));
    expect(screen.queryByLabelText("Mã PIN")).toBeNull();
  });
  it("trang đóng ngay sau khi chạm ⇒ câu vừa chọn vẫn được gửi đi", () => {
    render(<ManBe ten="Bé" tenChuSo="Mẹ" daXong={false} de={DE} />);
    fireEvent.click(screen.getByRole("radio", { name: "Ít" }));
    expect(gui).not.toHaveBeenCalled();
    window.dispatchEvent(new Event("pagehide"));
    expect(than()).toEqual([{ viec: "luu", ve: "v.e.x", traLoi: { "0": 1 } }]);
  });
  it("bé bị xoá khỏi sổ / đề hết hạn ⇒ vẫn khoá, chỉ còn ô PIN", () => {
    render(<ManBe ten={null} tenChuSo="Mẹ" daXong={false} de={null} />);
    expect(screen.getByText("Bài này chưa mở được")).toBeTruthy();
    expect(screen.getByLabelText("Mã PIN")).toBeTruthy();
  });
});
