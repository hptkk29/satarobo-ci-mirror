"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { passwordResetSchema } from "@/lib/validators/user";
import { logUserAudit, getAuditActor } from "@/lib/audit/log";
import { rateLimit } from "@/lib/rate-limit";
import { getRequestMetadata } from "@/lib/audit/headers";
import { gopIpChoGioiHan } from "@/lib/disc/phone-key";
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { voHieuMatKhauKhoiTao } from "@/lib/auth/mat-khau-khoi-tao";
import { thuHoiMoiPhienDiDong } from "@/lib/mobile-api/xac-thuc/thu-hoi-hang-loat";

// BGĐ 31/07 — user tự đổi mật khẩu ở trang bắt buộc /doi-mat-khau.
// NHÂN SỰ: KHÔNG bump tokenVersion (giữ phiên WEB hiện tại — user vừa login bằng MK tạm), nhưng MỌI phiên DI ĐỘNG của tài khoản bị thu hồi
// trong CÙNG giao dịch với phép đổi mật khẩu (B3.5): phiên di động bị đánh cắp không được sống tiếp sau khi chủ đổi mật khẩu.
// FA W5 — PH (PARENT thuần, cờ V2 bật): CÓ bump tokenVersion ⇒ mọi phiên mở bằng mật khẩu khởi tạo (qua email) bị đá; claim `mustChangePassword` trong JWT
// cũng được làm mới nhờ đăng nhập lại (`dangNhapLai: true` ⇒ form đi `/dang-xuat?…&callbackUrl=` — route mang đích). Có rate-limit; vô hiệu mật khẩu khởi tạo
// (W4) trong CÙNG giao dịch. Không `can()`: tự đổi mật khẩu của CHÍNH MÌNH, ownership = `userId` từ phiên.
export async function changeOwnPasswordAction(input: {
  newPassword: string;
  confirmPassword: string;
}): Promise<{ ok: true; dangNhapLai: boolean } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user) return { ok: false, error: "Chưa đăng nhập" };
  const laPhuHuynh = session.user.role === "PARENT" && isGocGiaDinhV2Enabled();

  if (laPhuHuynh) {
    const { ip } = await getRequestMetadata();
    const [theoNguoi, theoIp] = await Promise.all([
      rateLimit({ key: `doi-mat-khau:u:${session.user.id}`, max: 10, windowMs: 10 * 60_000 }),
      rateLimit({ key: `doi-mat-khau:ip:${gopIpChoGioiHan(ip ?? "unknown")}`, max: 30, windowMs: 10 * 60_000 }),
    ]);
    if (!theoNguoi.success || !theoIp.success) return { ok: false, error: "Thử quá nhiều lần. Vui lòng đợi ít phút rồi thử lại." };
  }

  const parsed = passwordResetSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Mật khẩu không hợp lệ" };
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, password: true, isActive: true, deletedAt: true, mustChangePassword: true },
  });
  if (!user || user.deletedAt || !user.isActive) {
    return { ok: false, error: "Tài khoản không hợp lệ" };
  }
  // FA W5 — action KHÔNG đòi mật khẩu cũ (người dùng vừa vào bằng mật khẩu khởi tạo). Với PH chỉ cho khi DB ĐANG buộc đổi: nếu không, phiên bị chiếm sẽ đổi được
  // mật khẩu mà không biết mật khẩu cũ. PH tự đổi bình thường dùng `changeParentPassword` (đòi mật khẩu hiện tại).
  if (laPhuHuynh && user.mustChangePassword !== true) {
    return { ok: false, error: "Tài khoản không ở trạng thái đổi mật khẩu lần đầu." };
  }

  // Không cho đặt lại đúng mật khẩu tạm admin vừa cấp.
  if (user.password && (await bcrypt.compare(parsed.data.newPassword, user.password))) {
    return { ok: false, error: "Mật khẩu mới phải khác mật khẩu hiện tại" };
  }

  const hashed = await bcrypt.hash(parsed.data.newPassword, 10);
  const { actorId, actorName } = getAuditActor(session);

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { password: hashed, mustChangePassword: false, ...(laPhuHuynh ? { tokenVersion: { increment: 1 } } : {}) },
    });
    if (laPhuHuynh) await voHieuMatKhauKhoiTao(user.id, tx);
    // Thu hồi hỏng ⇒ giao dịch cuộn lại ⇒ mật khẩu KHÔNG đổi (không báo thành công trong trạng thái nửa vời).
    await thuHoiMoiPhienDiDong(tx, user.id, "tai-khoan", { id: actorId, name: actorName }, new Date());
    await logUserAudit({
      userId: user.id,
      action: "PASSWORD_CHANGE",
      actorId,
      actorName,
      // KHÔNG log giá trị — không leak hash.
      tx,
    });
  });

  // Cờ `mustChangePassword` là thứ MỌI layout gác cửa đọc (admin · giáo viên · sale),
  // nên đổi nó là đổi kết quả của mọi cây layout — dọn cache toàn bộ, không dọn một
  // đường. Đây cũng là thứ vô hiệu hoá Router Cache phía client, xem ghi chú ở
  // change-form.tsx.
  revalidatePath("/", "layout");

  return { ok: true, dangNhapLai: laPhuHuynh };
}
