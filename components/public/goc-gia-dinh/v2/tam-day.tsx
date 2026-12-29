"use client";
/**
 * SR/Bottom Sheet (Figma 207:133343): tờ trượt đáy cho điện thoại — tay nắm, tiêu đề, nút đóng 44×44, nội dung cuộn trong tờ.
 * Đóng bằng nút X, vuốt xuống ở đầu tờ, chạm nền mờ, hoặc Esc. `dong-nhe` thu về thanh tiêu đề ở đáy; nội dung VẪN gắn trong cây
 * (ẩn) nên chữ đã gõ không mất. Không lồng tờ trong tờ.
 *
 * Dùng `<dialog>` của trình duyệt (khoá focus, nền trơ, không cần thư viện) và KHÔNG chuyển ra `body`: phải ở trong `.page` để có token.
 * OD-06: trang có cảnh báo y tế ẩn cả tờ lẫn thanh thu gọn (`pub-design/ggd2-tam-day.css`); nơi gọi vẫn KHÔNG được dựng nó khi không mời.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { LOP_GGD2 } from "./phong";
import "@/app/(public)/pub-design/ggd2-tam-day.css";

export type TrangThaiTamDay = "mo" | "dong-nhe" | "dong";

/** Kéo xuống quá ngần này (px) ở đầu tờ thì thu gọn. */
const NGUONG_VUOT = 60;

/** Banner cookie (cùng bộ chọn với cụm nút nổi). Banner nằm đè đáy màn, che mất thanh thu gọn ⇒ thanh phải đứng TRÊN nó. */
const CHON_BANNER_COOKIE = '[aria-labelledby="cookie-consent-title"]';

function useChieuCaoBannerCookie(bat: boolean): number {
  const [cao, setCao] = useState(0);
  useEffect(() => {
    if (!bat) return;
    let ro: ResizeObserver | null = null;
    const doc = () => {
      const el = document.querySelector<HTMLElement>(CHON_BANNER_COOKIE);
      ro?.disconnect();
      ro = null;
      if (!el) return setCao(0);
      setCao(Math.round(el.getBoundingClientRect().height));
      if (typeof ResizeObserver !== "undefined") {
        ro = new ResizeObserver(() => setCao(Math.round(el.getBoundingClientRect().height)));
        ro.observe(el);
      }
    };
    doc();
    const mo = new MutationObserver(doc);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      ro?.disconnect();
    };
  }, [bat]);
  return cao;
}

export function TamDay({ trangThai, tieuDe, onThuGon, onMoLai, children }: {
  trangThai: TrangThaiTamDay;
  tieuDe: string;
  /** Người dùng bấm X / nền / Esc / vuốt xuống. Nơi gọi chuyển sang `dong-nhe` (hoặc `dong`). */
  onThuGon: () => void;
  onMoLai: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const hop = useRef<HTMLDialogElement | null>(null);
  const batDau = useRef<number | null>(null);
  const nang = useChieuCaoBannerCookie(trangThai === "dong-nhe");

  useEffect(() => {
    const d = hop.current;
    if (!d) return;
    if (trangThai === "mo") {
      if (d.open) return;
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
    } else if (d.open) {
      if (typeof d.close === "function") d.close();
      else d.removeAttribute("open");
    }
  }, [trangThai]);

  return (
    <div className={LOP_GGD2}>
      <dialog
        ref={hop}
        className="g2-tam"
        aria-labelledby={`${id}-t`}
        onCancel={(e) => {
          e.preventDefault();
          onThuGon();
        }}
        // Chạm đúng vào <dialog> (không phải nội dung) = chạm nền mờ.
        onClick={(e) => {
          if (e.target === e.currentTarget) onThuGon();
        }}
      >
        <div className="g2-tam-trong">
          <div
            className="g2-tam-dau"
            onTouchStart={(e) => {
              batDau.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              const y = e.changedTouches[0]?.clientY;
              if (batDau.current !== null && y !== undefined && y - batDau.current > NGUONG_VUOT) onThuGon();
              batDau.current = null;
            }}
          >
            <span className="g2-tam-nam" aria-hidden="true" />
            <div className="g2-tam-hang">
              <p id={`${id}-t`} className="g2-h3">
                {tieuDe}
              </p>
              <button type="button" className="g2-tam-x" onClick={onThuGon} aria-label="Đóng">
                <X size={22} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="g2-tam-than">{children}</div>
        </div>
      </dialog>
      {trangThai === "dong-nhe" ? (
        <button type="button" className="g2-tam-nho" style={{ bottom: nang }} onClick={onMoLai}>
          <span className="g2-tam-nam" aria-hidden="true" />
          <span className="g2-h3">{tieuDe}</span>
          <span className="g2-caption">Chạm để mở lại</span>
        </button>
      ) : null}
    </div>
  );
}
