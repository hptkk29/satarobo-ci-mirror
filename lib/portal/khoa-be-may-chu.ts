import "server-only";
/** Đọc / đặt / gỡ cookie khoá chế độ trẻ em. Luật và khuôn token ở `khoa-be.ts`. */
import { cookies } from "next/headers";

import { isDiscEnabled } from "@/lib/flags";
import { getSigningSecret } from "@/lib/security/signing-key";

import { docTokenKhoaBe, KHOA_BE_MAX_AGE_S, mienCookieKhoaBe, taoTokenKhoaBe, tenCookieKhoaBe, type KhoaBe } from "./khoa-be";

const thuocTinh = () => {
  const domain = mienCookieKhoaBe();
  return { httpOnly: true, sameSite: "lax" as const, path: "/", secure: process.env.NODE_ENV === "production", ...(domain ? { domain } : {}) };
};

/** Khoá đang đặt trên máy này cho đúng tài khoản `userId`. Cờ DISC tắt ⇒ null: màn nhập PIN không còn thì khoá phải tự nhả, không nhốt ba mẹ. */
export async function docKhoaBe(userId: string): Promise<KhoaBe | null> {
  if (!isDiscEnabled()) return null;
  return docTokenKhoaBe((await cookies()).get(tenCookieKhoaBe())?.value, userId, getSigningSecret());
}

export async function datKhoaBe(k: KhoaBe): Promise<void> {
  (await cookies()).set(tenCookieKhoaBe(), taoTokenKhoaBe(k, getSigningSecret()), { ...thuocTinh(), maxAge: KHOA_BE_MAX_AGE_S });
}

/** CHỈ gọi sau khi mã PIN đúng. */
export async function goKhoaBe(): Promise<void> {
  (await cookies()).set(tenCookieKhoaBe(), "", { ...thuocTinh(), maxAge: 0 });
}
