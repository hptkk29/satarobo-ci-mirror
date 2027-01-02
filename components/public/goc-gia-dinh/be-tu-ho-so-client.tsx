"use client";
/**
 * FA2 W-HS — CLIENT: PH đã đăng nhập, hồ sơ gia đình có ĐÚNG MỘT con có lớp ⇒ ghi lớp đó thành «bé đang chọn» (nguồn `ho-so`) nếu chưa có bé nào.
 * Lựa chọn trực tiếp thắng hồ sơ: đã có «bé đang chọn» (tab này hoặc bản giữ lâu khách đã đồng ý) ⇒ KHÔNG ghi đè.
 * Chỉ nhận MỘT số nguyên `lop`. Không fetch/beacon, không log, storage bị chặn ⇒ im lặng (`ghiBe`/`docBe` đã bọc try/catch). Không vẽ gì.
 */
import { useEffect } from "react";
import { docBe, ghiBe, laLopHopLe } from "@/lib/goc-gia-dinh/be-dang-chon";

export function GhiBeTuHoSo({ lop }: { lop: number }) {
  useEffect(() => {
    if (!laLopHopLe(lop)) return;
    if (docBe() !== null) return; // đã có bé (khách/PH chọn trực tiếp) ⇒ không ghi đè
    ghiBe({ lop, nguon: "ho-so" });
  }, [lop]);
  return null;
}
