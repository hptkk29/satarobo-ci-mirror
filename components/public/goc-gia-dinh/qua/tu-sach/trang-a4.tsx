/** Một trang A4 của bộ quà «Nhà phát minh nhí»: đầu trang mang nhận diện Sata Robo. */
import type { ReactNode } from "react";
import "@/app/(public)/pub-design/tu-sach-qua.css";

export function TrangA4({ nhan, so, tong, children }: { nhan: string; so: number; tong: number; children: ReactNode }) {
  return (
    // KHÔNG dùng <article> (hay .card): `public/pub/fx.js` giấu mọi <li> trong đó tới khi cuộn tới ⇒ trang quà trắng.
    <div className="ggd-trang-in tsq">
      <header className="tsq-dau">
        <img src="/brand/logo-satarobo.png" alt="Sata Robo" />
        <span>
          Nhà phát minh nhí · {nhan} · {so}/{tong}
        </span>
      </header>
      {children}
    </div>
  );
}

export const chiaNhom = <T,>(ds: readonly T[], moi: number): T[][] => Array.from({ length: Math.ceil(ds.length / moi) }, (_, i) => ds.slice(i * moi, i * moi + moi));

const MUI = { "^": "▲", ">": "▶", v: "▼", "<": "◀" } as const;

/** Lưới ô dùng cho đề in. `anTram` bỏ ô trạm (đề «Robot dừng ở đâu» không có trạm). */
export function LuoiRobot({ ban, anTram = false }: { ban: readonly string[]; anTram?: boolean }) {
  return (
    <LuoiO
      nhan="Lưới ô"
      o={ban.map((dong) =>
        [...dong].map((c) => (c === "#" ? { chu: "", lop: "tuong" } : c === "T" ? { chu: anTram ? "" : "⚡" } : c === "P" ? { chu: "●" } : c in MUI ? { chu: MUI[c as keyof typeof MUI] } : { chu: "" })),
      )}
    />
  );
}

/** Hình lưới trong đề — là HÌNH VẼ, không phải bảng dữ liệu, nên dựng bằng khối thường. */
export function LuoiO({ o, nhan }: { o: readonly (readonly { chu: string; lop?: string }[])[]; nhan: string }) {
  return (
    <div className="tsq-luoi" role="group" aria-label={nhan}>
      {o.map((hang, y) => (
        <div key={y} className="tsq-hang">
          {hang.map((c, x) => (
            <span key={x} className={c.lop ? `tsq-o ${c.lop}` : "tsq-o"}>
              {c.chu}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
