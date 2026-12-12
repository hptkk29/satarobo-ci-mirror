import "server-only";
import { db } from "@/lib/db";
import { canonicalPhone } from "@/lib/phone";
import { requestOtp, verifyAndConsumeOtp } from "@/lib/otp/service";
import { coDauFaHeThong } from "@/lib/parents/mat-khau-khoi-tao";
import { maDaGuiQuaZaloToiSo } from "@/lib/parents/bang-chung-sdt";
import { logUserAudit } from "@/lib/audit/log";
import { describeOtpSendError } from "@/lib/otp/messages";
import { ghiPhTrongTx } from "@/lib/portal/ghi-ho-so-ph";

// =============================================================================
// AUTH-SĐT P6 — ĐỔI SỐ ĐIỆN THOẠI ĐĂNG NHẬP (có kiểm soát).
//
// Sau P5, `User.phone` là định danh đăng nhập (@unique) và là nơi nhận OTP. Vì
// vậy nó KHÔNG được nằm chung với các ô hồ sơ gõ tự do (trước P6, form hồ sơ
// portal ghi thẳng SĐT `max(20)` không chuẩn hoá xuống mọi Student của hộ).
// Luồng đúng gồm 2 bước:
//   1. Gửi OTP tới **SỐ MỚI** — mã tới được số đó chính là bằng chứng phụ huynh
//      đang cầm nó. Gửi tới số CŨ thì chỉ chứng minh cái đã biết, và ai chiếm
//      được phiên sẽ đổi được sang số bất kỳ.
//   2. Nhập mã → cập nhật `User.phone` + `phoneVerifiedAt` (CHỈ khi mã đã gửi qua Zalo tới số mới — xem CAO-X ở dưới) và ĐỒNG BỘ toàn bộ
//      `Student.parentPhone` trong CÙNG một transaction (một nguồn sự thật).
//
// Đặt ở `lib/` vì `app/(portal)/**` KHÔNG được import `@/lib/db` trần (ESLint),
// mà việc này phải tra/ghi bảng User của NGƯỜI KHÁC (kiểm trùng số) — ngoài phạm
// vi `portalDb` (nó lo cách ly dữ liệu học viên).
// =============================================================================

export type PhoneChangeResult = { ok: true; cooldownSec?: number } | { ok: false; error: string };

/** Chuẩn hoá + loại số cố định (ZNS không gửi vào số bàn, mà đây là số nhận OTP). */
function parseNewPhone(raw: string): string | null {
  return canonicalPhone(raw);
}

export async function requestParentPhoneChange(
  userId: string,
  rawPhone: string,
): Promise<PhoneChangeResult> {
  const newPhone = parseNewPhone(rawPhone);
  if (!newPhone) return { ok: false, error: "Số điện thoại di động không hợp lệ" };

  const me = await db.user.findUnique({ where: { id: userId }, select: { phone: true } });
  if (me?.phone === newPhone) return { ok: false, error: "Số mới trùng số hiện tại." };

  // Đụng `@unique` ở bước ghi thì đã tốn một tin ZNS rồi mới báo lỗi — chặn sớm.
  // Ở đây nói thật được: người dùng ĐÃ đăng nhập nên không phải oracle liệt kê.
  const taken = await db.user.findUnique({ where: { phone: newPhone }, select: { id: true } });
  if (taken) return { ok: false, error: "Số này đã dùng cho một tài khoản khác." };

  // FA W4 F-OOS-1 — tài khoản do luồng gia đình cấp có email chỉ chứng minh bằng LIÊN KẾT: mã đổi SĐT KHÔNG được rơi sang email dự phòng (người gõ SĐT của người khác
  // sẽ nhận mã ở hòm thư của mình rồi «chứng minh» số đó). Không kiểm được dấu ⇒ coi là có (chặt hơn). Tài khoản cũ: hành vi không đổi.
  const laTkFa = await coDauFaHeThong(userId).catch(() => true);
  const res = await requestOtp({ target: newPhone, purpose: "CHANGE_CONTACT", userId, khongDuPhongEmail: laTkFa });
  if (!res.ok) {
    // P6-D — không ném chuỗi kỹ thuật (`ZNS_NO_ZALO_ACCOUNT:ZNS_ERR_-118:…`) vào
    // mặt phụ huynh. Cooldown/hạn mức đã là câu tiếng Việt sẵn nên giữ nguyên;
    // chỉ dịch nhóm lỗi của kênh gửi.
    const raw = res.error ?? "";
    const advice = raw.includes("ZNS_") || raw.includes("ZALO_")
      ? describeOtpSendError(raw).message
      : raw || "Không gửi được mã. Thử lại sau.";
    return { ok: false, error: advice };
  }
  return { ok: true, cooldownSec: res.cooldownSec };
}

