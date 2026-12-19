"use client";

/**
 * Nút «Sao chép liên kết» — điều khiển THẬT: ghi địa chỉ bài vào bộ nhớ tạm. Primitive client dùng chung (thêm ở lane B1/TIN-TỨC, như `NutIn` của PHÁP-LÝ);
 * kiểu dáng ở `sections/tin-tuc/pub3-tin-tuc.css` (`.pub-tt-chia-nut`). Trình duyệt chặn clipboard ⇒ KHÔNG báo «đã chép» sai.
 */
import { Check, Link2 } from "lucide-react";
import { useState } from "react";

export function NutSaoChep({ url, nhan, nhanXong }: { url: string; nhan: string; nhanXong: string }) {
  const [daChep, datDaChep] = useState(false);
  return (
    <button
      type="button"
      className="pub-tt-chia-nut"
      aria-label={daChep ? nhanXong : nhan}
      onClick={() => {
        navigator.clipboard
          .writeText(url)
          .then(() => {
            datDaChep(true);
            window.setTimeout(() => datDaChep(false), 2000);
          })
          .catch(() => {
            /* bị chặn: giữ nguyên nhãn */
          });
      }}
    >
      {daChep ? <Check size={18} aria-hidden="true" /> : <Link2 size={18} aria-hidden="true" />}
      <span className="pub-tt-an-nhan" aria-live="polite">
        {daChep ? nhanXong : nhan}
      </span>
    </button>
  );
}
