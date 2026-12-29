/**
 * FA2 W1 — LÕI THUẦN của form «Tạo tài khoản gia đình» (không React, không DB, an toàn cho bundle client): kiểm tra tối thiểu, KHOÁ chống bấm đúp, ánh xạ
 * phản hồi máy chủ → trạng thái hiển thị. Tách ra để kiểm bằng vitest môi trường node (jsdom không chạy được trên máy dev HDD).
 */
import type { PhanHoiXinCap } from "./cap-tai-khoan-gia-dinh";

export const TB_THIEU_THONG_TIN = "Vui lòng nhập số điện thoại và email.";
export const TB_CHUA_TICK = "Vui lòng đồng ý tạo tài khoản gia đình để tiếp tục.";
export const TB_LOI_CHUNG = "Chưa thể xử lý yêu cầu lúc này. Vui lòng thử lại sau.";

export type KetQuaGuiYeuCau = { k: "da-nhan" } | { k: "loi"; loi: string };

export type DauVaoGuiYeuCau = {
  sdt: string;
  email: string;
  dongY: boolean;
  bay: string;
  /** Khoá đồng bộ (ref) — đặt TRƯỚC khi chờ mạng; hai lượt submit liên tiếp chỉ lượt đầu đi tiếp. */
  khoa: { current: boolean };
  goi: (i: { sdt: string; email: string; dongY: true; bay: string }) => Promise<PhanHoiXinCap>;
};

/**
 * Trả `null` khi đang có một lượt gửi chạy (bỏ qua, không gọi máy chủ lần hai). Thành công ⇒ `da-nhan` (lời chung — KHÔNG nói đã gửi tới đâu / tài khoản đã có).
 * Máy chủ từ chối ⇒ hiện đúng `thongBao` của máy chủ. Ném lỗi ⇒ lời chung, KHÔNG lộ nội dung lỗi. Khoá luôn được nhả khi xong.
 */
export async function guiYeuCauTaoTaiKhoan(p: DauVaoGuiYeuCau): Promise<KetQuaGuiYeuCau | null> {
  if (p.khoa.current) return null;
  if (!p.sdt.trim() || !p.email.trim()) return { k: "loi", loi: TB_THIEU_THONG_TIN };
  if (!p.dongY) return { k: "loi", loi: TB_CHUA_TICK };
  p.khoa.current = true;
  try {
    const kq = await p.goi({ sdt: p.sdt, email: p.email, dongY: true, bay: p.bay });
    return kq.ok ? { k: "da-nhan" } : { k: "loi", loi: kq.thongBao };
  } catch {
    return { k: "loi", loi: TB_LOI_CHUNG };
  } finally {
    p.khoa.current = false;
  }
}
