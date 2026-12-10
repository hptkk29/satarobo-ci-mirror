"use client";

/**
 * HF5 F2 (Owner 02/12): Public Site KHÔNG còn phát tải trực tiếp hình nền / sticker / thẻ Robot. Thay bằng khối «Mở trong Cổng PH».
 *  - Chữ KHÔNG hứa «tải trong cổng»: Cổng PH hiện chưa có màn tải các ảnh này (blocker đã báo Coordinator/Owner).
 *  - Đích do `urlCongPhuHuynh` (lib/email/mau-goc-gia-dinh/duong-dan-cong.ts, W5 giữ ruột theo môi trường) quyết; `null` ⇒ ẩn nút, không link giả.
 *  - Quyền lợi giữ nguyên: món vẫn nằm trong bộ quà, cookie `sr_qua` không đổi; khối này không đọc/ghi gì.
 */
import { useSyncExternalStore } from "react";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { urlCongPhuHuynh } from "@/lib/email/mau-goc-gia-dinh/duong-dan-cong";

export const CHU_MO_TRONG_CONG =
  "Bản tải về của hình nền, sticker và thẻ Robot không còn phát trực tiếp trên trang này. Ba mẹ mở Cổng phụ huynh để xem các món quà của gia đình.";

const khongDangKy = () => () => {};
const docHost = () => window.location.hostname;
const docHostMayChu = () => "";

/** Đích «Mở trong Cổng PH» theo host đang đứng (máy chủ + lượt hydrate đầu: rỗng ⇒ `null`, không lệch hydrate). */
export function useUrlCongQua(): string | null {
  const host = useSyncExternalStore(khongDangKy, docHost, docHostMayChu);
  return urlCongPhuHuynh(host, "/qua-tang");
}

export function KhoiMoTrongCong({ href }: { href: string | null }) {
  return (
    <section className={`${LOP_GGD2} g2-bao g2-bao--tin dv2-mo-cong`} data-testid="disc-mo-trong-cong">
      <p className="g2-body">{CHU_MO_TRONG_CONG}</p>
      {href ? (
        <a className="g2-nut g2-nut--vien" href={href} data-testid="disc-mo-trong-cong-lk">
          Mở trong Cổng phụ huynh
        </a>
      ) : null}
    </section>
  );
}
