// @vitest-environment node
/** [VS-NHAN-*] Nhận bài cũ bằng mã ngay trong Cổng: cổng quyền + SĐT lấy từ tài khoản. Luật xác minh thật nằm ở `nhan-disc-actions` (test riêng). */
import { beforeEach, describe, expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({ phien: vi.fn(), hs: vi.fn(), so: vi.fn(), otp: vi.fn(), nhan: vi.fn(), lamMoi: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: M.lamMoi }));
vi.mock("./_lib/phien-disc", () => ({ docPhienDisc: M.phien }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: M.hs }));
vi.mock("@/lib/disc/nhan-trong-cong", () => ({ soNhanBaiCua: M.so }));
vi.mock("@/app/(auth)/kich-hoat/nhan-disc-actions", () => ({ requestDiscClaimOtp: M.otp, claimDiscResult: M.nhan }));

import { guiMaNhanBaiAction, nhanBaiBangMaAction } from "./_actions-nhan";

const VAO = { otp: "123456", maNhan: "ABCDE-FGHJK", namSinhCon: "2016" };
beforeEach(() => {
  for (const f of Object.values(M)) f.mockReset();
  M.phien.mockResolvedValue({ ok: true, userId: "u1" });
  M.hs.mockResolvedValue(false);
  M.so.mockResolvedValue("84900000001");
  M.otp.mockResolvedValue({ ok: true, cooldownSec: 60 });
  M.nhan.mockResolvedValue({ ok: true });
});

describe("[VS-NHAN] nhận bài bằng mã trong Cổng", () => {
  it.each([
    ["cờ DISC tắt", () => M.phien.mockResolvedValue({ ok: false, loai: "CO_TAT" })],
    ["không có phiên phụ huynh", () => M.phien.mockResolvedValue({ ok: false, loai: "CHUA_DANG_NHAP" })],
    ["đang ở chế độ học sinh", () => M.hs.mockResolvedValue(true)],
    ["tài khoản chưa có SĐT đăng nhập", () => M.so.mockResolvedValue(null)],
  ])("%s ⇒ từ chối cả gửi mã lẫn nhận", async (_t, dat) => {
    dat();
    expect((await guiMaNhanBaiAction()).ok).toBe(false);
    expect((await nhanBaiBangMaAction(VAO)).ok).toBe(false);
    expect(M.otp).not.toHaveBeenCalled();
    expect(M.nhan).not.toHaveBeenCalled();
  });
  it("SĐT luôn là số của tài khoản, kể cả khi trình duyệt gửi kèm số khác", async () => {
    await guiMaNhanBaiAction();
    expect(M.otp).toHaveBeenCalledWith("84900000001");
    expect(await nhanBaiBangMaAction({ ...VAO, soDienThoai: "0999999999", userId: "x" } as never)).toEqual({ ok: true });
    expect(M.so).toHaveBeenCalledWith("u1");
    expect(M.nhan).toHaveBeenCalledWith({ soDienThoai: "84900000001", ...VAO });
    expect(M.lamMoi).toHaveBeenCalledWith("/portal/disc");
  });
  it("mã sai ⇒ trả nguyên câu của đường xác minh hiện có, không làm mới trang", async () => {
    M.nhan.mockResolvedValue({ ok: false, error: "Thông tin chưa khớp." });
    expect(await nhanBaiBangMaAction(VAO)).toEqual({ ok: false, error: "Thông tin chưa khớp." });
    expect(M.lamMoi).not.toHaveBeenCalled();
  });
});
