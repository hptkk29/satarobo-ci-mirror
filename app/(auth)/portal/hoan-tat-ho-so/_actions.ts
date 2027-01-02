"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { COOKIE_GIOI_THIEU } from "@/lib/affiliate/theo-doi-cong-khai";
import { laPhuHuynhThuan } from "@/lib/auth/google-ph";
import { dichSauHoSo, ghiHoSoGoogle } from "@/lib/auth/ho-so-google";
import { duongXacMinhKemDich } from "@/lib/auth/xac-minh-google";
import { requireLiveSession } from "@/lib/auth/live-session";
import { isGocGiaDinhV2Enabled, isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { ghiSuKienMayChu } from "@/lib/goc-gia-dinh/server/su-kien-may-chu";
import { ghiLienHeSauHoSo } from "@/lib/goc-gia-dinh/server/qua-tai-khoan";
import { hoSoGoogleSchema } from "@/lib/validators/ho-so-google";

export type KetQuaHoSoGoogle = { loi: string; o?: "hoTen" | "soDienThoai" } | null;

/**
 * Ghi họ tên + SĐT LIÊN HỆ của CHÍNH người đang đăng nhập (ownership = `userId` từ phiên; phụ huynh không dùng `can()`).
 * SĐT vào `contactPhone`, KHÔNG BAO GIỜ vào `phone` (định danh đăng nhập, chỉ ghi sau OTP). Không tra số này có ở tài khoản khác hay không ⇒ không có gì để lộ.
 */
export async function hoanTatHoSoAction(_truoc: KetQuaHoSoGoogle, form: FormData): Promise<KetQuaHoSoGoogle> {
  if (!isPhDangNhapGoogleEnabled()) return { loi: "Tính năng chưa mở." };
  const session = await requireLiveSession();
  if (!session?.user || !laPhuHuynhThuan(session.user)) return { loi: "Phiên đăng nhập đã hết hạn. Ba mẹ đăng nhập lại nhé." };

  const doc = hoSoGoogleSchema.safeParse({ hoTen: form.get("hoTen"), soDienThoai: form.get("soDienThoai") });
  if (!doc.success) {
    const loi = doc.error.issues[0]!;
    return { loi: loi.message, o: loi.path[0] === "hoTen" ? "hoTen" : "soDienThoai" };
  }

  const userId = session.user.id;
  if ((await ghiHoSoGoogle(userId, doc.data)) && isGocGiaDinhV2Enabled()) {
    // Đã nhận quà bằng tài khoản lúc chưa có số ⇒ nay mới ghi được hồ sơ liên hệ. Chạy sau phản hồi, hỏng cũng không chặn phụ huynh vào cổng.
    const h = await headers();
    const gioiThieu = { cookieGioiThieu: (await cookies()).get(COOKIE_GIOI_THIEU)?.value ?? null, origin: h.get("origin") };
    const cookie = h.get("cookie");
    after(() => ghiLienHeSauHoSo(userId, doc.data, gioiThieu));
    // Mã máy là cookie riêng của host công khai: màn này chạy ở host cổng thì yêu cầu không mang nó và hàm tự bỏ qua.
    after(() => ghiSuKienMayChu("profile_completed", "chung", cookie));
  }
  redirect(duongXacMinhKemDich(dichSauHoSo(form.get("callbackUrl"))));
}
