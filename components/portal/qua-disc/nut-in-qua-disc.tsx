"use client";

/**
 * HF6 W1 — nút «In hoặc lưu thành PDF» cho các món quà DISC vốn là tài liệu in (cẩm nang · 14 thử thách) TRONG kho quà Cổng PH.
 * Chỉ nằm ở Cổng PH (sau cổng quyền của trang chi tiết). Public Site không có nút này và không nạp CSS in.
 * Đặt cờ `data-qd-in` lên <html> ngay trước `window.print()` để CSS in (`in-qua-disc.css`) chỉ in vùng quà; gỡ cờ khi in xong / đóng hộp thoại / rời trang.
 */
import { useEffect, useRef } from "react";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import "./in-qua-disc.css";

export const CO_IN = "data-qd-in";

export function NutInQuaDisc({ monQua }: { monQua: string }) {
  const goCo = useRef<() => void>(() => {});
  useEffect(() => () => goCo.current(), []);
  const inRa = () => {
    goCo.current();
    const h = document.documentElement;
    const mq = window.matchMedia?.("print");
    const xong = () => {
      h.removeAttribute(CO_IN);
      window.removeEventListener("afterprint", xong);
      mq?.removeEventListener?.("change", khiDoiMedia);
      goCo.current = () => {};
    };
    const khiDoiMedia = (e: MediaQueryListEvent) => {
      if (!e.matches) xong();
    };
    goCo.current = xong;
    h.setAttribute(CO_IN, "1");
    window.addEventListener("afterprint", xong);
    mq?.addEventListener?.("change", khiDoiMedia);
    ghiSuKien("gift_download", { tinhNang: "disc", monQua });
    try {
      window.print();
    } catch {
      xong();
    }
  };
  return (
    <div className={`${LOP_GGD2} dv2-qua-nut qd-khong-in`}>
      <button type="button" className="g2-nut g2-nut--cta" onClick={inRa} data-testid={`disc-in-${monQua}`}>
        In hoặc lưu thành PDF
      </button>
    </div>
  );
}
