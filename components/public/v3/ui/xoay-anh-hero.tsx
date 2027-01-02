"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Xoay ảnh hero trang chủ (Owner 07/12; nút điều khiển Owner 10/12 «Hoàn thiện Public Site V3» mục 2).
 * Đổi `data-anh-hien` (1 → soAnh → 1) trên khung `.pub-hero` gần nhất mỗi `msMoiAnh`; CSS lo phần chuyển mờ.
 *
 *  - Nút «Ảnh trước» / «Ảnh sau» đổi ngay và tính lại nhịp (không nhảy tiếp ngay sau khi bấm).
 *  - Nút «Tạm dừng» / «Phát tiếp» (WCAG 2.2.2: nội dung tự chuyển > 5 giây phải dừng được). Đã dừng thì không tự chuyển nữa.
 *  - `prefers-reduced-motion` ⇒ KHÔNG tự chuyển; nút dừng ẩn (giữ chỗ); nút trước / sau vẫn dùng được (người dùng tự chọn).
 *  - Tab ẩn ⇒ không chuyển. Máy chủ vẽ sẵn `data-anh-hien="1"` ⇒ trước khi JS chạy (và khi JS hỏng) hero là slide đầu, không xô bố cục.
 *  - Vùng `aria-live` chỉ có chữ khi NGƯỜI DÙNG bấm (tự chuyển không đọc — tránh làm phiền trình đọc màn hình mỗi 6 giây).
 *
 * `chinhMb`: trên điện thoại (≤ 640px) CSS đảo vai slide `chinhMb` với slide 1 ⇒ chú thích đọc ra phải theo slide đang HIỆN.
 */
const MQ_DIEN_THOAI = "(max-width: 639.98px)";

export function slideDangHien(hien: number, chinhMb: number | undefined, dienThoai: boolean): number {
  if (!dienThoai || !chinhMb) return hien;
  if (hien === 1) return chinhMb;
  if (hien === chinhMb) return 1;
  return hien;
}

export function XoayAnhHero({
  soAnh,
  chuThich = [],
  chinhMb,
  msMoiAnh = 6000,
}: {
  soAnh: number;
  chuThich?: readonly string[];
  chinhMb?: number;
  msMoiAnh?: number;
}) {
  const neo = useRef<HTMLDivElement>(null);
  const [hien, setHien] = useState(1);
  const [dung, setDung] = useState(false);
  const [giam, setGiam] = useState(false);
  const [nhip, setNhip] = useState(0);
  const [doc, setDoc] = useState("");

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cap = () => setGiam(mq.matches);
    cap();
    mq.addEventListener?.("change", cap);
    return () => mq.removeEventListener?.("change", cap);
  }, []);

  useEffect(() => {
    const khung = neo.current?.closest<HTMLElement>(".pub-hero");
    if (khung) khung.dataset.anhHien = String(hien);
  }, [hien]);

  useEffect(() => {
    if (soAnh < 2 || dung || giam) return;
    const t = window.setInterval(() => {
      if (document.hidden) return;
      setHien((h) => (h % soAnh) + 1);
    }, msMoiAnh);
    return () => window.clearInterval(t);
  }, [soAnh, dung, giam, msMoiAnh, nhip]);

  if (soAnh < 2) return null;

  const den = (moi: number) => {
    setHien(moi);
    setNhip((n) => n + 1);
    const s = slideDangHien(moi, chinhMb, window.matchMedia(MQ_DIEN_THOAI).matches);
    setDoc(`Ảnh ${s} trên ${soAnh}${chuThich[s - 1] ? `: ${chuThich[s - 1]}` : ""}`);
  };

  return (
    <div ref={neo} className="pub-hero-dk" role="group" aria-label="Điều khiển ảnh nổi bật">
      <button type="button" className="pub-hero-dk-nut" aria-label="Ảnh trước" onClick={() => den(((hien + soAnh - 2) % soAnh) + 1)}>
        <span aria-hidden="true">‹</span>
      </button>
      {/* Giảm chuyển động: không có gì tự chuyển ⇒ ẩn nút dừng nhưng GIỮ chỗ (`data-an` → visibility: hidden) để hai nút kia không xô. */}
      <button
        type="button"
        className="pub-hero-dk-nut"
        data-an={giam ? "" : undefined}
        disabled={giam}
        aria-hidden={giam || undefined}
        tabIndex={giam ? -1 : undefined}
        aria-pressed={dung}
        aria-label={dung ? "Phát tiếp ảnh tự chuyển" : "Tạm dừng ảnh tự chuyển"}
        onClick={() => setDung((d) => !d)}
      >
        <span aria-hidden="true">{dung ? "▶" : "❚❚"}</span>
      </button>
      <button type="button" className="pub-hero-dk-nut" aria-label="Ảnh sau" onClick={() => den((hien % soAnh) + 1)}>
        <span aria-hidden="true">›</span>
      </button>
      <span className="pub-hero-dk-doc" aria-live="polite">
        {doc}
      </span>
    </div>
  );
}
