"use client";

/**
 * Trình xem MỘT tờ (Figma «Xem quà · Worksheet»): cột số trang bên trái, tờ A4 ở giữa, khung «Dùng worksheet» bên phải.
 * - Mọi trang A4 vẫn nằm trong DOM, là anh em của nhau (`.ggd-trang-in~.ggd-trang-in` của ảnh xem trước dựa vào đó); chỉ ẨN trang không chọn
 *   bằng CSS `@media screen` theo `data-to`. Không còn CSS/chức năng in chuyên dụng (HF5-F3); không hứa gì về Ctrl+P của trình duyệt.
 * - Chưa chạy JS (hoặc trước khi gắn) thì `data-to` chưa có ⇒ mọi trang hiện ra xếp dọc như trước: không mất nội dung.
 * - [ĐẢO HF4/HF5-F3 — Owner 19/12/2026, phản hồi khách «ko làm được»] thanh hành động: «Xem đáp án» (mở trang đáp án CÙNG nhóm tuổi với tờ đang xem, «Về trang đề» quay lại đúng tờ đó),
 *   «In tờ này», «In cả bộ». Nút in đặt cờ `html[data-tsq-in]` NGAY trước `window.print()` và gỡ ở `afterprint`; CSS in (`tu-sach-qua-in.css`)
 *   chỉ bật khi có cờ ⇒ Ctrl+P thường và trang khác không đổi.
 */
import { useEffect, useState, type ReactNode } from "react";
import { BookOpenCheck, Printer } from "lucide-react";
import "@/app/(public)/pub-design/tu-sach-qua-in.css";

export type NhanTo = { ngan: string; day: string };
export type CheDoIn = "to" | "bo";
export const CO_IN = "data-tsq-in";

/** Đặt cờ in rồi mở hộp thoại in; cờ gỡ khi trình duyệt báo in xong (`afterprint`) — có trình duyệt mở hộp thoại không chặn luồng. */
export function inWorksheet(cheDo: CheDoIn): void {
  const goc = document.documentElement;
  const go = () => {
    goc.removeAttribute(CO_IN);
    window.removeEventListener("afterprint", go);
  };
  goc.setAttribute(CO_IN, cheDo);
  window.addEventListener("afterprint", go);
  window.print();
}

export function XemTungTo({ cacTo, cachDung, capDapAn, children }: { cacTo: readonly NhanTo[]; cachDung: readonly string[]; /** Tờ đề thứ i+1 ⇒ số tờ đáp án của nó; các tờ sau tờ đề cuối là đáp án. */ capDapAn?: readonly number[]; children: ReactNode }) {
  const [to, setTo] = useState<number | null>(null);
  useEffect(() => setTo(1), []);
  const [tuDe, setTuDe] = useState<number | null>(null);
  const dangXem = to ?? 1;
  const toDapAn = capDapAn?.[dangXem - 1];
  // Tới thẳng trang đáp án bằng cột số trang (hoặc «Trang sau») ⇒ về tờ đề đầu tiên của chính nhóm đó.
  const veDe = capDapAn && toDapAn === undefined ? (tuDe !== null && capDapAn[tuDe - 1] === dangXem ? tuDe : capDapAn.indexOf(dangXem) + 1) : 0;
  const nhay = () => {
    if (toDapAn === undefined) return setTo(veDe);
    setTuDe(dangXem);
    setTo(toDapAn);
  };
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
      <div className="tsq-hanh ggd-khong-in" role="group" aria-label="Thao tác với worksheet">
        {capDapAn ? (
          <button type="button" className="tsq-hanh-nut tsq-hanh-nut--chinh" onClick={nhay}>
            <BookOpenCheck size={18} aria-hidden="true" /> {toDapAn === undefined ? "Về trang đề" : "Xem đáp án"}
          </button>
        ) : null}
        <button type="button" className="tsq-hanh-nut" onClick={() => inWorksheet("to")}>
          <Printer size={18} aria-hidden="true" /> In tờ này
        </button>
        <button type="button" className="tsq-hanh-nut" onClick={() => inWorksheet("bo")}>
          <Printer size={18} aria-hidden="true" /> In cả bộ ({cacTo.length} trang)
        </button>
      </div>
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
