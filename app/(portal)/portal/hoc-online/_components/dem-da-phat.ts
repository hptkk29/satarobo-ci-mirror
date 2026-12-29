/**
 * Đếm phần video ĐÃ PHÁT THẬT (Owner 13/12/2026: «tua nhanh không được tính»). Thuần — có test riêng `dem-da-phat.test.ts`.
 *
 * `xaNhat` = vị trí xa nhất tới được bằng PHÁT LIÊN TỤC. Chỉ tăng khi vị trí hiện tại nằm ngay sau `xaNhat` (≤ `nhayToiDa` giây) — so với chính `xaNhat`,
 * KHÔNG so với lần cập nhật trước: tua tới 95% rồi phát tiếp vẫn không cộng, vì 95% cách xa `xaNhat`. Tua lùi / xem lại đoạn đã xem ⇒ giữ nguyên.
 */
export const NHAY_TOI_DA_GIAY = 2;

export function buocXaNhat(xaNhat: number, viTri: number, dangTua: boolean, nhayToiDa = NHAY_TOI_DA_GIAY): number {
  if (dangTua || !Number.isFinite(viTri) || viTri <= xaNhat) return xaNhat;
  return viTri - xaNhat <= nhayToiDa ? viTri : xaNhat;
}

/** % báo máy chủ (làm tròn xuống, kẹp 0..100). Thời lượng chưa biết ⇒ `null` (chưa báo). */
export function phanTramDaPhat(xaNhat: number, thoiLuong: number): number | null {
  if (!Number.isFinite(thoiLuong) || thoiLuong <= 0) return null;
  return Math.max(0, Math.min(100, Math.floor((xaNhat / thoiLuong) * 100)));
}
