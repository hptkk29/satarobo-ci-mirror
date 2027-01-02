/**
 * CỔNG «ĐƯỢC PHÉP GỬI THƯ THẬT» dùng chung cho ba thư của Góc gia đình (E01 hồ sơ DISC · E02 cẩm nang Sức khỏe · E03 bộ tài liệu Tủ sách). THUẦN: `env` được tiêm.
 * Chỉ thị Owner 02/12 (P0): TEST không cần cấu hình gửi thật; TUYỆT ĐỐI không báo «đã gửi» khi chưa có cấu hình; allowlist chưa đặt ⇒ KHÔNG gửi.
 * Owner 06/12 (FLAG-AUDIT-0512 L3): «allowlist vắng/rỗng KHÔNG được gửi email tùy ý» ⇒ fail-closed Ở MỌI MÔI TRƯỜNG, kể cả PROD (trước đó PROD vắng allowlist ⇒ cho gửi).
 * [ĐẢO 19/12/2026 — Owner: «mở thư DISC cho mọi khách», kèm phản hồi khách không nhận được cẩm nang Sức khoẻ] PRODUCTION THẬT (`chanGuiEmailHoaDon`:
 * `VERCEL_ENV=production` và host ứng dụng không phải `test.*`) ⇒ KHÔNG cần allowlist, gửi tới mọi địa chỉ khách nhập. Mọi môi trường khác GIỮ fail-closed
 * (TEST/dev vẫn phải liệt kê địa chỉ — chỉ thị 02/12 không đổi). Trần theo địa chỉ + chặn tần suất theo IP ở nơi gọi vẫn chạy trước nhà cung cấp.
 *
 * Thứ tự (mọi lớp đều FAIL-CLOSED):
 *   1. Chưa có khoá nhà cung cấp (`RESEND_API_KEY` trống) ⇒ `CHUA_CAU_HINH_GUI`. Hỏi TRƯỚC khi giành lượt/ghi trạng thái/tiêu hạn mức: PH nhận lời nói thật «chưa thể gửi lúc này».
 *   2. Allowlist (`GGD_EMAIL_ALLOWLIST`) BẮT BUỘC ở mọi môi trường: chưa đặt/rỗng ⇒ `CHUA_CAU_HINH_GUI`; địa chỉ không nằm trong allowlist ⇒ `NGOAI_DANH_SACH`.
 *
 * `GGD_EMAIL_ALLOWLIST` = danh sách phân tách bằng dấu phẩy / chấm phẩy / khoảng trắng; mỗi mục là MỘT địa chỉ đầy đủ (so không phân biệt hoa thường) hoặc `@miền`
 * (đúng miền đó, không gồm tên miền con). Không ký tự đại diện, KHÔNG có cơ chế «cho phép tất cả» — muốn gửi cho phụ huynh thật phải liệt kê địa chỉ/miền. Đây KHÔNG phải
 * công tắc «cho phép gửi thật» chung (xem ghi chú `chan-gui-hoa-don.ts`): nó chỉ thu HẸP tập người nhận của ba thư này, và vắng nó thì không gửi gì.
 *
 * Với nơi gọi: cả hai mã lỗi đều đi tới người dùng thành MỘT lời «Chưa thể gửi … qua email lúc này» (không lộ có allowlist hay không); kết quả/tài liệu trên web không mất.
 */
import type { BienMoiTruong } from "@/lib/security/client-ip";
import { isDiscEmailSendEnabled } from "@/lib/flags";
import { chanGuiEmailHoaDon } from "@/lib/email/chan-gui-hoa-don";
import type { CongGuiThu } from "./email-ho-so";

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

/** [ĐẢO 19/12/2026] Môi trường gửi thư Góc gia đình cho MỌI địa chỉ: chỉ production thật (MỘT nguồn với chặn email hoá đơn / cấp tài khoản). */
export function moChoMoiDiaChi(env: BienMoiTruong = process.env): boolean {
  return !chanGuiEmailHoaDon(env).chan;
}

