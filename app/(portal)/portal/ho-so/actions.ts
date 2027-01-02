"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { checkSessionLiveness } from "@/lib/auth/live-session";
import { docPhaiDoiMatKhau } from "@/lib/auth/phai-doi-mat-khau";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { portalDb } from "@/lib/portal/db";
import { canonicalPhone } from "@/lib/phone";
import { ghiHoSoPhuHuynh } from "@/lib/portal/ghi-ho-so-ph";
import {
  requestParentPhoneChange,
  confirmParentPhoneChange,
} from "@/lib/parents/phone-change";

// =============================================================================
// PORTAL PROFILE — Phase NHÓM 3
// Phụ huynh tự sửa tên hiển thị + đổi mật khẩu. Không bump tokenVersion để
// không tự đăng xuất giữa chừng.
// =============================================================================

async function requireParent() {
  const session = await auth();
  if (!session?.user || session.user.role !== "PARENT") return null;
  // N1 (L5-D): layout portal KHÔNG chạy với Server Action ⇒ phải tự kiểm phiên còn SỐNG (tokenVersion/isActive/deletedAt so với DB). Thiếu thì JWT cũ sau «Quên mật khẩu»/F6/khoá
  // tài khoản vẫn đổi được SĐT đăng nhập, mật khẩu, hồ sơ (+ dội sang lead) tới hết hạn JWT. Cùng helper với layout; phiên chết ⇒ từ chối như chưa đăng nhập.
  if (!(await checkSessionLiveness(session.user.id, session.user.tokenVersion)).live) return null;
  if (await docPhaiDoiMatKhau(session.user.id)) return null; // FA W5 — PH còn bị buộc đổi mật khẩu dùng /doi-mat-khau, không dùng màn này
  // Cổng học sinh: đổi tên / mật khẩu / số điện thoại là việc của ba mẹ — chỉ cho khi đã thoát chế độ học sinh bằng mã.
  if (await dangOCheDoHocSinh()) return null;
  return session.user;
}

const nameSchema = z.string().trim().min(2, "Tên quá ngắn").max(120);

export async function updateParentName(
  name: string,
): Promise<{ ok: boolean; error?: string }> {
  const user = await requireParent();
  if (!user) return { ok: false, error: "Chưa đăng nhập" };

  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Tên không hợp lệ",
    };
  }

  // 14/11/2026 — đổi tên ở cổng cũng dội sang hồ sơ học viên + phiếu lead (admin/Sale đọc ở đó).
  await ghiHoSoPhuHuynh({
    userId: user.id,
    actor: { id: user.id, name: parsed.data },
    sua: { name: parsed.data },
  });
  revalidatePath("/portal/ho-so");
  revalidatePath("/portal");
  return { ok: true };
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Nhập mật khẩu hiện tại"),
    newPassword: z.string().min(8, "Mật khẩu mới tối thiểu 8 ký tự"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Xác nhận mật khẩu không khớp",
    path: ["confirmPassword"],
  });

export async function changeParentPassword(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  const user = await requireParent();
  if (!user) return { ok: false, error: "Chưa đăng nhập" };
  const pdb = portalDb({ parentUserId: user.id, childIds: [] });

  const parsed = passwordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    };
  }

  const row = await pdb.user.findUnique({
    where: { id: user.id },
    select: { password: true },
  });
  if (!row?.password) return { ok: false, error: "Tài khoản không hợp lệ" };

  const valid = await bcrypt.compare(parsed.data.currentPassword, row.password);
  if (!valid) return { ok: false, error: "Mật khẩu hiện tại không đúng" };

  const hashed = await bcrypt.hash(parsed.data.newPassword, 10);
  // tokenVersion++ đá MỌI phiên (kể cả phiên hiện tại — client đưa qua /dang-xuat
  // để dọn cookie sạch sẽ rồi đăng nhập lại). Thiếu dòng này thì "đổi mật khẩu để
  // đuổi kẻ đang chiếm tài khoản" là lời hứa suông: JWT cũ sống tới 30 ngày
  // (đúng bài học của /quen-mat-khau P6-A — portal layout đã kiểm liveness).
  await pdb.user.update({
    where: { id: user.id },
    // FA W5 (Q3) — PH tự đổi xong thì không còn «bị buộc đổi»: tránh bị bắt đổi lần nữa sau khi đăng nhập lại. Cột mặc định false ⇒ vô hại với PH thường.
    data: { password: hashed, mustChangePassword: false, tokenVersion: { increment: 1 } },
  });
  return { ok: true };
}

