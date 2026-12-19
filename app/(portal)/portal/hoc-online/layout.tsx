import type { ReactNode } from "react";
import { chanKhiOnlineTat } from "@/lib/portal/hoc-online";
import { chanKhiOCheDoHocSinh } from "@/lib/portal/session";

/**
 * Khung «Học online» của cổng phụ huynh. Cờ `ELEARNING_ONLINE_ENABLED` tắt ⇒ cả nhánh 404 (kể cả gõ thẳng đường dẫn); con đang ở chế độ học sinh ⇒ về Cổng học sinh.
 * Layout KHÔNG chạy lại khi điều hướng mềm — mỗi page/action tự gọi `vaoHocOnline()` (cờ + phiên + sở hữu) lần nữa.
 */
export default async function HocOnlineLayout({ children }: { children: ReactNode }) {
  chanKhiOnlineTat();
  await chanKhiOCheDoHocSinh();
  return <>{children}</>;
}
