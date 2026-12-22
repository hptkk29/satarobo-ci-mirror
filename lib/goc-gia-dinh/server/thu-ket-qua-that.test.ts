// @vitest-environment node
/** [TKQ-THAT] L5-B T1 — `phDuDieuKienNhanKetQua`: dấu DƯƠNG cho giao diện. Mặc định false; chỉ true khi PH ∧ không bị buộc đổi MK ∧ email của tài khoản đã xác minh. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  auth: vi.fn(),
  userDoc: vi.fn(),
  phaiDoiMk: vi.fn(),
  daXacMinh: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ auth: m.auth }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: m.userDoc } } }));
vi.mock("@/lib/auth/phai-doi-mat-khau", () => ({ docPhaiDoiMatKhau: m.phaiDoiMk }));
vi.mock("@/lib/parents/email-da-xac-minh", () => ({ emailDaXacMinhChoTaiKhoan: m.daXacMinh }));
vi.mock("@/lib/email/send", () => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/disc/email-cho-phep-gui", () => ({ kiemTraDuocGui: vi.fn(() => ({ ok: true })) }));
vi.mock("@/lib/disc/phone-key", () => ({ phoneKeyCuaSdt: vi.fn() }));

import { phDuDieuKienNhanKetQua } from "./thu-ket-qua-that";

beforeEach(() => {
  m.auth.mockReset();
  m.userDoc.mockReset();
  m.phaiDoiMk.mockReset();
  m.daXacMinh.mockReset();
  m.auth.mockResolvedValue({ user: { id: "u1", role: "PARENT" } });
  m.userDoc.mockResolvedValue({ email: "ph@example.com" });
  m.phaiDoiMk.mockResolvedValue(false);
  m.daXacMinh.mockResolvedValue(true);
});

describe("[TKQ-THAT-01] phDuDieuKienNhanKetQua", () => {
  it("PH đăng nhập ∧ không bị buộc đổi MK ∧ email của tài khoản đã xác minh ⇒ true (và hỏi xác minh đúng (userId, email của chính tài khoản))", async () => {
    expect(await phDuDieuKienNhanKetQua()).toBe(true);
    expect(m.daXacMinh).toHaveBeenCalledWith("u1", "ph@example.com");
  });
  it.each([
    ["khách (không phiên)", () => m.auth.mockResolvedValue(null)],
    ["phiên không phải PH", () => m.auth.mockResolvedValue({ user: { id: "u2", role: "SALES_CSM" } })],
    ["PH còn bị buộc đổi mật khẩu khởi tạo", () => m.phaiDoiMk.mockResolvedValue(true)],
    ["tài khoản không có email", () => m.userDoc.mockResolvedValue({ email: null })],
    ["email chưa xác minh", () => m.daXacMinh.mockResolvedValue(false)],
    ["tra xác minh ném lỗi", () => m.daXacMinh.mockRejectedValue(new Error("db"))],
    ["auth() ném lỗi", () => m.auth.mockRejectedValue(new Error("x"))],
  ])("%s ⇒ false (fail-closed, không gửi dữ liệu trẻ)", async (_ten, dung) => {
    dung();
    expect(await phDuDieuKienNhanKetQua()).toBe(false);
  });
});
