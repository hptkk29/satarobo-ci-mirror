/**
 * HF6 W3 — KHUNG chứa nội dung quà Tủ sách bên trong Cổng PH.
 * CSS quà Tủ sách (`tu-sach-qua.css`, `tu-sach-tro-choi.css`, `chung.css`) đặt phạm vi dưới `.page` (+ `.theme-light` cho token màu); Cổng PH không có
 * `.page` nên nội dung tụt về trần. Khung này dựng đúng lớp đó, tắt nền riêng và `zoom` màn hình lớn của trang Public. Public Site không đổi.
 *
 * IN: CSS in + nút «In» chỉ ở khung này (`in-tu-sach-cong.css`), KHÔNG ở Public.
 *
 * ⚠️ CHƯA ĐO bằng mắt (cấm mở trình duyệt ở W3): kiểm 375px + chủ đề tối của Cổng là việc của W6.
 */
import type { ReactNode } from "react";
import "@/app/(public)/pub-design/chung.css";
import "@/app/(public)/pub-design/pub3-token.css";
import "./khung-qua-tu-sach.css";
import "./in-tu-sach-cong.css";
import { NutInTuSach } from "./nut-in-tu-sach";

/** `coNutIn`: món vốn IN được (loại `in`) ⇒ có nút «In»; trò chơi thì không. */
export function KhungQuaTuSachCong({ children, coNutIn = false }: { children: ReactNode; coNutIn?: boolean }) {
  return (
    <div className="page theme-light qts-cong" data-testid="tu-sach-khung-cong">
      {coNutIn ? <NutInTuSach /> : null}
      {children}
    </div>
  );
}
