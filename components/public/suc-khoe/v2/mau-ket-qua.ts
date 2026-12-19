/**
 * Số liệu của THẺ MINH HOẠ ở trang đầu. Không viết tay lời diễn giải: mức, dòng số liệu, câu khuyến nghị và nguồn phải trùng thứ động cơ trả
 * cho đúng ca mẫu `vao` (ca [SK-FG-02]). Đổi động cơ mà quên đổi ở đây thì ca đó đỏ.
 */
export const MAU_KET_QUA = {
  vao: { thang: 108, tl: { ngu_gio: 8, ngu_khoe: 0, ngu_dt: 0 } },
  tieuDe: "Giấc ngủ · con 9 tuổi",
  maMuc: "cy",
  muc: "Nên chú ý",
  soLieu: "Khoảng 8 giờ mỗi ngày",
  dong: "Khuyến nghị cho tuổi này: 9–12 giờ mỗi ngày.",
  nguon: "AASM 2016",
  thang: { dau: 6, cuoi: 13, khuyen: [9, 12] as const, cuaCon: 8 },
} as const;

/**
 * [Owner 19/12/2026] Thẻ «Bảng của cả nhà» ở ĐẦU trang thay sticker Robot: ba dòng kết quả MINH HOẠ của một nhà (con 9 tuổi, mẹ 35 tuổi).
 * Như `MAU_KET_QUA`: mức và dòng số liệu là thứ động cơ trả cho đúng ca `vao` (ca [SK-FG-05] chạy lại động cơ). Dòng đầu DÙNG LẠI ca giấc ngủ ở trên.
 */
export const MAU_CA_NHA = [
  { ai: "Con, 9 tuổi", lv: "ngu", ten: "Giấc ngủ", vao: MAU_KET_QUA.vao, gt: "", maMuc: MAU_KET_QUA.maMuc, soLieu: MAU_KET_QUA.soLieu },
  { ai: "Con, 9 tuổi", lv: "mh", ten: "Màn hình", vao: { thang: 108, tl: { mh_thuong: 1, mh_nghi: 2 } }, gt: "", maMuc: "on", soLieu: "khoảng 1 giờ ngày đi học · khoảng 2 giờ ngày nghỉ" },
  { ai: "Mẹ, 35 tuổi", lv: "vd", ten: "Vận động", vao: { thang: 420, tl: { vd_tuan: 180, vd_ngoi: 6.5 } }, gt: "nu", maMuc: "on", soLieu: "180 phút mỗi tuần" },
] as const;

/** Chữ mức — TRÙNG bảng `MUC` của màn kết quả (`cong-cu-view.tsx`; ca [SK-FG-05] đối chiếu). */
export const CHU_MUC_MAU: Readonly<Record<string, string>> = { on: "Ổn", cy: "Nên chú ý", gap: "Nên gặp chuyên gia" };
