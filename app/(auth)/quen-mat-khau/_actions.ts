"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { GO_GOOGLE_KHI_DAT_LAI, GOOGLE } from "@/lib/auth/google-ph";
import { kenhCuaMa, requestOtp, verifyAndConsumeOtp } from "@/lib/otp/service";
import { nhanKenhMa } from "@/lib/parents/khoi-phuc-tai-quay";
import { isParentCounterResetEnabled } from "@/lib/flags";
import { logUserAudit } from "@/lib/audit/log";
import { writeAudit } from "@/lib/audit/audit-log";
import { rateLimit } from "@/lib/rate-limit";
import { getRequestMetadata } from "@/lib/audit/headers";
import { getSetting } from "@/lib/settings/service";
import { activationIdentifierSchema } from "@/lib/validators/auth";
import { canonicalPhone, phoneVariants } from "@/lib/phone";
import { coDauFaHeThong, voHieuMatKhauKhoiTao } from "@/lib/parents/mat-khau-khoi-tao";
import { maDaGuiQuaZaloToiSo } from "@/lib/parents/bang-chung-sdt";
import { canTiepQuanTkFa, duLieuTiepQuan } from "@/lib/parents/tiep-quan-tk-fa";
import { guiThuBaoTiepQuan } from "@/lib/parents/thu-cap-tai-khoan";

// =============================================================================
// AUTH-SĐT P6 — quên mật khẩu qua OTP (`OtpPurpose.RESET`).
//
// Enum RESET đã khai từ lâu nhưng KHÔNG có call-site nào — trước P5 điều đó chỉ
// gây bất tiện, sau P5 nó thành lỗ hổng thật: phụ huynh cấp tài khoản bằng SĐT,
// KHÔNG có email, quên mật khẩu ⇒ mất hẳn đường vào hệ thống.
//
// Định danh dùng chung khuôn với /login (P3) và /kich-hoat (P5): SĐT hoặc email,
// kênh gửi tự chọn theo loại target (SĐT → Zalo ZNS, email → Resend).
// =============================================================================

type Result = { ok: boolean; error?: string; cooldownSec?: number };

/** Xem ghi chú cùng tên ở kich-hoat/_actions.ts — KHÔNG dùng OR để né `{phone:null}`. */
function identityWhere(identifier: string): { phone: string } | { email: string } {
  const canonical = canonicalPhone(identifier);
  return canonical ? { phone: canonical } : { email: identifier };
}

/** AUTH-SĐT P0 §3.4 — sàn thời gian phản hồi, chống oracle đo bằng đồng hồ. */
const MIN_RESPONSE_MS = 900;

async function padTiming(startedAt: number): Promise<void> {
  const remaining = MIN_RESPONSE_MS - (Date.now() - startedAt);
  if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));
}

/**
 * Bước 1 — gửi OTP đặt lại mật khẩu.
 *
 * Cùng kỷ luật với `/kich-hoat` (Server Action CÔNG KHAI): rate-limit theo IP và
 * **phản hồi đồng nhất** cho mọi nhánh phụ thuộc target. Ở đây điều đó còn quan
 * trọng hơn: màn quên mật khẩu là nơi tự nhiên nhất để dò xem một SĐT có phải
 * khách hàng của trung tâm hay không.
 */
