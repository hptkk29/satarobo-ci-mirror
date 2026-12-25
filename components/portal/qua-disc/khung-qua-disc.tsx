/**
 * HF6 W1 — KHUNG chứa nội dung quà DISC bên trong Cổng PH.
 * `goc-gia-dinh-qua.css` giữ khung TỜ GIẤY trên màn hình (`.ggd-trang-in`: nền trắng, viền, bề rộng A4) — Public Site nạp nó ở trang quà, Cổng thì không có.
 * Toàn bộ CSS quà DISC (`disc*.css`, `ggd2-*.css`, `chung.css`) đặt phạm vi dưới `.page` (+ `.theme-light` cho token màu); Cổng PH không có `.page`
 * nên nội dung tụt về trần. Khung này dựng đúng lớp đó và chỉ TẮT những thứ của trang Public không hợp khi lồng trong Cổng: nền riêng, `zoom` màn hình lớn.
 * Không thay đổi gì ở Public Site: các tệp CSS vẫn là bản cũ, chỉ nạp thêm ở route của Cổng.
 *
 * ⚠️ CHƯA ĐO bằng mắt (cấm mở trình duyệt ở W1): kiểm 375px + chủ đề tối của Cổng là việc của W6.
 */
import type { ReactNode } from "react";
import "@/app/(public)/pub-design/chung.css";
import "@/app/(public)/pub-design/pub3-token.css";
import "@/app/(public)/pub-design/goc-gia-dinh-qua.css";
import "./khung-qua-disc.css";

export function KhungQuaDiscCong({ children }: { children: ReactNode }) {
  return (
    <div className="page theme-light qd-cong" data-testid="disc-khung-cong">
      {children}
    </div>
  );
}
