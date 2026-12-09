// @vitest-environment jsdom
// [TRC-UI] — hộp duyệt đơn: đơn đi muộn / về sớm BẮT BUỘC chọn giữ nguyên công hay trừ (28/11/2026).
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const action = vi.hoisted(() => vi.fn(async (_p: Record<string, unknown>) => ({ ok: true as const })));
vi.mock("@/lib/cham-cong/request-actions", () => ({ decideRequestAction: action }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { WorkRequestReview } from "./work-request-review";

afterEach(() => {
  cleanup();
  action.mockClear();
});

const mo = (chonTru: "CONG" | "TIEN" | null) => {
  render(<WorkRequestReview requestId="r1" effectHint={null} chonTru={chonTru} />);
  fireEvent.click(screen.getByRole("button", { name: "Duyệt" }));
  return screen.getByRole("button", { name: "Xác nhận duyệt" }) as HTMLButtonElement;
};
const daGui = async () => {
  await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  return action.mock.calls[0]![0];
};

describe("[TRC-UI] chọn công khi duyệt đơn muộn / sớm", () => {
  it("[TRC-UI-01] chưa chọn ⇒ nút xác nhận bị khoá, bấm không gửi gì; không lựa chọn nào được chọn sẵn", () => {
    const nut = mo("CONG");
    expect(nut.disabled).toBe(true);
    fireEvent.click(nut);
    expect(action).not.toHaveBeenCalled();
    for (const r of screen.getAllByRole("radio")) expect((r as HTMLInputElement).checked).toBe(false);
  });

  it("[TRC-UI-02] Giữ nguyên công ⇒ gửi truCong = 0", async () => {
    const nut = mo("CONG");
    fireEvent.click(screen.getByRole("radio", { name: "Giữ nguyên công" }));
    expect(nut.disabled).toBe(false);
    fireEvent.click(nut);
    expect((await daGui()).truCong).toBe(0);
  });

  it("[TRC-UI-03] Trừ công: mức mặc định 0,25, chọn được 0,75 ⇒ gửi đúng số", async () => {
    const nut = mo("CONG");
    fireEvent.click(screen.getByRole("radio", { name: "Trừ công" }));
    const o = screen.getByRole("combobox", { name: "Số công trừ" }) as HTMLSelectElement;
    expect(o.value).toBe("0.25");
    fireEvent.change(o, { target: { value: "0.75" } });
    fireEvent.click(nut);
    expect((await daGui()).truCong).toBe(0.75);
  });

  it("[TRC-UI-04] loại đơn khác ⇒ không có ô chọn công, duyệt được ngay và KHÔNG gửi truCong", async () => {
    const nut = mo(null);
    expect(screen.queryByRole("radio")).toBeNull();
    expect(nut.disabled).toBe(false);
    fireEvent.click(nut);
    expect(await daGui()).not.toHaveProperty("truCong");
  });
});

describe("[TRC-UI] GV parttime: nhập số tiền trực bị trừ", () => {
  it("[TRC-UI-05] Trừ tiền: chưa gõ số ⇒ khoá; gõ 45000 ⇒ hiện 45.000 và gửi truTienTruc, KHÔNG gửi truCong", async () => {
    const nut = mo("TIEN");
    expect(nut.disabled).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Trừ tiền" }));
    expect(nut.disabled).toBe(true);
    const o = screen.getByRole("textbox", { name: "Số tiền trừ (đồng)" }) as HTMLInputElement;
    fireEvent.change(o, { target: { value: "45000" } });
    expect(o.value).toBe("45.000");
    fireEvent.click(nut);
    const gui = await daGui();
    expect(gui.truTienTruc).toBe(45000);
    expect(gui).not.toHaveProperty("truCong");
  });

  it("[TRC-UI-06] Không trừ ⇒ truTienTruc = 0", async () => {
    const nut = mo("TIEN");
    fireEvent.click(screen.getByRole("radio", { name: "Không trừ" }));
    fireEvent.click(nut);
    expect((await daGui()).truTienTruc).toBe(0);
  });
});
