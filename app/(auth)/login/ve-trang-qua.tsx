"use client";
/** Google bị huỷ hoặc lỗi mà lượt đó bắt đầu từ một trang quà ⇒ đưa về đúng trang ấy. Không có dấu ⇒ không làm gì; không vẽ gì vào HTML. */
import { useEffect } from "react";
import { layDuongVe } from "@/lib/goc-gia-dinh/vao-cong";

export function VeTrangQua() {
  useEffect(() => {
    const duong = layDuongVe();
    if (duong) window.location.replace(duong);
  }, []);
  return null;
}
