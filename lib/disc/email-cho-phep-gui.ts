/**
 * CỔNG «ĐƯỢC PHÉP GỬI THƯ THẬT» dùng chung cho ba thư của Góc gia đình (E01 hồ sơ DISC · E02 cẩm nang Sức khỏe · E03 bộ tài liệu Tủ sách). THUẦN: `env` được tiêm.
 * Chỉ thị Owner 02/12 (P0): TEST không cần cấu hình gửi thật; TUYỆT ĐỐI không báo «đã gửi» khi chưa có cấu hình; môi trường TEST mà allowlist chưa đặt ⇒ KHÔNG gửi.
 *
 * Thứ tự (mọi lớp đều FAIL-CLOSED):
 *   1. Chưa có khoá nhà cung cấp (`RESEND_API_KEY` trống) ⇒ `CHUA_CAU_HINH_GUI`. Hỏi TRƯỚC khi giành lượt/ghi trạng thái/tiêu hạn mức: PH nhận lời nói thật «chưa thể gửi lúc này».
 *   2. Môi trường TEST/không phải production thật (CÙNG cách nhận diện với `chan-gui-hoa-don.ts`: host `test.*` hoặc không phải production) ⇒ BẮT BUỘC có allowlist
 *      (`GGD_EMAIL_ALLOWLIST`); allowlist chưa đặt/rỗng ⇒ `CHUA_CAU_HINH_GUI`; địa chỉ không nằm trong allowlist ⇒ `NGOAI_DANH_SACH`.
 *   3. PROD: allowlist KHÔNG bắt buộc; nếu ai đó ĐÃ đặt (khác rỗng) thì vẫn áp (cấu hình tường minh thắng, thà chặn thừa còn hơn gửi thừa).
 *
 * `GGD_EMAIL_ALLOWLIST` = danh sách phân tách bằng dấu phẩy / chấm phẩy / khoảng trắng; mỗi mục là MỘT địa chỉ đầy đủ (so không phân biệt hoa thường) hoặc `@miền`
 * (đúng miền đó, không gồm tên miền con). Không ký tự đại diện. Đây KHÔNG phải công tắc «cho phép gửi thật» chung (xem ghi chú `chan-gui-hoa-don.ts`): nó chỉ thu HẸP
 * tập người nhận của ba thư này, và vắng nó ở TEST thì không gửi gì.
 *
 * Với nơi gọi: cả hai mã lỗi đều đi tới người dùng thành MỘT lời «Chưa thể gửi … qua email lúc này» (không lộ có allowlist hay không); kết quả/tài liệu trên web không mất.
 */
import { chanGuiEmailHoaDon } from "@/lib/email/chan-gui-hoa-don";
import type { BienMoiTruong } from "@/lib/security/client-ip";

export const BIEN_ALLOWLIST_EMAIL = "GGD_EMAIL_ALLOWLIST";

export type KetQuaChoPhepGui = { ok: true } | { ok: false; lyDo: "CHUA_CAU_HINH_GUI" | "NGOAI_DANH_SACH" };

/** Lời nói thật cho PH khi chưa gửi được vì cấu hình (cả hai mã lỗi dùng chung). */
export const THONG_BAO_CHUA_THE_GUI_HO_SO = "Chưa thể gửi hồ sơ qua email lúc này. Ba mẹ vẫn xem được kết quả trên website.";
export const THONG_BAO_CHUA_THE_GUI_TAI_LIEU = "Chưa thể gửi tài liệu qua email lúc này. Tài liệu vẫn mở được ngay trên web, không mất gì.";

export function docDanhSachChoPhep(env: BienMoiTruong = process.env): string[] {
  return (env[BIEN_ALLOWLIST_EMAIL] ?? "")
    .split(/[,;\s]+/)
    .map((x) => x.trim().toLowerCase())
    .filter((x) => x.length > 0);
}

function khop(email: string, muc: string): boolean {
  if (muc.startsWith("@")) return muc.length > 1 && email.endsWith(muc) && email.indexOf("@") === email.length - muc.length;
  return email === muc;
}

export function kiemTraDuocGui(emailDaChuanHoa: string, env: BienMoiTruong = process.env): KetQuaChoPhepGui {
  if (!env.RESEND_API_KEY?.trim()) return { ok: false, lyDo: "CHUA_CAU_HINH_GUI" };
  const ds = docDanhSachChoPhep(env);
  const laTest = chanGuiEmailHoaDon(env).chan;
  if (laTest && ds.length === 0) return { ok: false, lyDo: "CHUA_CAU_HINH_GUI" };
  if (ds.length > 0 && !ds.some((m) => khop(emailDaChuanHoa.trim().toLowerCase(), m))) return { ok: false, lyDo: "NGOAI_DANH_SACH" };
  return { ok: true };
}
