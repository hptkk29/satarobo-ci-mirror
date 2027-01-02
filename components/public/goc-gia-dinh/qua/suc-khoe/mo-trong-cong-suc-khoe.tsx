"use client";

/**
 * Public Site KHÔNG in thước 10 cm (Owner 02/12, HF6): món thước chỉ XEM trên màn hình, kèm khối «Mở trong Cổng PH» dùng chung với DISC
 * (cùng kiểu khối, cùng đích `urlCongPhuHuynh(host, "/qua-tang")`, `null` ⇒ ẩn nút, không link giả).
 * Chữ chỉ nói điều ĐÃ có: tờ thước in được trong Cổng phụ huynh (Cổng PH có kho quà + nút In ở nhánh HF6). Không hứa gì thêm.
 */
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { useUrlCongQua } from "../disc/mo-trong-cong";

export const CHU_THUOC_IN_O_CONG = "Tờ thước đo chiều cao in ở Cổng phụ huynh.";

export function KhoiMoTrongCongSucKhoe() {
  const href = useUrlCongQua();
  return (
    <section className={`${LOP_GGD2} g2-bao g2-bao--tin skq-mo-cong`} data-testid="suc-khoe-mo-trong-cong">
      <p className="g2-body">{CHU_THUOC_IN_O_CONG}</p>
      {href ? (
        <a className="g2-nut g2-nut--vien" href={href} data-testid="suc-khoe-mo-trong-cong-lk">
          Mở trong Cổng phụ huynh
        </a>
      ) : null}
    </section>
  );
}
