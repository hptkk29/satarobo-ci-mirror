import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ u: null as null | { email: string | null; emailVerified: Date | null }, loi: false }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findFirst: async () => {
        if (m.loi) throw new Error("db");
        return m.u;
      },
    },
  },
}));
import { emailDaXacMinhChoTaiKhoan, laEmailDaXacMinh } from "./email-da-xac-minh";

describe("[FA-EDX] email đã xác minh cho tài khoản (E02/E03)", () => {
  const D = new Date();
  it("[FA-EDX-01] thuần: khớp (không phân biệt hoa thường) ∧ đã xác minh mới true", () => {
    expect(laEmailDaXacMinh({ emailTk: "A@x.vn", emailVerified: D, emailDich: " a@X.vn " })).toBe(true);
    expect(laEmailDaXacMinh({ emailTk: "a@x.vn", emailVerified: null, emailDich: "a@x.vn" })).toBe(false);
    expect(laEmailDaXacMinh({ emailTk: "a@x.vn", emailVerified: D, emailDich: "b@x.vn" })).toBe(false);
    expect(laEmailDaXacMinh({ emailTk: null, emailVerified: D, emailDich: "a@x.vn" })).toBe(false);
    expect(laEmailDaXacMinh({ emailTk: "a@x.vn", emailVerified: D, emailDich: "  " })).toBe(false);
  });
  it("[FA-EDX-02] fail-closed: không userId / không tài khoản / lỗi DB ⇒ false", async () => {
    m.u = null;
    expect(await emailDaXacMinhChoTaiKhoan(null, "a@x.vn")).toBe(false);
    expect(await emailDaXacMinhChoTaiKhoan("u1", "a@x.vn")).toBe(false);
    m.u = { email: "a@x.vn", emailVerified: D };
    expect(await emailDaXacMinhChoTaiKhoan("u1", "a@x.vn")).toBe(true);
    m.loi = true;
    expect(await emailDaXacMinhChoTaiKhoan("u1", "a@x.vn")).toBe(false);
    m.loi = false;
  });
});