export async function requestPasswordResetOtp(rawIdentifier: string): Promise<Result> {
  const startedAt = Date.now();

  const parsed = activationIdentifierSchema.safeParse(rawIdentifier);
  if (!parsed.success) return { ok: false, error: "Số điện thoại hoặc email không hợp lệ" };
  const identifier = parsed.data;

  const [cooldownSec, ipMaxPerHour] = await Promise.all([
    getSetting("otp.resendCooldownSec"),
    getSetting("otp.ipMaxPerHour"),
  ]);

  const { ip } = await getRequestMetadata();
  const rl = await rateLimit({
    key: `otp:reset:ip:${ip ?? "unknown"}`,
    max: ipMaxPerHour,
    windowMs: 60 * 60_000,
  });
  if (!rl.success) {
    await padTiming(startedAt);
    return { ok: false, error: "Bạn đã yêu cầu mã quá nhiều lần. Vui lòng thử lại sau 1 giờ." };
  }

  const generic: Result = { ok: true, cooldownSec };

  const user = await db.user.findUnique({
    where: identityWhere(identifier),
    select: { id: true, accountStatus: true, deletedAt: true, isActive: true, phoneVerifiedAt: true },
  });

  // Tài khoản chưa kích hoạt CỐ Ý cũng rơi vào generic: nó chưa có mật khẩu để
  // "đặt lại", và nói thật ("tài khoản chưa kích hoạt") là dựng lại đúng cái
  // oracle liệt kê mà P0 đã bịt. Màn hình bù bằng dòng hướng dẫn tĩnh.
  if (!user || user.deletedAt || !user.isActive || user.accountStatus !== "ACTIVE") {
    await padTiming(startedAt);
    return generic;
  }

  // FA W4 F-A (W6b) — số CHƯA xác minh của tài khoản gia đình: mã RESET KHÔNG được rơi sang email dự phòng (đó là email của người đã gõ số, có thể là kẻ chiếm).
  // Chỉ Zalo tới đúng số mới là bằng chứng chủ số. Lỗi khi kiểm ⇒ coi như cần chặn (fail-closed).
  let khongDuPhongEmail = false;
  if (canonicalPhone(identifier) !== null && user.phoneVerifiedAt === null) {
    khongDuPhongEmail = await coDauFaHeThong(user.id).catch(() => true);
  }
  const res = await requestOtp({ target: identifier, purpose: "RESET", userId: user.id, khongDuPhongEmail });

  // Chỉ ngắt TOÀN HỆ THỐNG (trần ngày / kill-switch) mới được nói thật — nó không
  // phụ thuộc target nên không lộ gì, mà im lặng thì phụ huynh ngồi đợi mã không
  // bao giờ tới.
  if (!res.ok && res.systemHalt) {
    await padTiming(startedAt);
    return { ok: false, error: res.error };
  }
  if (!res.ok) {
    console.warn(`[otp:reset] không gửi được cho user ${user.id}: ${res.error}`);
    await padTiming(startedAt);
    return generic;
  }

  await logUserAudit({
    userId: user.id,
    action: "UPDATE",
    actorId: null,
    actorName: "Hệ thống (OTP)",
    changedFields: ["otpReset"],
    reason: "Gửi OTP đặt lại mật khẩu",
  }).catch(() => {});

  await padTiming(startedAt);
  return generic;
}

const resetSchema = z.object({
  identifier: activationIdentifierSchema,
  code: z.string().trim().regex(/^\d{6}$/, "Mã gồm 6 chữ số"),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự"),
});

/**
 * Bước 2 — verify OTP + đặt mật khẩu mới.
 *
 * ⚠️ Mã và mật khẩu mới BẮT BUỘC nằm trên CÙNG một màn (nợ UX của QĐ P0-a):
 * `verifyAndConsumeOtp` gộp verify+consume thành một thao tác nguyên tử nên
 * KHÔNG còn trạng thái "đã verify, chưa consume" để chia hai bước. Muốn tách
 * bước thì phải đổi sang phương án (B) — đừng khôi phục `verifiedAt` hai pha.
 */
/** Vô hiệu MỌI OtpRequest chưa tiêu của số (mọi dạng viết) và của tài khoản — dùng trong giao dịch tiếp quản F6. */
async function huyOtpTreoSauTiepQuan(
  tx: Pick<typeof db, "otpRequest">,
  p: { userId: string; identifier: string; now: Date },
): Promise<void> {
  const bien = new Set<string>([p.identifier]);
  for (const v of phoneVariants(p.identifier)) bien.add(v);
  await tx.otpRequest.updateMany({
    where: { consumedAt: null, OR: [{ userId: p.userId }, { target: { in: [...bien] } }] },
    data: { consumedAt: p.now },
  });
}

