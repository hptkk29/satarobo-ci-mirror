// @vitest-environment jsdom
/** [KPQ-UI] 16/12/2026 — lối «Tôi đã có mã từ trung tâm Sata Robo» ở /quen-mat-khau. Dữ liệu GIẢ, không DB/mạng. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const M = vi.hoisted(() => ({
  xinMa: vi.fn(async (_id: string) => ({ ok: true, cooldownSec: 60 })),
  datLai: vi.fn(async (_a: Record<string, unknown>) => ({ ok: true })),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  default: (p: any) => <span data-src={p.src} />,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("./_actions", () => ({ requestPasswordResetOtp: M.xinMa, resetPassword: M.datLai }));

import { ResetForm } from "./reset-form";

const NHAN = "Tôi đã có mã từ trung tâm Sata Robo";

describe("[KPQ-UI] ResetForm — mã khôi phục tại quầy", () => {
  beforeEach(() => {
    M.xinMa.mockClear();
    M.datLai.mockClear();
  });
  afterEach(cleanup);

  for (const bienThe of [undefined, "v3"] as const) {
    it(`[KPQ-UI-01] (${bienThe ?? "v2"}) cờ TẮT ⇒ KHÔNG có lối nhập mã quầy`, () => {
      render(<ResetForm bienThe={bienThe} />);
      expect(screen.queryByRole("button", { name: NHAN })).toBeNull();
    });

    it(`[KPQ-UI-02] (${bienThe ?? "v2"}) cờ BẬT ⇒ vào thẳng bước nhập mã, KHÔNG xin mã mới (không sinh mã che mã nhân viên đưa)`, async () => {
      const { container } = render(<ResetForm bienThe={bienThe} coMaTaiQuay />);
      fireEvent.change(container.querySelector("#qm-id")!, { target: { value: "0905123456" } });
      fireEvent.click(screen.getByRole("button", { name: NHAN }));
      await waitFor(() => expect(container.querySelector("#qm-mk")).toBeTruthy());
      expect(M.xinMa).not.toHaveBeenCalled();
      expect(screen.queryByRole("button", { name: "Gửi lại mã" })).toBeNull();
      expect(screen.getByLabelText("Mã khôi phục (6 số do trung tâm cấp)")).toBeTruthy();
    });

    it(`[KPQ-UI-03] (${bienThe ?? "v2"}) chưa nhập SĐT ⇒ không chuyển bước`, () => {
      const { container } = render(<ResetForm bienThe={bienThe} coMaTaiQuay />);
      fireEvent.click(screen.getByRole("button", { name: NHAN }));
      expect(container.querySelector("#qm-mk")).toBeNull();
    });
  }
});