export function kiemTraDuocGui(emailDaChuanHoa: string, env: BienMoiTruong = process.env): KetQuaChoPhepGui {
  if (!env.RESEND_API_KEY?.trim()) return { ok: false, lyDo: "CHUA_CAU_HINH_GUI" };
  if (moChoMoiDiaChi(env)) return { ok: true };
  const ds = docDanhSachChoPhep(env);
  if (ds.length === 0) return { ok: false, lyDo: "CHUA_CAU_HINH_GUI" };
  if (!ds.some((m) => khop(emailDaChuanHoa.trim().toLowerCase(), m))) return { ok: false, lyDo: "NGOAI_DANH_SACH" };
  return { ok: true };
}

/** Mục allowlist là MỘT địa chỉ cụ thể (không `@miền`, không ký tự đại diện). */
const DIA_CHI_CU_THE = /^[^@\s*?]+@[^@\s*?]+\.[^@\s*?]+$/;

/**
 * CỔNG GỬI THƯ của luồng DISC MỚI (E01 ở `/api/disc/gui-ho-so`) — quyết định Owner 06/12 (W15 D-2). Mọi lớp FAIL-CLOSED, theo thứ tự:
 *   1. cờ `DISC_EMAIL_SEND_ENABLED` khác đúng "true" ⇒ `CHUA_CAU_HINH_GUI` (mặc định: KHÔNG gửi thư nào);
 *   2. cổng chung `kiemTraDuocGui` (khoá nhà cung cấp + allowlist bắt buộc);
 *   3. CHỈ các mục là địa chỉ cụ thể được tính: mục `@miền` / `*` bị bỏ ⇒ không còn mục nào ⇒ `CHUA_CAU_HINH_GUI`; địa chỉ không có trong danh sách ⇒ `NGOAI_DANH_SACH`.
 * [ĐẢO 19/12/2026 — Owner «mở thư DISC cho mọi khách»] bước 3 CHỈ còn áp NGOÀI production thật: production thật (`moChoMoiDiaChi`) + cờ bật + khoá ⇒ gửi mọi địa chỉ.
 * Không áp cho thư V1 (xác minh email / báo cáo sau xác minh — hành vi `origin/main`) và E02/E03 (vẫn `kiemTraDuocGui` như #1442). Không phụ thuộc cờ V2.
 */
export function kiemTraDuocGuiDiscMoi(emailDaChuanHoa: string, env: BienMoiTruong = process.env): KetQuaChoPhepGui {
  if (!isDiscEmailSendEnabled(env)) return { ok: false, lyDo: "CHUA_CAU_HINH_GUI" };
  const chung = kiemTraDuocGui(emailDaChuanHoa, env);
  if (!chung.ok) return chung;
  if (moChoMoiDiaChi(env)) return { ok: true };
  const ds = docDanhSachChoPhep(env).filter((m) => DIA_CHI_CU_THE.test(m));
  if (ds.length === 0) return { ok: false, lyDo: "CHUA_CAU_HINH_GUI" };
  if (!ds.includes(emailDaChuanHoa.trim().toLowerCase())) return { ok: false, lyDo: "NGOAI_DANH_SACH" };
  return { ok: true };
}

/** Lớp phòng thủ thứ hai cho cổng gửi của DISC MỚI: hỏi lại `kiemTraDuocGuiDiscMoi` NGAY trước khi chạm nhà cung cấp (không ghi EmailLog khi bị chặn). */
export function chiGuiKhiChoPhepDiscMoi(gui: CongGuiThu, env: BienMoiTruong = process.env): CongGuiThu {
  return async (e) => (kiemTraDuocGuiDiscMoi(e.to, env).ok ? gui(e) : { ok: false, lyDo: "CHUA_CAU_HINH" });
}
