"use client";

import { Printer } from "lucide-react";

/** Nút in của kho quà Cổng PH (hợp đồng kho quà mục 3: `window.print()` ngay trên trang chi tiết, đã nằm sau cổng quyền). Ẩn khi in. */
export function NutInSucKhoe() {
  return (
    <div className="skq-thanh skq-khong-in">
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
      >
        <Printer className="size-4" aria-hidden="true" /> In hoặc lưu thành PDF
      </button>
    </div>
  );
}
