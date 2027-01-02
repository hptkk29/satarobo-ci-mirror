"use server";

import { z } from "zod";
import { getRequestMetadata } from "@/lib/audit/headers";
import { chuyenPhienSang } from "@/lib/auth";
import { docSoCanXacMinhGoogle, xacNhanSdtGoogle } from "@/lib/auth/xac-minh-google";
import { gopIpChoGioiHan } from "@/lib/disc/phone-key";
import { isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { guiMaXacMinhSdt } from "@/lib/parents/xac-minh-sdt";
import { taoXacMinhSdtDeps } from "@/lib/parents/xac-minh-sdt-prisma";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { rateLimit } from "@/lib/rate-limit";
import { getSetting } from "@/lib/settings/service";

// Cổng mỗi action: cờ Google → phiên PARENT còn sống → không ở chế độ học sinh → đúng là tài khoản Google chưa có số đăng nhập → trần IP
// (chung khoá với «Xác minh SĐT nhận quà»: một ngân sách OTP). `userId` CHỈ từ phiên. Không log SĐT / mã.
type Loi = { ok: false; error: string };
const HET_PHIEN: Loi = { ok: false, error: "Phiên đăng nhập đã hết hạn. Ba mẹ đăng nhập lại nhé." };
const so = z.string().max(30);
const xacNhanSchema = z.object({ soDienThoai: so, ma: z.string().max(12) });

async function cong(): Promise<string | null> {
  const p = await docPhienMienPhi(isPhDangNhapGoogleEnabled());
  if (!p.ok || (await dangOCheDoHocSinh()) || !(await docSoCanXacMinhGoogle(p.userId))) return null;
  return p.userId;
}

async function quaTranIp(khoa: string, max: number): Promise<boolean> {
  const { ip } = await getRequestMetadata();
  return !(await rateLimit({ key: `${khoa}:${gopIpChoGioiHan(ip ?? "unknown")}`, max, windowMs: 60 * 60_000 })).success;
}

export async function guiMaGoogleAction(soDienThoai: string): Promise<{ ok: true; cooldownSec: number } | Loi> {
  const userId = await cong();
  if (!userId) return HET_PHIEN;
  const doc = so.safeParse(soDienThoai);
  if (!doc.success) return { ok: false, error: "Số điện thoại chưa đúng." };
  if (await quaTranIp("otp:ph-xac-minh-sdt:ip", await getSetting("otp.ipMaxPerHour"))) return { ok: false, error: "Ba mẹ đã yêu cầu mã quá nhiều lần. Vui lòng thử lại sau 1 giờ." };
  const r = await guiMaXacMinhSdt({ userId, sdtRaw: doc.data, cooldownSec: await getSetting("otp.resendCooldownSec"), deps: taoXacMinhSdtDeps() });
  return r.ok ? r : { ok: false, error: r.thongBao };
}

export async function xacNhanGoogleAction(input: { soDienThoai: string; ma: string }): Promise<{ ok: true; phaiDangNhapLai: boolean } | Loi> {
  const userId = await cong();
  if (!userId) return HET_PHIEN;
  const doc = xacNhanSchema.safeParse(input);
  if (!doc.success) return { ok: false, error: "Dữ liệu không hợp lệ." };
  if (await quaTranIp("ph-xac-minh-sdt:xac-nhan:ip", 20)) return { ok: false, error: "Ba mẹ đã thử quá nhiều lần. Vui lòng thử lại sau 1 giờ." };
  try {
    const r = await xacNhanSdtGoogle({ userId, sdtRaw: doc.data.soDienThoai, ma: doc.data.ma });
    if (!r.ok) return { ok: false, error: r.thongBao };
    if (!r.daGop) return { ok: true, phaiDangNhapLai: false };
    // Đã gộp ⇒ phiên này thuộc tài khoản vừa khoá: đổi ngay sang tài khoản cũ. Đổi không được thì vẫn là gộp xong, chỉ phải đăng nhập lại.
    const daChuyen = r.idCu !== null && (await chuyenPhienSang({ tu: userId, sang: r.idCu }).catch(() => false));
    return { ok: true, phaiDangNhapLai: !daChuyen };
  } catch (e) {
    console.error("[xac-minh-google] lỗi hệ thống:", e instanceof Error ? e.name : "khong-ro");
    return { ok: false, error: "Hệ thống đang bận, chưa nối được tài khoản. Ba mẹ bấm gửi lại mã rồi thử lại." };
  }
}
