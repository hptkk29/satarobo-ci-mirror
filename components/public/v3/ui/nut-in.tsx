"use client";

/**
 * Nút «In / lưu PDF» — điều khiển THẬT: mở hộp thoại in của trình duyệt (chọn «Lưu dưới dạng PDF»). Primitive dùng chung (thêm ở lane B1/PHÁP-LÝ);
 * kiểu dáng ở `sections/phap-ly/pub3-phap-ly.css` (`.pub-nut-in`). Ẩn khi in (`@media print`).
 */
import { Download } from "lucide-react";

export function NutIn({ nhan }: { nhan: string }) {
  return (
    <button type="button" className="pub-nut-in pub-t-small-sb" onClick={() => window.print()}>
      <Download size={16} aria-hidden="true" />
      <span>{nhan}</span>
    </button>
  );
}
