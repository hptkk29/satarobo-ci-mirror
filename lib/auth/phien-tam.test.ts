/**
 * «Ghi nhớ đăng nhập» (Owner 24/12/2026 «Làm thật») — phiên tạm bằng cookie đánh dấu + băm trong JWT (`lib/auth/phien-tam.ts`).
 * Ca gốc phải canh: BỎ tích ⇒ đăng nhập ⇒ các lần đọc phiên SAU (proxy/RSC/`/api/auth/session` — Auth.js làm mới cookie phiên kèm hạn 30 ngày
 * ở mỗi lần đọc) vẫn bị từ chối khi cookie đánh dấu vắng (= đã đóng trình duyệt).
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

// ── next/headers giả: một kho cookie của "request hiện tại" ──
const kho = new Map<string, { value: string; opts?: Record<string, unknown> }>();
const loiCookies = { nem: false };
vi.mock("next/headers", () => ({
  cookies: async () => {
    if (loiCookies.nem) throw new Error("ngoài phạm vi request");
    return {
      get: (ten: string) => (kho.has(ten) ? { name: ten, value: kho.get(ten)!.value } : undefined),
      set: (ten: string, value: string, opts?: Record<string, unknown>) => void kho.set(ten, { value, opts }),
    };
  },
}));

// ── next-auth giả (cùng khuôn lib/auth/dang-nhap-dem-luot.test.ts): bắt cấu hình để gọi authorize + callback jwt thật ──
type CauHinh = {
  providers: Array<{ authorize: (c: unknown, r: Request) => Promise<Record<string, unknown> | null> }>;
  callbacks: { jwt: (p: { token: Record<string, unknown>; user?: Record<string, unknown> }) => Promise<Record<string, unknown> | null> };
};
const giu: { cfg: CauHinh | null } = { cfg: null };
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
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 4, resetAt: 0 }) }));
const NGUOI = {
  id: "u1", name: "PH", email: "ph@satarobo.vn", phone: null, password: "$2b$hash", role: "SALES_CSM", roles: ["SALES_CSM"],
  centerId: null, isActive: true, deletedAt: null, accountStatus: "ACTIVE", mustChangePassword: false,
};
vi.mock("@/lib/db", () => ({
  db: {
    user: { findFirst: vi.fn(async () => NGUOI), update: vi.fn(async () => ({})), findUnique: vi.fn(async () => ({ tokenVersion: 3 })) },
    userPermissionGrant: { findMany: vi.fn(async () => []) },
  },
}));
vi.mock("bcryptjs", () => ({ default: { compare: vi.fn().mockResolvedValue(true) } }));

import { laPhienTam, phienTamHopLe, taoPhienTam, tenCookiePhienTam } from "./phien-tam";

const TEN = tenCookiePhienTam(undefined); // test không có VERCEL_ENV ⇒ đúng tên lib/auth.ts dùng
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const yeuCau = () => new Request("https://satarobo.vn/api/auth/callback/credentials", { method: "POST" });
const DANG_NHAP = { identifier: "ph@satarobo.vn", password: "matkhau-bi-mat-123" };

async function cauHinh(): Promise<CauHinh> {
  await import("@/lib/auth");
  if (!giu.cfg) throw new Error("không bắt được cấu hình");
  return giu.cfg;
}

beforeEach(() => {
  kho.clear();
  loiCookies.nem = false;
});

describe("[GN-01] laPhienTam — chỉ biểu mẫu CÓ ô và ô BỎ tích", () => {
  it("có ô + bỏ tích ⇒ phiên tạm; có ô + tích ⇒ không; biểu mẫu cũ (không cờ) ⇒ không; giá trị lạ không bật", () => {
    expect(laPhienTam({ coChonGhiNho: "1", ghiNho: "" })).toBe(true);
    expect(laPhienTam({ coChonGhiNho: "1" })).toBe(true);
    expect(laPhienTam({ coChonGhiNho: "1", ghiNho: "1" })).toBe(false);
    expect(laPhienTam({ ghiNho: "" })).toBe(false);
    expect(laPhienTam({})).toBe(false);
    expect(laPhienTam(undefined)).toBe(false);
    expect(laPhienTam({ coChonGhiNho: "true", ghiNho: "" })).toBe(false);
    expect(laPhienTam({ coChonGhiNho: 1, ghiNho: "" })).toBe(false);
  });
  it("tên cookie kèm môi trường (như cookie phiên) ⇒ TEST/PROD chung tên miền cha không đè nhau", () => {
    expect(tenCookiePhienTam("production")).toBe("sr-production.phien-tam");
    expect(tenCookiePhienTam("preview")).not.toBe(tenCookiePhienTam("production"));
    expect(tenCookiePhienTam(undefined)).toBe("sr-mac-dinh.phien-tam");
  });
});

describe("[GN-02] taoPhienTam / phienTamHopLe", () => {
  it("nonce 32 byte base64url, mỗi lần khác; băm = SHA-256 hex của nonce", async () => {
    const a = await taoPhienTam();
    const b = await taoPhienTam();
    expect(a.nonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a.nonce).not.toBe(b.nonce);
    expect(a.bam).toBe(sha(a.nonce));
  });
  it("🔴 không claim ⇒ hợp lệ, KHÔNG đọc cookie; có claim: đúng cookie ⇒ hợp lệ; vắng / lệch / đọc cookie lỗi ⇒ KHÔNG (fail-closed)", async () => {
    loiCookies.nem = true;
    expect(await phienTamHopLe(undefined, TEN)).toBe(true); // không chạm cookies() (nếu chạm sẽ ném ⇒ false)
    loiCookies.nem = false;
    const { nonce, bam } = await taoPhienTam();
    expect(await phienTamHopLe(bam, TEN)).toBe(false);
    kho.set(TEN, { value: nonce });
    expect(await phienTamHopLe(bam, TEN)).toBe(true);
    kho.set(TEN, { value: `${nonce}x` });
    expect(await phienTamHopLe(bam, TEN)).toBe(false);
    kho.set(TEN, { value: bam }); // gửi chính băm thay nonce ⇒ không qua
    expect(await phienTamHopLe(bam, TEN)).toBe(false);
    kho.set(TEN, { value: nonce });
    loiCookies.nem = true;
    expect(await phienTamHopLe(bam, TEN)).toBe(false);
  });
});

describe("[GN-03] authorize + callback jwt thật của lib/auth.ts", () => {
  it("🔴 BỎ tích ⇒ đặt cookie đánh dấu KHÔNG hạn (httpOnly, lax, path /) + user mang băm; đọc phiên sau đó: còn cookie ⇒ giữ, vắng cookie ⇒ null", async () => {
    const cfg = await cauHinh();
    const user = await cfg.providers[0]!.authorize({ ...DANG_NHAP, coChonGhiNho: "1", ghiNho: "" }, yeuCau());
    expect(user).not.toBeNull();
    const dat = kho.get(TEN);
    expect(dat, "phải đặt cookie đánh dấu").toBeDefined();
    expect(dat!.opts).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect(dat!.opts).not.toHaveProperty("expires");
    expect(dat!.opts).not.toHaveProperty("maxAge");
    expect(user!.phienTam).toBe(sha(dat!.value));

    // Lúc đăng nhập: callback nhận user ⇒ chép claim, không kiểm lại.
    const token = await cfg.callbacks.jwt({ token: {}, user: user! });
    expect(token?.phienTam).toBe(user!.phienTam);

    // Request sau, trình duyệt còn mở (cookie đánh dấu còn) ⇒ phiên giữ.
    expect(await cfg.callbacks.jwt({ token: token! })).toMatchObject({ id: "u1", phienTam: user!.phienTam });
    // Đóng trình duyệt ⇒ cookie đánh dấu mất ⇒ MỌI lần đọc phiên sau đều null (Auth.js xoá cookie phiên), dù cookie phiên còn hạn 30 ngày.
    kho.delete(TEN);
    expect(await cfg.callbacks.jwt({ token: token! })).toBeNull();
    expect(await cfg.callbacks.jwt({ token: token! })).toBeNull();
  });

  it("TÍCH «Ghi nhớ» hoặc biểu mẫu không có ô ⇒ không cookie, không claim; JWT y hệt cũ và đọc phiên không cần cookie", async () => {
    const cfg = await cauHinh();
    for (const dau of [{ ...DANG_NHAP, coChonGhiNho: "1", ghiNho: "1" }, DANG_NHAP]) {
      kho.clear();
      const user = await cfg.providers[0]!.authorize(dau, yeuCau());
      expect(user).not.toBeNull();
      expect(user).not.toHaveProperty("phienTam");
      expect(kho.size).toBe(0);
      const token = await cfg.callbacks.jwt({ token: {}, user: user! });
      expect(token).not.toHaveProperty("phienTam");
      loiCookies.nem = true; // không được đọc cookie với phiên ghi nhớ
      expect(await cfg.callbacks.jwt({ token: token! })).toEqual(token);
      loiCookies.nem = false;
    }
  });

  it("phiên CŨ (JWT trước tính năng, không claim) ⇒ không bị đăng xuất", async () => {
    const cfg = await cauHinh();
    const cu = { id: "u9", role: "PARENT", tokenVersion: 0 };
    expect(await cfg.callbacks.jwt({ token: cu })).toEqual(cu);
  });

  it("đăng nhập THẤT BẠI ⇒ không đặt cookie đánh dấu", async () => {
    const cfg = await cauHinh();
    const bcrypt = (await import("bcryptjs")).default as unknown as { compare: ReturnType<typeof vi.fn> };
    bcrypt.compare.mockResolvedValueOnce(false);
    expect(await cfg.providers[0]!.authorize({ ...DANG_NHAP, coChonGhiNho: "1" }, yeuCau())).toBeNull();
    expect(kho.size).toBe(0);
  });
});

describe("[GN-04] dây nối", () => {
  const doc = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
  it("POST thuần chuyển đúng hai cờ (chỉ chữ \"1\") vào signIn; session callback KHÔNG lộ băm ra client", () => {
    const r = doc("app/api/dang-nhap/route.ts");
    expect(r).toContain('[TRUONG_CO_CHON]: form.get(TRUONG_CO_CHON) === "1" ? "1" : ""');
    expect(r).toContain('[TRUONG_GHI_NHO]: form.get(TRUONG_GHI_NHO) === "1" ? "1" : ""');
    const a = doc("lib/auth.ts");
    const phienCb = a.slice(a.indexOf("async session({"));
    expect(phienCb).not.toMatch(/phienTam/);
  });
  it("biểu mẫu client chỉ import tên trường thuần (không kéo next/headers vào bundle client)", () => {
    const f = doc("app/(auth)/login/login-form.tsx");
    expect(f).toContain('from "@/lib/auth/phien-tam-truong"');
    expect(f).not.toMatch(/from "@\/lib\/auth\/phien-tam"/);
    expect(doc("lib/auth/phien-tam-truong.ts")).not.toMatch(/next\/headers/);
  });
});