export async function resetPassword(input: unknown): Promise<Result> {
  const parsed = resetSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  }
  const { identifier, code, password } = parsed.data;

  // Verify TRƯỚC mọi câu trả lời phụ thuộc tài khoản — muốn chạm tới các thông
  // điệp bên dưới thì phải có mã đúng trong tay.
  const v = await verifyAndConsumeOtp({ target: identifier, purpose: "RESET", code });
  if (!v.ok) return { ok: false, error: v.error };
  // 16/12/2026 — mã khôi phục do nhân viên cấp TẠI QUẦY (kênh OFFLINE) chỉ có hiệu lực khi cờ còn bật: tắt cờ là rút ngay cả mã đã phát.
  const kenh = await kenhCuaMa(v.otpId);
  const maTaiQuay = kenh === "OFFLINE";
  // Không đọc được kênh (null) ⇒ không biết có phải mã quầy không ⇒ đi cổng CHẶT như mã quầy (fail-closed khi cờ tắt).
  if ((maTaiQuay || kenh === null) && !isParentCounterResetEnabled()) {
    return { ok: false, error: "Không đặt lại được mật khẩu. Vui lòng liên hệ trung tâm." };
  }

  const user = await db.user.findUnique({
    where: identityWhere(identifier),
    select: { id: true, accountStatus: true, isActive: true, deletedAt: true, phoneVerifiedAt: true, email: true, createdAt: true, accounts: { where: { provider: GOOGLE }, select: { id: true } } },
  });
  if (!user || user.deletedAt || !user.isActive || user.accountStatus !== "ACTIVE") {
    return { ok: false, error: "Không đặt lại được mật khẩu. Vui lòng liên hệ trung tâm." };
  }

  // FA W4 F6 — TK do luồng gia đình cấp (số chưa xác minh) + mã ĐÃ gửi THẬT qua Zalo tới đúng số ⇒ chủ số lấy lại tài khoản: set phoneVerifiedAt, xoá email người chiếm.
  // Lỗi khi kiểm ⇒ KHÔNG tiếp quản (đặt lại mật khẩu thường vẫn chạy; không nới quyền).
  const sdtChuan = canonicalPhone(identifier);
  let tkFa = false;
  let tiepQuan = false;
  try {
    tkFa = await coDauFaHeThong(user.id);
    tiepQuan = canTiepQuanTkFa({
      coDauFa: tkFa,
      phoneVerifiedAt: user.phoneVerifiedAt,
      kenhLaSdt: sdtChuan !== null,
      coBangChungZalo: tkFa && sdtChuan !== null && user.phoneVerifiedAt === null ? await maDaGuiQuaZaloToiSo(v.otpId, sdtChuan) : false,
    });
  } catch {
    tiepQuan = false;
  }

  const hashed = await bcrypt.hash(password, 10);
  // L5-3: tài khoản KHÔNG do luồng gia đình cấp (hoặc cờ TẮT) ⇒ đúng MỘT `db.user.update` như bản gốc (không giao dịch, không truy vấn thêm).
  const dataMatKhau = {
        password: hashed,
        // Ép đăng xuất MỌI thiết bị. Không có dòng này thì kẻ đang giữ phiên cũ
        // vẫn ở nguyên trong tài khoản tới 30 ngày (JWT mặc định, lib/auth.ts:60
        // không đặt maxAge) — tức "đổi mật khẩu" không đuổi được ai, đúng lúc
        // người dùng đổi vì nghi bị chiếm tài khoản.
        tokenVersion: { increment: 1 },
        // Người dùng tự đặt mật khẩu này ⇒ không bắt đổi lại lần đăng nhập kế.
        mustChangePassword: false,
        ...GO_GOOGLE_KHI_DAT_LAI,
        ...(tiepQuan ? duLieuTiepQuan(new Date()) : {}),
  };
  if (!tkFa) await db.user.update({ where: { id: user.id }, data: dataMatKhau });
  else
    await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: dataMatKhau });
    // Mật khẩu khởi tạo (nếu còn) hết hiệu lực cùng giao dịch — W5 cũng gọi hàm này khi đổi mật khẩu trong cổng.
    await voHieuMatKhauKhoiTao(user.id, tx);
    // FA W4 F-A (W6b) — tiếp quản: MỌI mã OTP còn treo của số này / của tài khoản này (mọi mục đích, kể cả mã đã phát sang email kẻ chiếm) chết CÙNG giao dịch.
    // Mã vừa dùng đã consumed; còn lại là các mã cũ chưa tiêu mà `verifyAndConsumeOtp` sẽ chọn tiếp.
    if (tiepQuan) {
      await huyOtpTreoSauTiepQuan(tx, { userId: user.id, identifier, now: new Date() });
      // L5-1 — học viên đã ghi danh KHÔNG gắn phụ huynh vì SĐT bị chiếm (đường tiền/ghi danh không chặn): chủ số vừa chứng minh bằng Zalo ⇒ gắn lại cùng giao dịch.
      // N1 (W6b lần 2) — THU HẸP: chỉ học viên PHÁT SINH TỪ LÚC tài khoản FA giữ số (createdAt >= User.createdAt — tài khoản FA luôn được tạo mới, nên đây là mốc cấp) VÀ chưa gắn phụ huynh VÀ khớp SĐT.
      // Hồ sơ có TRƯỚC mốc (nhập tay cũ, số tái sử dụng, nhà dùng chung số) KHÔNG tự gắn — nhân viên xử lý theo canhBao. Mỗi lần gắn có audit (id học viên, KHÔNG PII).
      const caiGan = await tx.student.findMany({
        where: { parentUserId: null, deletedAt: null, parentPhone: { in: phoneVariants(identifier) }, createdAt: { gte: user.createdAt } },
        select: { id: true },
      });
      if (caiGan.length > 0) {
        const studentIds = caiGan.map((s) => s.id);
        const r = await tx.student.updateMany({ where: { id: { in: studentIds }, parentUserId: null }, data: { parentUserId: user.id } });
        await writeAudit({
          actor: { id: user.id, name: "Người dùng (quên mật khẩu)" },
          module: "parents",
          entityType: "User",
          entityId: user.id,
          action: "RELINK_STUDENTS_AFTER_TAKEOVER",
          newValues: { soHocVien: r.count, studentIds: studentIds.slice(0, 50) },
          reason: "Chủ số lấy lại tài khoản gia đình bằng Zalo — gắn lại học viên ghi danh khi số bị chiếm (L5-1)",
          tx,
        });
      }
    }
  });
  // 16/12/2026 — đặt lại xong ⇒ MỌI mã RESET còn treo của tài khoản / của số này chết (trước đây chỉ nhánh tiếp quản FA làm việc này).
  // Sau phép ghi mật khẩu: lỗi ở đây không được biến lần đặt lại thành công thành câu báo lỗi — ghi cảnh báo để soát.
  const bienSo = new Set<string>([identifier, ...phoneVariants(identifier)]);
  await db.otpRequest
    .updateMany({ where: { purpose: "RESET", consumedAt: null, OR: [{ userId: user.id }, { target: { in: [...bienSo] } }] }, data: { consumedAt: new Date() } })
    .catch((e: unknown) => console.warn(`[otp:reset] không huỷ được mã còn treo của user ${user.id}: ${String(e)}`));

  // L5-2 — báo email CŨ (không mật khẩu, không dữ liệu) rằng chủ số đã lấy lại tài khoản. Sau commit, không ném, không chặn phản hồi.
  if (tiepQuan && user.email) await guiThuBaoTiepQuan({ email: user.email }).catch(() => {});

  await logUserAudit({
    userId: user.id,
    action: "PASSWORD_RESET",
    actorId: user.id,
    actorName: "Người dùng (quên mật khẩu)",
    // KHÔNG log oldValues/newValues — không để hash rơi vào audit.
    changedFields: ["password", "tokenVersion", ...(tiepQuan ? ["phoneVerifiedAt", "email", "emailVerified"] : []), ...(user.accounts.length > 0 ? ["accounts.google"] : [])],
    // 16/12/2026 — nhãn theo KÊNH THẬT của mã, không theo loại định danh.
    reason: `Đặt lại mật khẩu qua ${nhanKenhMa(kenh, canonicalPhone(identifier) !== null)}`,
  }).catch(() => {});
  // Mã tại quầy: thêm một dòng AuditLog hợp nhất (dòng cấp mã ở phía admin ghi người cấp + lý do; dòng này ghi lúc phụ huynh dùng mã).
  if (maTaiQuay) {
    await writeAudit({
      actor: { id: user.id, name: "Phụ huynh (mã khôi phục tại quầy)" },
      module: "parents",
      entityType: "User",
      entityId: user.id,
      action: "COUNTER_RESET_CODE_USED",
      changedFields: ["password", "tokenVersion"],
      newValues: { otpId: v.otpId },
      reason: "Phụ huynh tự đặt mật khẩu mới bằng mã khôi phục nhân viên cấp tại quầy",
    }).catch(() => {});
  }

  return { ok: true };
}
