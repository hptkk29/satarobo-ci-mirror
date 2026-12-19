"use client";

/**
 * Trình xem MỘT tờ (Figma «Xem quà · Worksheet»): cột số trang bên trái, tờ A4 ở giữa, khung «Dùng worksheet» bên phải.
 * - Mọi trang A4 vẫn nằm trong DOM, là anh em của nhau (`.ggd-trang-in~.ggd-trang-in` của ảnh xem trước dựa vào đó); chỉ ẨN trang không chọn
 *   bằng CSS `@media screen` theo `data-to`. Không còn CSS/chức năng in chuyên dụng (HF5-F3); không hứa gì về Ctrl+P của trình duyệt.
 * - Chưa chạy JS (hoặc trước khi gắn) thì `data-to` chưa có ⇒ mọi trang hiện ra xếp dọc như trước: không mất nội dung.
 */
import { useEffect, useState, type ReactNode } from "react";

export type NhanTo = { ngan: string; day: string };

export function XemTungTo({ cacTo, cachDung, children }: { cacTo: readonly NhanTo[]; cachDung: readonly string[]; children: ReactNode }) {
  const [to, setTo] = useState<number | null>(null);
  useEffect(() => setTo(1), []);
  return (
    <div className="tsq-xem">
      <nav className="tsq-rail ggd-khong-in" aria-label="Chọn trang">
        <ul>
          {cacTo.map((t, i) => (
            <li key={t.ngan}>
              <button type="button" className="tsq-rail-nut" aria-label={`Trang ${i + 1}: ${t.day}`} aria-current={to === i + 1 ? "page" : undefined} onClick={() => setTo(i + 1)}>
                {t.ngan}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="tsq-cac-to" data-to={to ?? undefined}>
        {children}
      </div>
      <aside className="tsq-dung ggd-khong-in" aria-labelledby="tsq-dung-ten">
        <h2 id="tsq-dung-ten">Dùng worksheet</h2>
        <ul>
          {cachDung.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </aside>
      <div className="tsq-truoc-sau ggd-khong-in">
        <button type="button" className="tsq-nut-chuyen" disabled={(to ?? 1) <= 1} onClick={() => setTo((t) => Math.max(1, (t ?? 1) - 1))}>
          Trang trước
        </button>
        <button type="button" className="tsq-nut-chuyen" disabled={(to ?? 1) >= cacTo.length} onClick={() => setTo((t) => Math.min(cacTo.length, (t ?? 1) + 1))}>
          Trang sau
        </button>
      </div>
    </div>
  );
}
