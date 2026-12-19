"use client";

import { useEffect, useRef } from "react";

/**
 * Xoay ảnh hero trang chủ (Owner 07/12): mỗi `msMoiAnh` đổi `data-anh-hien` (1 → soAnh → 1) trên khung `.pub-hero` gần nhất.
 * Không vẽ gì (một thẻ ẩn làm điểm neo). CSS lo phần chuyển mờ. KHÔNG xoay khi người dùng bật giảm chuyển động hoặc tab đang ẩn.
 * Máy chủ vẽ sẵn `data-anh-hien="1"` ⇒ trước khi JS chạy (và khi JS hỏng) hero vẫn là ảnh chính, không xô bố cục.
 */
export function XoayAnhHero({ soAnh, msMoiAnh = 6000 }: { soAnh: number; msMoiAnh?: number }) {
  const neo = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const khung = neo.current?.closest<HTMLElement>(".pub-hero");
    if (!khung || soAnh < 2) return;
    const giam = window.matchMedia("(prefers-reduced-motion: reduce)");
    let hien = 1;
    const doi = () => {
      if (document.hidden) return;
      hien = giam.matches ? 1 : (hien % soAnh) + 1;
      khung.dataset.anhHien = String(hien);
    };
    const t = window.setInterval(doi, msMoiAnh);
    return () => window.clearInterval(t);
  }, [soAnh, msMoiAnh]);
  return <span ref={neo} hidden />;
}
