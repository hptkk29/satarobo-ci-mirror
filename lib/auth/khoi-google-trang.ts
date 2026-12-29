import "server-only";
import { headers } from "next/headers";
import { isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { nutGoogleTheoHost, type NutGoogle } from "./goc-google";

/** Nút Google cho trang đang dựng. Cờ TẮT ⇒ `null`, không đọc header (HTML y hệt cũ). */
export async function layNutGoogle(): Promise<NutGoogle | null> {
  if (!isPhDangNhapGoogleEnabled()) return null;
  return nutGoogleTheoHost((await headers()).get("host"));
}
