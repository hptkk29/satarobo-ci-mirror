"use client";
/**
 * Đếm ẩn danh mức dùng MỘT món quà: mở · có dùng (hiện trên màn hình ≥ 30 giây) · xem hết (có dùng VÀ đã cuộn tới cuối).
 * Trò chơi tự báo «xong» khi qua hết màn (`tuBaoXong`). Đặt NGAY SAU nội dung món quà: chính phần tử này là vạch cuối.
 * Chỉ gửi mã bộ + mã món + mức; không gửi thứ gia đình gõ hay chọn trong món quà.
 */
import { useEffect, useRef } from "react";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { baoDungQua } from "@/lib/goc-gia-dinh/bao-dung-qua";
import { GIAY_CO_DUNG } from "@/lib/goc-gia-dinh/muc-dung-qua";

export function DemDungQua({ nguon, mon, tuBaoXong }: { nguon: NguonQua; mon: string; tuBaoXong: boolean }) {
  const cuoi = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let giay = 0;
    let toiCuoi = false;
    let daXong = false;
    baoDungQua(nguon, mon, "mo");
    const xetXong = () => {
      if (tuBaoXong || daXong || !toiCuoi || giay < GIAY_CO_DUNG) return;
      daXong = true;
      baoDungQua(nguon, mon, "xong");
    };
    const nhip = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      giay += 1;
      if (giay < GIAY_CO_DUNG) return;
      window.clearInterval(nhip);
      baoDungQua(nguon, mon, "dung");
      xetXong();
    }, 1000);
    const mat =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((ds) => {
            if (!ds.some((x) => x.isIntersecting)) return;
            toiCuoi = true;
            xetXong();
          });
    if (cuoi.current) mat?.observe(cuoi.current);
    return () => {
      window.clearInterval(nhip);
      mat?.disconnect();
    };
  }, [nguon, mon, tuBaoXong]);
  return <div ref={cuoi} aria-hidden="true" data-testid="cuoi-mon-qua" style={{ height: 1 }} />;
}
