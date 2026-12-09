"use client";

/**
 * Hộp thoại THẬT dùng chung (popup «Đăng ký học thử / lắp thử / thành công», lightbox): vẽ qua portal vào `.sr-pub` (cùng chủ đề, ra ngoài mọi
 * phần tử nền), mở ⇒ tiêu điểm vào trong, Tab giữ trong hộp, Esc và bấm nền đóng, phần còn lại của trang `inert` + `aria-hidden`, khoá cuộn nền;
 * đóng ⇒ trả mọi thứ về cũ và trả tiêu điểm cho phần tử đã mở nó. Không chứa nghiệp vụ.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LOP_PUB3 } from "../nen/goc";
import "./pub3-hop-thoai.css";

const UNG_VIEN = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]';

/** Phần tử có hiện ra không: không `hidden`, không `display:none` / `visibility:hidden` ở chính nó hay tổ tiên (tới gốc hộp). */
function hienRa(e: HTMLElement, goc: HTMLElement): boolean {
  for (let n: HTMLElement | null = e; n; n = n.parentElement) {
    if (n.hidden || n.hasAttribute("inert")) return false;
    const st = getComputedStyle(n);
    if (st.display === "none" || st.visibility === "hidden") return false;
    if (n === goc) break;
  }
  return true;
}

/** CHỈ các phần tử THỰC SỰ Tab tới được: bỏ vô hiệu (kể cả trong `fieldset disabled`), `tabindex < 0` (kể cả `<a>`/`<button>` có tabindex=-1), ẩn / không hiển thị. */
function tabTuoc(goc: HTMLElement | null): HTMLElement[] {
  if (!goc) return [];
  return Array.from(goc.querySelectorAll<HTMLElement>(UNG_VIEN)).filter((e) => !e.matches(":disabled") && e.tabIndex >= 0 && hienRa(e, goc));
}

export type HopThoaiProps = {
  mo: boolean;
  onDong: () => void;
  /** Nhãn ARIA (bỏ qua nếu truyền `idTieuDe`). */
  nhan: string;
  idTieuDe?: string;
  /** `giua` = hộp ở giữa (mobile thành bottom sheet); `toan-man` = lightbox. */
  kieu?: "giua" | "toan-man";
  /** Đổi giá trị này (vd «form» → «xong») khi nội dung hộp ĐỔI MÀN: tiêu điểm được đưa lại vào `data-vao-dau` của màn mới (phần tử cũ đã biến mất). */
  manHinh?: string;
  children: ReactNode;
};

/** Tiêu điểm vào hộp: phần tử đánh dấu `data-vao-dau` nếu Tab tới được, không có thì phần tử Tab tới được đầu tiên. */
function vaoDau(hop: HTMLElement | null) {
  if (!hop) return;
  const ds = tabTuoc(hop);
  (ds.find((e) => e.hasAttribute("data-vao-dau")) ?? ds[0])?.focus();
}

export function HopThoai({ mo, onDong, nhan, idTieuDe, kieu = "giua", manHinh, children }: HopThoaiProps) {
  const [daGan, setDaGan] = useState(false);
  const hop = useRef<HTMLDivElement>(null);
  const onDongRef = useRef(onDong);
  onDongRef.current = onDong;

  useEffect(() => setDaGan(true), []);

  useEffect(() => {
    if (!mo || !daGan) return;
    const noiMo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const gocPub = document.querySelector<HTMLElement>(".sr-pub") ?? document.body;
    const cuOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const nen = Array.from(gocPub.children).filter((c): c is HTMLElement => c instanceof HTMLElement && !(hop.current && c.contains(hop.current)));
    const cu = nen.map((e) => [e, e.hasAttribute("inert"), e.getAttribute("aria-hidden")] as const);
    for (const e of nen) {
      e.setAttribute("inert", "");
      e.setAttribute("aria-hidden", "true");
    }
    // Tiêu điểm: phần tử đánh dấu `data-vao-dau`, không có thì phần tử tương tác đầu tiên.
    vaoDau(hop.current);
    const phim = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onDongRef.current();
      }
    };
    window.addEventListener("keydown", phim);
    return () => {
      window.removeEventListener("keydown", phim);
      document.body.style.overflow = cuOverflow;
      for (const [e, coInert, ariaCu] of cu) {
        if (!coInert) e.removeAttribute("inert");
        if (ariaCu === null) e.removeAttribute("aria-hidden");
        else e.setAttribute("aria-hidden", ariaCu);
      }
      noiMo?.focus();
    };
  }, [mo, daGan]);

  // (Đặt SAU effect mở hộp để `noiMo` được chụp trước khi tiêu điểm vào hộp.) Đổi màn trong lúc đang mở (form → lời cảm ơn): nút vừa bấm bị gỡ khỏi DOM ⇒ tiêu điểm rơi về <body>, phải đưa lại vào hộp.
  useEffect(() => {
    if (mo && daGan) vaoDau(hop.current);
  }, [manHinh, mo, daGan]);

  if (!mo || !daGan) return null;

  const giuTab = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") return;
    const ds = tabTuoc(hop.current);
    if (ds.length === 0) return;
    const dau = ds[0]!;
    const cuoi = ds[ds.length - 1]!;
    if (e.shiftKey && document.activeElement === dau) {
      e.preventDefault();
      cuoi.focus();
    } else if (!e.shiftKey && document.activeElement === cuoi) {
      e.preventDefault();
      dau.focus();
    }
  };

  const goc = document.querySelector<HTMLElement>(".sr-pub") ?? document.body;
  return createPortal(
    <div className={`${LOP_PUB3} pub-ht pub-ht--${kieu}`}>
      <div className="pub-ht-nen" onMouseDown={(e) => e.target === e.currentTarget && onDong()}>
        <div ref={hop} className="pub-ht-hop" role="dialog" aria-modal="true" aria-label={idTieuDe ? undefined : nhan} aria-labelledby={idTieuDe} onKeyDown={giuTab}>
          {children}
        </div>
      </div>
    </div>,
    goc,
  );
}
