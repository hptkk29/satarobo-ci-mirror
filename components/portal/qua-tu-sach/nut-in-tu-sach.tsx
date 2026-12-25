"use client";
/** Nút «In» của món quà Tủ sách trong kho Cổng PH. Chỉ in vùng quà (CSS `in-tu-sach-cong.css`); trang chi tiết đã nằm sau cổng quyền. */
import { Printer } from "lucide-react";

export function NutInTuSach() {
  return (
    <div className="qts-thanh-in qts-khong-in">
      <button type="button" className="qts-nut-in" data-testid="tu-sach-nut-in" onClick={() => window.print()}>
        <Printer size={18} aria-hidden="true" /> In tài liệu này
      </button>
    </div>
  );
}
