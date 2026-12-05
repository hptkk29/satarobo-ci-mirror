/** Khung MỘT trang A4 của bộ quà «Thế giới riêng của con»: đầu trang mang logo tròn chính thức + số trang. */
import type { ReactNode } from "react";
import "@/app/(public)/pub-design/disc-qua.css";

export const LOGO_TRON = "/brand/logo-satarobo-tron.png";

export function TrangDisc({ mon, so, tong, lop = "", testId, children }: { mon: string; so: number; tong: number; lop?: string; testId?: string; children: ReactNode }) {
  return (
    // KHÔNG dùng <article>/.card: `public/pub/fx.js` giấu mọi <li> trong đó tới khi cuộn tới ⇒ bản in trắng.
    <div className={`ggd-trang-in dq-trang${lop ? ` ${lop}` : ""}`} data-testid={testId}>
      <header className="dq-dau">
        <img src={LOGO_TRON} alt="Sata Robo" width={40} height={40} />
        <span>
          Thế giới riêng của con · {mon} · {so}/{tong}
        </span>
      </header>
      {children}
    </div>
  );
}

/** Dòng kẻ trống để cả nhà viết tay. */
export function DongViet({ nhan, so = 1 }: { nhan?: string; so?: number }) {
  return (
    <div className="dq-viet">
      {nhan ? <p>{nhan}</p> : null}
      {Array.from({ length: so }, (_, i) => (
        <span key={i} aria-hidden="true" />
      ))}
    </div>
  );
}
