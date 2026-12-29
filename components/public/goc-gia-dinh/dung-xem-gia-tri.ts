"use client";
import { useCallback, useRef } from "react";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import type { QuaVaoCong } from "@/lib/goc-gia-dinh/vao-cong";

/** Màn lớn thấy mốc ngay lúc mở trang: không cuộn thì phải để yên chừng này mới tính là đã xem. */
export const CHO_XEM_MS = 5000;

/**
 * Đặt ref vào CUỐI phần giá trị (review đầu tiên / phần cá nhân hoá của báo cáo mẫu), ngay TRƯỚC lời mời. Tính «đã xem giá trị» một lần mỗi lượt mở trang:
 * mốc đang trong tầm mắt VÀ khách đã cuộn, hoặc mốc nằm yên trong tầm mắt đủ `CHO_XEM_MS`. Mở trang rồi đóng ngay trên màn lớn thì không tính.
 * Trả ref dạng HÀM: đổi báo cáo Lan / Minh làm mốc bị dựng lại, ref hàm bám theo mốc mới.
 */
export function useXemGiaTri(qua: QuaVaoCong) {
  const daGhi = useRef(false);
  const don = useRef<(() => void) | null>(null);
  return useCallback(
    (o: HTMLDivElement | null) => {
      don.current?.();
      don.current = null;
      if (!o || daGhi.current || typeof IntersectionObserver !== "function") return;
      let hen: number | undefined;
      let thay = false;
      const ghi = () => {
        if (daGhi.current) return;
        daGhi.current = true;
        don.current?.();
        ghiSuKien("value_view", { tinhNang: qua });
      };
      const cuon = () => void (thay && ghi());
      const io = new IntersectionObserver((ds) => {
        thay = ds.at(-1)?.isIntersecting ?? false;
        window.clearTimeout(hen);
        if (!thay) return;
        if (window.scrollY > 0) ghi();
        else hen = window.setTimeout(ghi, CHO_XEM_MS);
      });
      don.current = () => {
        io.disconnect();
        window.clearTimeout(hen);
        window.removeEventListener("scroll", cuon);
      };
      window.addEventListener("scroll", cuon, { passive: true });
      io.observe(o);
    },
    [qua],
  );
}
