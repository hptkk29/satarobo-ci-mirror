import "server-only";
import { Resend } from "resend";
import { canonicalPhone } from "@/lib/phone";
import { laProductionThat } from "@/lib/security/client-ip";
import type { OtpSendInput } from "./provider-types";

/**
 * BẢN SAO MÃ OTP CHO NGƯỜI KIỂM THỬ — chỉ môi trường TEST (Owner 27/12/2026: «làm cách gửi mã TEST về email đi»).
 *
 * TEST không được giữ khoá Zalo của PROD (REL-14: refresh_token xoay vòng, hai nơi dùng là giết lẫn nhau) nên ZNS ở TEST chạy MÔ PHỎNG
 * và mã không tới tay ai. Ở đây chỉ gửi THÊM một bản sao tới hộp thư khai trong env của máy chủ. KHÔNG phải kênh gửi OTP: không ghi
 * `OtpDeliveryLog`, không đổi kết quả gửi, nên không thành bằng chứng giữ số và người gọi không phân biệt được số có hay không trong danh sách.
 *
 * Chỉ gửi khi đủ CẢ BỐN: `VERCEL_ENV` đúng bằng "preview" (danh sách cho phép; thiếu/lạ = tắt) · lượt ZNS là mô phỏng (nơi gọi kiểm) ·
 * số nằm trong `OTP_KIEM_THU_SDT` · đủ hộp thư, người gửi và khoá Resend RIÊNG. Khoá riêng vì đặt `RESEND_API_KEY` chung ở TEST là bật luôn
 * hàng đợi thư gửi cho khách thật. Không đi qua `sendEmail` vì hàm đó lưu nguyên văn mã vào `EmailLog`.
 */
const TEN_BIEN = ["OTP_KIEM_THU_SDT", "OTP_KIEM_THU_EMAIL", "OTP_KIEM_THU_EMAIL_GUI_TU", "OTP_KIEM_THU_RESEND_API_KEY"] as const;

// Cùng luật với OTP_TEST_FIXED_CODE: production thật mà thấy biến này thì nổ ngay lúc nạp, không chờ tới lượt gửi đầu tiên.
if (laProductionThat() && TEN_BIEN.some((k) => process.env[k])) {
  throw new Error("OTP_KIEM_THU_* đang được đặt trên production — cửa này gửi mã OTP của phụ huynh sang hộp thư khác. Gỡ biến env rồi deploy lại.");
}

const CHO_TOI_DA_MS = 8_000;

/** Đúng hộp thư thử, hoặc bí danh `ten+gi-do@` của chính nó (cùng một hộp thư). */
function laHopThuThu(target: string, den: string): boolean {
  return target.trim().toLowerCase().replace(/\+[^@]*@/, "@") === den.toLowerCase();
}

/**
 * Mã gửi tới EMAIL ở TEST (Owner 28/12/2026): chỉ khi người nhận chính là hộp thư thử `OTP_KIEM_THU_EMAIL`. `true` = đã gửi tới đúng người nhận;
 * `false` = không thuộc diện này hoặc gửi hỏng ⇒ nơi gọi đi đường gửi thường. Cùng khoá riêng và cùng cổng `preview` với bản sao mã Zalo.
 */
export async function guiMaToiHopThuThu({ target, code, minutesValid }: Pick<OtpSendInput, "target" | "code" | "minutesValid">): Promise<boolean> {
  if (process.env.VERCEL_ENV !== "preview") return false;
  const [, den, tu, khoa] = TEN_BIEN.map((k) => process.env[k]?.trim() ?? "");
  if (!den || !tu || !khoa || !laHopThuThu(target, den)) return false;
  return gui(khoa, tu, target.trim(), `Mã xác minh trên máy chủ TEST: ${code}\nMã có hiệu lực trong ${minutesValid} phút.`);
}

export async function guiBanSaoMaKiemThu({ target, code, minutesValid }: Pick<OtpSendInput, "target" | "code" | "minutesValid">): Promise<void> {
  if (process.env.VERCEL_ENV !== "preview") return;
  const [dsSdt, den, tu, khoa] = TEN_BIEN.map((k) => process.env[k]?.trim() ?? "");
  if (!dsSdt || !den || !tu || !khoa) return;
  const so = canonicalPhone(target);
  if (!so || !dsSdt.split(",").some((s) => canonicalPhone(s.trim()) === so)) return;

  await gui(khoa, tu, den, `Mã xác minh trên máy chủ TEST: ${code}\nSố kết thúc bằng ${so.slice(-3)}. Mã có hiệu lực trong ${minutesValid} phút.`);
}

async function gui(khoa: string, tu: string, den: string, text: string): Promise<boolean> {
  let hen: ReturnType<typeof setTimeout> | undefined;
  try {
    const kq = await Promise.race([
      new Resend(khoa).emails.send({
        from: tu,
        to: den,
        subject: "[TEST] Mã xác minh Sata Robo",
        text,
      }),
      new Promise<never>((_, tuChoi) => {
        hen = setTimeout(() => tuChoi(new Error("quá giờ")), CHO_TOI_DA_MS);
      }),
    ]);
    // Chỉ ghi TÊN lỗi: thông điệp của Resend có thể chứa địa chỉ nhận.
    if (kq.error) console.warn(`[otp:kiem-thu] không gửi được bản sao mã: ${kq.error.name}`);
    return !kq.error;
  } catch {
    console.warn("[otp:kiem-thu] không gửi được bản sao mã: lỗi mạng hoặc quá giờ");
    return false;
  } finally {
    clearTimeout(hen);
  }
}
