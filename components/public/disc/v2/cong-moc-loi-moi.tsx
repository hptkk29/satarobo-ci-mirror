"use client";
/**
 * OD-06 (Owner chốt B5 01/12; Coordinator chốt áp ở /disc 01/12): máy còn mốc «ẩn lời mời 24 giờ» `sata.an-loi-moi.v1` (đặt khi «Sức khỏe cả nhà»
 * đã hiện cảnh báo) thì /disc không mời quà. Cùng cơ chế, cùng phép đọc, cùng hạn với trang quà DISC (`ChanPhieuTheoMocAn`): chỉ ĐỌC mốc ở máy này,
 * không ghi, không cookie, không gửi gì về máy chủ, không đọc cờ (tệp vỏ dùng chung không đọc cờ V2: [GGD-KC-04]).
 *
 * - `hien-som`: khối chỉ GIỚI THIỆU (landing), không form, không nút nhận. Máy chủ và lượt hydrate vẫn bày để trang không nhảy; có mốc thì gỡ.
 * - `cho-biet`: khối có PHIẾU nhận quà (sau kết quả). Chỉ dựng khi đã BIẾT chắc không còn mốc (không dựng rồi giấu).
 * Quà đã nhận thì mở lại ở trang quà, không đi qua đây (không thu hồi).
 */
import type { ReactNode } from "react";
import { useMocAnLoiMoi } from "@/components/public/suc-khoe/an-loi-moi";

export function CongMocLoiMoi({ cheDo, children }: { cheDo: "hien-som" | "cho-biet"; children: ReactNode }) {
  const conMoc = useMocAnLoiMoi();
  if (cheDo === "hien-som") return conMoc === true ? null : <>{children}</>;
  return conMoc === false ? <>{children}</> : null;
}
