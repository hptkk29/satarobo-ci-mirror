"use client";

/**
 * Hàng tab dạng chip + các bảng nội dung (Figma «Grade picker», «SR/Robot Gallery»: tab «Lớp 1–2…», «Alpha Set…»).
 * Các bảng do SERVER dựng sẵn rồi truyền vào làm `children` (mỗi tab một bảng, cùng thứ tự `nhan`); đảo client chỉ giữ MỘT trạng thái: tab đang chọn.
 * HTML đầu tiên đã có tab 0 mở, các bảng khác `hidden` ⇒ không nháy. Bàn phím: ←/→ đổi tab (kiểu «tab» WAI-ARIA, tự kích hoạt), Home/End nhảy đầu/cuối.
 */
import { Children, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export function TabChon({ nhan, ten, children }: { nhan: readonly string[]; ten: string; children: ReactNode }) {
  const [chon, setChon] = useState(0);
  const nut = useRef<(HTMLButtonElement | null)[]>([]);
  const bang = Children.toArray(children);

  const chuyen = (i: number) => {
    const moi = (i + nhan.length) % nhan.length;
    setChon(moi);
    nut.current[moi]?.focus();
  };
  const phim = (e: KeyboardEvent, i: number) => {
    if (e.key === "ArrowRight") chuyen(i + 1);
    else if (e.key === "ArrowLeft") chuyen(i - 1);
    else if (e.key === "Home") chuyen(0);
    else if (e.key === "End") chuyen(nhan.length - 1);
    else return;
    e.preventDefault();
  };

  return (
    <>
      <div className="pub-tab-ds" role="tablist" aria-label={ten}>
        {nhan.map((n, i) => (
          <button
            key={n}
            ref={(e) => {
              nut.current[i] = e;
            }}
            type="button"
            role="tab"
            id={`pub-tab-${ten}-${i}`}
            aria-selected={chon === i}
            aria-controls={`pub-bang-${ten}-${i}`}
            tabIndex={chon === i ? 0 : -1}
            className="pub-chip pub-tab-chip"
            onClick={() => setChon(i)}
            onKeyDown={(e) => phim(e, i)}
          >
            {n}
          </button>
        ))}
      </div>
      {bang.map((b, i) => (
        <div key={i} role="tabpanel" id={`pub-bang-${ten}-${i}`} aria-labelledby={`pub-tab-${ten}-${i}`} className="pub-tab-bang" hidden={chon !== i}>
          {b}
        </div>
      ))}
    </>
  );
}
