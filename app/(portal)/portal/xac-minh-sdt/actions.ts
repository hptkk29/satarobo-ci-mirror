"use server";

import { revalidatePath } from "next/cache";
import { rateLimit } from "@/lib/rate-limit";
import { getRequestMetadata } from "@/lib/audit/headers";
import { getSetting } from "@/lib/settings/service";
import { isXacMinhSdtQuaEnabled } from "@/lib/flags";
import { gopIpChoGioiHan } from "@/lib/disc/phone-key";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { guiMaXacMinhSdt, xacNhanSdt } from "@/lib/parents/xac-minh-sdt";
import { taoXacMinhSdtDeps } from "@/lib/parents/xac-minh-sdt-prisma";

// HF6 W4 — «Xác minh SĐT để nhận quà» (Cổng PH). Cổng ngay đầu mỗi action: cờ (cùng vị từ mở hộp quà) → `docPhienMienPhi` (= `auth()` + vai quan hệ
// PARENT, AUTH-08 — cùng cổng kho quà W5 / Tủ sách / Sức khỏe; không có `permissionKey` riêng cho PH tự sửa liên hệ của mình) → không ở chế độ
// học sinh → trần IP. `userId` CHỈ từ phiên. Không đọc dữ liệu học viên nào ⇒ không `assertOwnsStudent`. Không log SĐT/mã.

type KetQua = { ok: boolean; error?: string; cooldownSec?: number };
const CHUA_DANG_NHAP: KetQua = { ok: false, error: "Vui lòng đăng nhập bằng tài khoản phụ huynh." };

async function cong(): Promise<{ userId: string } | null> {
  const p = await docPhienMienPhi(isXacMinhSdtQuaEnabled());
  if (!p.ok) return null;
  if (await dangOCheDoHocSinh()) return null;
  return { userId: p.userId };
}

async function quaTranIp(khoa: string, max: number): Promise<boolean> {
  const { ip } = await getRequestMetadata();
  const r = await rateLimit({ key: `${khoa}:${gopIpChoGioiHan(ip ?? "unknown")}`, max, windowMs: 60 * 60_000 });
  return !r.success;
}

/** Bước 1. `soDienThoai` = null ⇒ dùng số đang có của tài khoản (máy khách không cần biết số đầy đủ). */
export async function guiMaXacMinhSdtAction(soDienThoai: string | null): Promise<KetQua> {
  const c = await cong();
  if (!c) return CHUA_DANG_NHAP;
  if (soDienThoai !== null && typeof soDienThoai !== "string") return { ok: false, error: "Dữ liệu không hợp lệ" };
  const ipMaxPerHour = await getSetting("otp.ipMaxPerHour");
  if (await quaTranIp("otp:ph-xac-minh-sdt:ip", ipMaxPerHour)) return { ok: false, error: "Bạn đã yêu cầu mã quá nhiều lần. Vui lòng thử lại sau 1 giờ." };
  const cooldownSec = await getSetting("otp.resendCooldownSec");
  const r = await guiMaXacMinhSdt({ userId: c.userId, sdtRaw: soDienThoai, cooldownSec, deps: taoXacMinhSdtDeps() });
  return r.ok ? { ok: true, cooldownSec: r.cooldownSec } : { ok: false, error: r.thongBao };
}

/** Bước 2. Thành công ⇒ kho quà đọc lại theo SĐT đã xác minh. */
export async function xacNhanSdtAction(input: { soDienThoai?: string | null; ma?: unknown } | null): Promise<KetQua> {
  const c = await cong();
  if (!c) return CHUA_DANG_NHAP;
  if (!input || typeof input !== "object") return { ok: false, error: "Dữ liệu không hợp lệ" };
  if (await quaTranIp("ph-xac-minh-sdt:xac-nhan:ip", 20)) return { ok: false, error: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 1 giờ." };
  const r = await xacNhanSdt({ userId: c.userId, sdtRaw: input.soDienThoai ?? null, ma: input.ma, deps: taoXacMinhSdtDeps() });
  if (!r.ok) return { ok: false, error: r.thongBao };
  revalidatePath("/portal/qua-tang");
  revalidatePath("/portal/xac-minh-sdt");
  return { ok: true };
}
