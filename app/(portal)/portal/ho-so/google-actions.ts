"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { gocGoogleChoPhuHuynh } from "@/lib/auth/goc-google";
import { goLienKetGoogle, xacNhanMatKhauDeLienKet } from "@/lib/auth/lien-ket-google";
import { datCookieVe } from "@/lib/auth/ve-lien-ket";
import { isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { rateLimit } from "@/lib/rate-limit";

// Cổng: cờ Google → phiên PARENT còn sống → không ở chế độ học sinh. `userId` CHỈ từ phiên.
type Loi = { ok: false; error: string };
const HET_PHIEN: Loi = { ok: false, error: "Phiên đăng nhập đã hết hạn. Ba mẹ đăng nhập lại nhé." };
const matKhauSchema = z.string().min(1).max(200);

async function cong(): Promise<string | null> {
  const p = await docPhienMienPhi(isPhDangNhapGoogleEnabled());
  return p.ok && !(await dangOCheDoHocSinh()) ? p.userId : null;
}

/** Mật khẩu đúng ⇒ đặt vé và trả đường sang Google. Đòi mật khẩu để người nhặt được máy đang mở không gài được lối vào lâu dài. */
export async function batDauLienKetGoogleAction(matKhau: string): Promise<{ ok: true; url: string } | Loi> {
  const userId = await cong();
  if (!userId) return HET_PHIEN;
  const doc = matKhauSchema.safeParse(matKhau);
  if (!doc.success) return { ok: false, error: "Nhập mật khẩu hiện tại." };
  if (!(await rateLimit({ key: `lien-ket-google:mk:${userId}`, max: 5, windowMs: 15 * 60_000 })).success) return { ok: false, error: "Ba mẹ đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút." };
  const goc = gocGoogleChoPhuHuynh((await headers()).get("host"));
  if (!goc) return { ok: false, error: "Chưa liên kết được ở địa chỉ này." };
  const ve = await xacNhanMatKhauDeLienKet(userId, doc.data);
  if (!ve) return { ok: false, error: "Mật khẩu hiện tại không đúng." };
  await datCookieVe(ve);
  return { ok: true, url: `${goc}/api/dang-nhap-google/lien-ket` };
}

export async function goLienKetGoogleAction(): Promise<{ ok: true } | Loi> {
  const userId = await cong();
  if (!userId) return HET_PHIEN;
  if (!(await goLienKetGoogle(userId))) return { ok: false, error: "Chưa gỡ được. Tài khoản cần có mật khẩu trước khi gỡ Google." };
  revalidatePath("/portal/ho-so");
  return { ok: true };
}