// Portal v2 — lưu hồ sơ gia đình: tên + địa chỉ (User) + SĐT/PH thứ hai (denormalized
// trên tất cả Student của phụ huynh này). Email = định danh đăng nhập, KHÔNG sửa ở đây.
const profileSchema = z.object({
  name: z.string().trim().min(2, "Tên quá ngắn").max(120),
  /** @deprecated P6 — bỏ qua: SĐT đăng nhập chỉ đổi được qua OTP (xem cuối file). */
  phone: z.string().trim().max(20).optional().default(""),
  address: z.string().trim().max(255).optional().default(""),
  parent2Name: z.string().trim().max(120).optional().default(""),
  parent2Phone: z.string().trim().max(20).optional().default(""),
});

export async function updateParentProfile(input: {
  name: string;
  phone?: string;
  address?: string;
  parent2Name?: string;
  parent2Phone?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const user = await requireParent();
  if (!user) return { ok: false, error: "Chưa đăng nhập" };

  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    };
  }
  const d = parsed.data;
  const nz = (s: string) => (s.length ? s : null);

  // AUTH-SĐT P6 — `Student.parentPhone` LẤY TỪ `User.phone`, KHÔNG lấy từ ô nhập (lõi ghi tự đọc
  // `User.phone`). Sau P5 `User.phone` là ĐỊNH DANH ĐĂNG NHẬP; để hai nguồn trôi lệch thì gộp anh chị
  // em so khớp theo `parentPhone` trượt và ZNS điểm danh gửi tới số cũ. Đổi số ĐĂNG NHẬP phải đi qua
  // OTP CHANGE_CONTACT ở dưới — không phải gõ tự do vào form hồ sơ.
  //
  // 14/11/2026 — MỘT lối ghi cho mọi bản sao: User + mọi Student của hộ + phiếu lead nguồn + anh chị
  // em cùng phiếu, cùng một transaction (`lib/portal/ghi-ho-so-ph.ts`). Trước đó chỉ User + Student
  // nên admin/Sale nhìn phiếu lead vẫn thấy tên/địa chỉ cũ. Địa chỉ phụ huynh vừa lưu thì thắng ở mọi nơi.
  await ghiHoSoPhuHuynh({
    userId: user.id,
    actor: { id: user.id, name: d.name },
    sua: {
      name: d.name,
      address: nz(d.address),
      parent2Name: nz(d.parent2Name),
      // PH thứ hai KHÔNG phải định danh đăng nhập nên sửa tự do được, nhưng vẫn
      // canonical hoá để mọi đường đọc/gửi ZNS thấy cùng một dạng.
      parent2Phone: canonicalPhone(d.parent2Phone) ?? nz(d.parent2Phone),
    },
  });

  revalidatePath("/portal/ho-so");
  revalidatePath("/portal");
  return { ok: true };
}

// ─── AUTH-SĐT P6 — đổi SĐT đăng nhập (2 bước, OTP gửi tới SỐ MỚI) ──────────
// Phần chạm DB nằm ở lib/parents/phone-change.ts (portal không được import
// @/lib/db trần, và việc này phải tra bảng User của người khác để kiểm trùng số).

/**
 * «Đổi số» chỉ dành cho phụ huynh ĐÃ có con. Tài khoản chưa có con thì ai cũng tự lập được (Google, email), mà luồng này nói thẳng số nào đã có tài khoản ⇒ từ chối
 * TRƯỚC khi đọc số, một câu duy nhất, ở CẢ hai bước (mã `CHANGE_CONTACT` dùng chung với «Xác minh số»). Họ gắn số bằng «Xác minh số». Cùng điều kiện với màn Hồ sơ.
 */
async function chuaCoCon(userId: string): Promise<boolean> {
  return (await portalDb({ parentUserId: userId, childIds: [] }).student.count({ where: { parentUserId: userId, deletedAt: null } })) === 0;
}
const TB_CHUA_DOI_SO = "Tài khoản này chưa đổi được số tại đây. Vui lòng liên hệ trung tâm để được hỗ trợ.";

export async function requestParentPhoneChangeOtp(
  rawPhone: string,
): Promise<{ ok: boolean; error?: string; cooldownSec?: number }> {
  const user = await requireParent();
  if (!user) return { ok: false, error: "Chưa đăng nhập" };
  if (await chuaCoCon(user.id)) return { ok: false, error: TB_CHUA_DOI_SO };
  const res = await requestParentPhoneChange(user.id, rawPhone);
  return res.ok
    ? { ok: true, cooldownSec: res.cooldownSec }
    : { ok: false, error: res.error };
}

export async function confirmParentPhoneChangeAction(input: {
  newPhone: string;
  code: string;
}): Promise<{ ok: boolean; error?: string }> {
  const user = await requireParent();
  if (!user) return { ok: false, error: "Chưa đăng nhập" };
  if (await chuaCoCon(user.id)) return { ok: false, error: TB_CHUA_DOI_SO };
  const res = await confirmParentPhoneChange(
    user.id,
    input.newPhone,
    input.code,
  );
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath("/portal/ho-so");
  revalidatePath("/portal");
  return { ok: true };
}
