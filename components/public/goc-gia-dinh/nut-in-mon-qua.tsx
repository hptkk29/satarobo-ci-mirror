"use client";

import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

/** «Tải về» = hộp in của trình duyệt (điện thoại và máy tính đều có «Lưu thành PDF»). Nói đúng như vậy, không giả là tải tệp. */
export function NutInMonQua({ nguon, monQua }: { nguon: NguonQua; monQua: string }) {
  return (
    <>
      <button
        type="button"
        className="btn btn-acc"
        onClick={() => {
          ghiSuKien("gift_download", { tinhNang: nguon, monQua });
          window.print();
        }}
      >
        In hoặc lưu thành PDF
      </button>
      <p className="ggd-mon-huong-dan">Trong hộp in, chọn máy in để in giấy A4, hoặc chọn «Lưu thành PDF» để lưu vào máy.</p>
    </>
  );
}
