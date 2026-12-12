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