export async function confirmParentPhoneChange(
  userId: string,
  rawPhone: string,
  code: string,
): Promise<PhoneChangeResult> {
  const newPhone = parseNewPhone(rawPhone);
  if (!newPhone) return { ok: false, error: "Số điện thoại không hợp lệ" };
  if (!/^\d{6}$/.test(code.trim())) return { ok: false, error: "Mã gồm 6 chữ số" };

  const v = await verifyAndConsumeOtp({
    target: newPhone,
    purpose: "CHANGE_CONTACT",
    code: code.trim(),
  });
  if (!v.ok) return { ok: false, error: v.error ?? "Mã không đúng" };
  // FA W4 F-OOS-1 (lớp hai) — với tài khoản gia đình, mã chỉ có giá trị khi chính `OtpRequest` đó đã gửi THẬT qua Zalo tới đúng số mới (mã phát khi còn dự phòng email / cấp tại quầy không tính).
  const daQuaZalo = await maDaGuiQuaZaloToiSo(v.otpId, newPhone).catch(() => false);
  if (await coDauFaHeThong(userId).catch(() => true)) {
    if (!daQuaZalo) return { ok: false, error: "Mã không đúng" };
  }

  // Kiểm lại NGAY TRƯỚC khi ghi: giữa lúc gửi mã và lúc nhập mã, số kia có thể đã
  // bị chiếm (đường cấp tài khoản theo SĐT chạy song song).
  const taken = await db.user.findFirst({
    where: { phone: newPhone, id: { not: userId } },
    select: { id: true },
  });
  if (taken) return { ok: false, error: "Số này vừa được dùng cho tài khoản khác." };

  try {
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        // FA2 W6 CAO-X (L5-A): CHỈ mã đã gửi THẬT qua Zalo tới CHÍNH số mới mới chứng minh người nhập đang giữ số ⇒ mới đặt `phoneVerifiedAt`. Mã rơi về email dự phòng (ZNS lỗi / số không
        // có Zalo) chỉ chứng minh người nhập giữ EMAIL của họ, không phải số ⇒ vẫn đổi số (hành vi cũ) nhưng `phoneVerifiedAt = null`: không cổng «SĐT đã xác minh» nào (CRM W6b, kho quà,
        // G1) tin số đó. Đổi số bằng OTP Zalo tới số mới (đường hợp lệ) và TK gia đình (đã đòi Zalo ở trên) không đổi.
        data: { phone: newPhone, phoneVerifiedAt: daQuaZalo ? new Date() : null },
      });
      // Đồng bộ trong CÙNG transaction — nửa vời ở đây đúng bằng cái lệch dữ liệu
      // mà P6 sinh ra để dập.
      // 14/11/2026 — đi qua lối ghi chung của cổng PH để số mới cũng dội sang phiếu lead nguồn + anh chị
      // em (`Lead.phone` ↔ `Student.parentPhone`). Phiếu lead cùng SĐT CŨ nhưng chưa nối học viên nào thì
      // KHÔNG đổi hộ (`soDienThoai: null`): không chắc nó là của người này.
      await ghiPhTrongTx({
        tx,
        userId,
        soDienThoai: null,
        data: { parentPhone: newPhone },
        doi: { parentPhone: newPhone },
        actor: { id: userId, name: "Phụ huynh (tự đổi SĐT)" },
        lyDo: "Phụ huynh đổi SĐT đăng nhập qua OTP — đồng bộ sang phiếu lead",
      });
    });
  } catch {
    return { ok: false, error: "Không đổi được số điện thoại. Vui lòng thử lại." };
  }

  await logUserAudit({
    userId,
    action: "UPDATE",
    actorId: userId,
    actorName: "Phụ huynh (tự đổi SĐT)",
    changedFields: ["phone", "phoneVerifiedAt"],
    reason: "Đổi SĐT đăng nhập qua OTP CHANGE_CONTACT",
  }).catch(() => {});

  return { ok: true };
}
