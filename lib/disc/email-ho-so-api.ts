/**
 * Hợp đồng phản hồi của `POST /api/disc/gui-ho-so` — THUẦN, dùng chung cho route và giao diện (kiểu `import type`).
 *
 * `DA_GUI` CHỈ khi nhà cung cấp email trả thành công. Không có mã nào nói «đã xếp hàng» thành «đã gửi»: luồng này gửi ĐỒNG BỘ nên chỉ có
 * `DA_GUI` (thành công thật) hoặc một mã lỗi. Mọi lỗi mang `coTheGuiLai` để giao diện biết có cho bấm gửi lại / sửa email hay không — KẾT QUẢ BÀI KHÔNG BAO GIỜ MẤT.
 */
import { cheEmail } from "./thong-bao";
import { THONG_BAO_CHUA_THE_GUI_HO_SO } from "./email-cho-phep-gui";
import { emailSchema, type KetQuaGuiHoSo, type LoiGuiHoSo } from "./email-ho-so";

export type LoiApiGuiHoSo = LoiGuiHoSo | "LUOT_KHONG_KHOP" | "PHIEN_KHONG_HOP_LE" | "QUA_NHIEU_YEU_CAU" | "BODY_QUA_LON" | "DU_LIEU_KHONG_HOP_LE" | "GUI_THAT_BAI";

export type PhanHoiGuiHoSo =
  | { ok: true; trangThai: "DA_GUI"; emailChe: string; trungLan: boolean }
  /** `thongBao` chỉ có ở `CHUA_BAT_GUI` (lời nói thật cho PH khi chưa có cấu hình gửi thật); các mã khác UI tự chọn lời theo `loi`. */
  | { ok: false; loi: LoiApiGuiHoSo; coTheGuiLai: boolean; thongBao?: string };

const STATUS: Record<LoiApiGuiHoSo, number> = {
  EMAIL_KHONG_HOP_LE: 400,
  DU_LIEU_KHONG_HOP_LE: 400,
  PHIEN_KHONG_HOP_LE: 401,
  LUOT_KHONG_KHOP: 403,
  KHONG_TIM_THAY_BAI: 404,
  DANG_GUI: 409,
  BODY_QUA_LON: 413,
  CHUA_BAT_GUI: 503,
  QUA_HAN_MUC: 429,
  QUA_NHIEU_YEU_CAU: 429,
  CHUA_GUI_DUOC: 503,
  THIEU_GOC: 503,
  GUI_THAT_BAI: 503,
};

export function phanHoiTuKetQua(r: KetQuaGuiHoSo, email: string): { status: number; body: PhanHoiGuiHoSo } {
  if (r.ok) return { status: 200, body: { ok: true, trangThai: "DA_GUI", emailChe: cheEmail(email), trungLan: r.trungLan } };
  return { status: STATUS[r.loi], body: { ok: false, loi: r.loi, coTheGuiLai: r.coTheGuiLai, ...(r.loi === "CHUA_BAT_GUI" ? { thongBao: THONG_BAO_CHUA_THE_GUI_HO_SO } : {}) } };
}

export const loiApi = (loi: LoiApiGuiHoSo, coTheGuiLai = false): { status: number; body: PhanHoiGuiHoSo } => ({ status: STATUS[loi], body: { ok: false, loi, coTheGuiLai } });

/** Email đã chuẩn hoá (chữ thường, cắt khoảng trắng) hoặc null. */
export function chuanHoaEmail(raw: unknown): string | null {
  const p = emailSchema.safeParse(raw);
  return p.success ? p.data : null;
}
