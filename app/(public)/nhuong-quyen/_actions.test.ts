// @vitest-environment node
// [NQCUA] Vỏ Server Action công khai /nhuong-quyen: chuyển nguyên input + IP cho tiếp nhận (cổng cờ, chống bot, ghi đều ở lib — xem [NQTN]); lỗi bất ngờ ⇒ câu chung, không ném, không lộ chữ lỗi.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ tiepNhan: vi.fn() }));
vi.mock("@/lib/audit/headers", () => ({ getRequestMetadata: async () => ({ ip: "1.2.3.4" }) }));
vi.mock("@/lib/doi-tac-nhuong-quyen/tiep-nhan", () => ({ tiepNhanHoSoNhuongQuyen: m.tiepNhan }));

import { guiHoSoNhuongQuyenAction } from "./_actions";

beforeEach(() => {
  m.tiepNhan.mockReset();
});

describe("[NQCUA] cửa ghi hồ sơ nhượng quyền", () => {
  it("[NQCUA-01] chuyển input + IP; trả đúng kết quả tiếp nhận (kể cả ok:false khi cửa đóng)", async () => {
    m.tiepNhan.mockResolvedValue({ ketQua: { ok: true }, cach: "tao-moi" });
    expect(await guiHoSoNhuongQuyenAction({ hoTen: "A B" })).toEqual({ ok: true });
    expect(m.tiepNhan).toHaveBeenCalledWith({ hoTen: "A B" }, "1.2.3.4");
    m.tiepNhan.mockResolvedValue({ ketQua: { ok: false, error: "Trang nhượng quyền chưa mở nhận hồ sơ." }, cach: "dong-cua" });
    expect(await guiHoSoNhuongQuyenAction({})).toEqual({ ok: false, error: "Trang nhượng quyền chưa mở nhận hồ sơ." });
  });
  it("[NQCUA-02] lỗi bất ngờ ⇒ câu chung, không ném, không lộ chữ lỗi", async () => {
    m.tiepNhan.mockRejectedValue(new Error("db down"));
    const r = await guiHoSoNhuongQuyenAction({ hoTen: "A B" });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).not.toContain("db down");
  });
});
