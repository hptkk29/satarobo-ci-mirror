import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getSigningSecret } from "@/lib/security/signing-key";

/**
 * VÉ liên kết Google từ Hồ sơ gia đình: cookie httpOnly đã ký, cấp sau khi phụ huynh gõ đúng mật khẩu, sống 10 phút, gắn `userId` + `tokenVersion`.
 * Callback `signIn` thấy cookie này ⇒ đi đường LIÊN KẾT và không bao giờ rơi sang bốn luật đăng nhập (vé hỏng ⇒ từ chối).
 */
const HAN_MS = 10 * 60_000;

export type VeLienKet = { userId: string; tokenVersion: number };

/** Tên + domain theo cùng luật với cookie phiên (`lib/auth.ts`): tên kèm môi trường để PROD và TEST không đọc vé của nhau. */
function cauHinh(): { ten: string; domain?: string } {
  const slug = (process.env.VERCEL_TARGET_ENV ?? process.env.VERCEL_ENV)?.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const domain = slug ? process.env.AUTH_COOKIE_DOMAIN?.trim() || undefined : undefined;
  return { ten: `sr-${slug || "mac-dinh"}.lien-ket-google`, domain };
}

const ky = (than: string) => createHmac("sha256", getSigningSecret()).update(`lien-ket-google:${than}`).digest();

export function kyVe(v: VeLienKet, now: number = Date.now()): string {
  const than = Buffer.from(JSON.stringify([v.userId, v.tokenVersion, now + HAN_MS])).toString("base64url");
  return `${than}.${ky(than).toString("base64url")}`;
}

export function docVe(tho: string, now: number = Date.now()): VeLienKet | null {
  const [than, chuKy, thua] = tho.split(".");
  if (!than || !chuKy || thua !== undefined) return null;
  const a = Buffer.from(chuKy, "base64url");
  const b = ky(than);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const d: unknown = JSON.parse(Buffer.from(than, "base64url").toString("utf8"));
    if (!Array.isArray(d) || typeof d[0] !== "string" || typeof d[1] !== "number" || typeof d[2] !== "number" || d[2] <= now) return null;
    return { userId: d[0], tokenVersion: d[1] };
  } catch {
    return null;
  }
}

export async function datCookieVe(v: VeLienKet): Promise<void> {
  const { ten, domain } = cauHinh();
  (await cookies()).set(ten, kyVe(v), { httpOnly: true, sameSite: "lax", path: "/api", secure: process.env.NODE_ENV === "production", maxAge: HAN_MS / 1000, ...(domain ? { domain } : {}) });
}

/** Giá trị thô; `undefined` = không có vé. */
export async function layCookieVe(): Promise<string | undefined> {
  return (await cookies()).get(cauHinh().ten)?.value;
}

export async function xoaCookieVe(): Promise<void> {
  const { ten, domain } = cauHinh();
  (await cookies()).set(ten, "", { httpOnly: true, sameSite: "lax", path: "/api", secure: process.env.NODE_ENV === "production", maxAge: 0, ...(domain ? { domain } : {}) });
}
