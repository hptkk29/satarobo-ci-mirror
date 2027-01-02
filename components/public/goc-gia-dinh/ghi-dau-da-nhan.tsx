"use client";
/**
 * Gia đình đang xem trang quà = máy chủ đã thấy thẻ ⇒ ghi gợi ý «máy này đã nhận bộ này». Menu «Góc gia đình» chỉ hỏi máy chủ về quà khi có gợi
 * ý này (hoặc đang ở trang Góc gia đình), nên người mở quà bằng link mở lại / thẻ có từ trước vẫn có đường quay lại từ trang khác.
 * CHỈ gắn ở nơi đã qua cổng thẻ. Không ghi gì ngoài mã bộ quà.
 */
import { useEffect } from "react";
import { ghiDaNhan } from "@/lib/goc-gia-dinh/dau-da-nhan";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

export function GhiDauDaNhan({ nguon }: { nguon: NguonQua }) {
  useEffect(() => ghiDaNhan(nguon), [nguon]);
  return null;
}
