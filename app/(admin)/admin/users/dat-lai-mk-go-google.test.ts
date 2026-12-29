// @vitest-environment node
/** Nhân sự đặt lại mật khẩu ⇒ gỡ liên kết Google trong CHÍNH phép ghi mật khẩu (Owner 27/12/2026). Chạy action thật, DB giả. */
import { expect, it, vi } from "vitest";

const M = vi.hoisted(() => ({ update: vi.fn(async (_a: { where: unknown; data: Record<string, unknown> }) => ({})) }));
const U = { id: "ph1", name: "PH Giả", email: null, phone: null, role: "PARENT", roles: ["PARENT"] };
vi.mock("next/cache", async (g) => ({ ...(await g<object>()), revalidatePath: () => {} }));
vi.mock("bcryptjs", () => ({ default: { hash: async () => "hash-moi" } }));
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "ad", name: "Admin", role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] } }) }));
vi.mock("@/lib/auth/check-permission", () => ({ checkPermission: async () => true }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({}) }));
vi.mock("@/lib/email/staff-account", () => ({ notifyStaffAccountGranted: async () => {} }));
vi.mock("@/lib/audit/log", async (g) => ({ ...(await g<object>()), logUserAudit: async () => {} }));
vi.mock("@/lib/db-scope", () => ({
  scopedDb: () => ({ user: { findUnique: async () => U }, $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({ user: { update: M.update } }) }),
}));

import { resetUserPasswordAction } from "./_actions";

it("[GG-ADMIN-01] resetUserPasswordAction ⇒ một phép ghi vừa đặt mật khẩu vừa xoá Account google của đúng người", async () => {
  const f = new FormData();
  f.set("newPassword", "MatKhauMoi123!");
  f.set("confirmPassword", "MatKhauMoi123!");
  expect(await resetUserPasswordAction("ph1", f)).toEqual({ ok: true });
  expect(M.update).toHaveBeenCalledTimes(1);
  expect(M.update.mock.calls[0]![0]).toMatchObject({ where: { id: "ph1" }, data: { password: "hash-moi", mustChangePassword: true, accounts: { deleteMany: { provider: "google" } } } });
});
