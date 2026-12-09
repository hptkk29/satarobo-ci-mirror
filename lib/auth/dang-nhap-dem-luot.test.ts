/**
 * ĐẾM LƯỢT ĐĂNG NHẬP — chỉ `authorize()` đếm (10/IP + 5/định danh mỗi phút). Đường POST thuần và đường JavaScript cùng đi qua
 * `authorize` đúng MỘT lần mỗi lượt gửi, nên một lượt = đúng 2 lần gọi `rateLimit` (IP + định danh), không đếm đôi.
 * Route `/api/dang-nhap` không import rate-limit — ghim ở `app/api/dang-nhap/route.test.ts` [DNH-17].
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

type CauHinh = { providers: Array<{ authorize: (c: unknown, r: Request) => Promise<unknown> }> };
const giu: { cfg: CauHinh | null } = { cfg: null };

// Không nạp next-auth thật (nó kéo next/server — không resolve được dưới vitest). Lớp lỗi giả mô phỏng ĐÚNG hai thuộc tính ta đọc:
// `type` (tĩnh trên lớp, kế thừa) và `code` (trường thể hiện, lớp con ghi đè) — đối chiếu @auth/core errors.js.
vi.mock("next-auth", () => {
  class CredentialsSignin extends Error {
    static type = "CredentialsSignin";
    type = "CredentialsSignin";
    code = "credentials";
  }
  return {
    CredentialsSignin,
    default: (c: CauHinh) => {
      giu.cfg = c;
      return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() };
    },
  };
});
vi.mock("next-auth/providers/credentials", () => ({ default: (o: unknown) => o }));
vi.mock("@auth/prisma-adapter", () => ({ PrismaAdapter: () => ({}) }));
vi.mock("@/lib/push/thu-hoi", () => ({ thuHoiKhiAuthSignOut: vi.fn() }));
const rateLimit = vi.fn();
vi.mock("@/lib/rate-limit", () => ({ rateLimit: (...a: unknown[]) => rateLimit(...a) }));
const findFirst = vi.fn();
vi.mock("@/lib/db", () => ({
  db: {
    user: { findFirst: (...a: unknown[]) => findFirst(...a), update: vi.fn(), findUnique: vi.fn() },
    userPermissionGrant: { findMany: vi.fn() },
  },
}));
vi.mock("bcryptjs", () => ({ default: { compare: vi.fn().mockResolvedValue(false) } }));

const yeuCau = () => new Request("https://admin.satarobo.vn/api/auth/callback/credentials", { method: "POST", headers: { "x-e2e-client-ip": "9.9.9.9" } });
const DAU_VAO = { identifier: "ph@satarobo.vn", password: "matkhau-bi-mat-123" };

async function authorize() {
  await import("@/lib/auth");
  const p = giu.cfg?.providers[0];
  if (!p) throw new Error("không bắt được provider");
  return p.authorize.bind(p);
}

beforeEach(() => {
  rateLimit.mockReset();
  findFirst.mockReset();
  findFirst.mockResolvedValue(null);
});

describe("authorize — đếm lượt", () => {
  it("[DNL-01] một lượt ⇒ đúng 2 lần gọi rateLimit: một khoá IP (10/phút) + một khoá định danh (5/phút)", async () => {
    rateLimit.mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
    const az = await authorize();
    await az(DAU_VAO, yeuCau());
    expect(rateLimit).toHaveBeenCalledTimes(2);
    const goi = rateLimit.mock.calls.map((c) => c[0] as { key: string; max: number; windowMs: number });
    expect(goi.find((g) => g.key.startsWith("login:ip:"))).toMatchObject({ max: 10, windowMs: 60_000 });
    expect(goi.find((g) => g.key.startsWith("login:id:"))).toMatchObject({ max: 5, windowMs: 60_000 });
    for (const g of goi) expect(g.key).not.toContain(DAU_VAO.password);
  });

  it("[DNL-02] bị giới hạn ⇒ ném lỗi riêng (CredentialsSignin, code qua-nhieu-lan), TRƯỚC khi chạm DB", async () => {
    rateLimit.mockResolvedValueOnce({ success: false, remaining: 0, resetAt: 0 });
    rateLimit.mockResolvedValueOnce({ success: true, remaining: 1, resetAt: 0 });
    const az = await authorize();
    const loi = await az(DAU_VAO, yeuCau()).then(
      () => null,
      (e: unknown) => e as { type?: string; code?: string },
    );
    expect(loi).not.toBeNull();
    expect(loi?.type).toBe("CredentialsSignin");
    expect(loi?.code).toBe("qua-nhieu-lan");
    expect(findFirst).not.toHaveBeenCalled();
  });

  it("[DNL-03] sai mật khẩu (không bị giới hạn) vẫn là null — không đổi hành vi cũ", async () => {
    rateLimit.mockResolvedValue({ success: true, remaining: 3, resetAt: 0 });
    const az = await authorize();
    expect(await az(DAU_VAO, yeuCau())).toBeNull();
    expect(findFirst).toHaveBeenCalledTimes(1);
  });
});
