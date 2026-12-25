"use client";

/**
 * Lightbox ảnh (Figma «Lightbox · Ảnh thi đấu» Desktop + Mobile): bộ đếm «n / N», đóng (Esc), nút trước / sau (← →), ảnh đang xem, chú thích, dải ảnh nhỏ.
 * Bắt click (uỷ quyền) trên `[data-pub3-phong-to="<chỉ số>"]` do khối trang đặt lên nút phủ ảnh — khối vẫn là Server Component.
 * Danh sách ảnh là props JSON thuần: `id` ảnh thiết kế (đi qua `PubAnh`, giữ ảnh admin thay) + chú thích.
 */
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useState } from "react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { HopThoai } from "./hop-thoai-chung";

export type LightboxAnhProps = {
  nhan: string;
  anh: { id: string; alt: string; chuThich: string }[];
};

export function LightboxAnh({ nhan, anh }: LightboxAnhProps) {
  const [vt, setVt] = useState<number | null>(null);

  useEffect(() => {
    const bam = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const nut = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-pub3-phong-to]") : null;
      if (!nut) return;
      const i = Number(nut.dataset.pub3PhongTo);
      if (Number.isInteger(i) && i >= 0 && i < anh.length) setVt(i);
    };
    document.addEventListener("click", bam);
    return () => document.removeEventListener("click", bam);
  }, [anh.length]);

  // ← → đổi ảnh khi đang mở (Esc do `HopThoai` lo).
  useEffect(() => {
    if (vt === null) return;
    const phim = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") setVt((v) => (v === null ? v : (v - 1 + anh.length) % anh.length));
      else if (e.key === "ArrowRight") setVt((v) => (v === null ? v : (v + 1) % anh.length));
    };
    window.addEventListener("keydown", phim);
    return () => window.removeEventListener("keydown", phim);
  }, [vt, anh.length]);

  if (anh.length === 0) return null;
  const hien = vt === null ? null : anh[vt]!;
  const truoc = () => setVt((v) => (v === null ? v : (v - 1 + anh.length) % anh.length));
  const sau = () => setVt((v) => (v === null ? v : (v + 1) % anh.length));

  return (
    <HopThoai mo={vt !== null} onDong={() => setVt(null)} nhan={nhan} kieu="toan-man">
      <div className="pub-lb-dau">
        <p className="pub-lb-dem pub-t-body-sb" aria-live="polite">
          {vt === null ? "" : `${vt + 1} / ${anh.length}`}
        </p>
        <button type="button" className="pub-lb-nut" aria-label="Đóng (Esc)" onClick={() => setVt(null)} data-vao-dau="">
          <X size={24} aria-hidden="true" />
        </button>
      </div>
      <div className="pub-lb-san-khau">
        <button type="button" className="pub-lb-nut pub-lb-nut--lon pub-lb-nut--truoc" aria-label="Ảnh trước" onClick={truoc}>
          <ChevronLeft size={24} aria-hidden="true" />
        </button>
        <div className="pub-lb-khung">{hien ? <PubAnh id={hien.id} alt={hien.alt} sizes="(max-width: 639px) 100vw, 900px" /> : null}</div>
        <button type="button" className="pub-lb-nut pub-lb-nut--lon pub-lb-nut--sau" aria-label="Ảnh sau" onClick={sau}>
          <ChevronRight size={24} aria-hidden="true" />
        </button>
      </div>
      <div className="pub-lb-chan">
        <p className="pub-lb-chu-thich pub-t-small">{hien?.chuThich}</p>
        <ul className="pub-lb-thu-ds">
          {anh.map((a, i) => (
            <li key={a.id}>
              <button type="button" className="pub-lb-thu" aria-label={`Xem ảnh ${i + 1}: ${a.chuThich}`} aria-current={vt === i ? "true" : undefined} onClick={() => setVt(i)}>
                <PubAnh id={a.id} alt="" aria-hidden="true" sizes="72px" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </HopThoai>
  );
}
