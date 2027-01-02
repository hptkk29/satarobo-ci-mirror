"use client";
/**
 * Mục lục và một trang mẫu THẬT của cuốn đã review (`lib/tu-sach/review.ts`). Dùng ở màn giới thiệu và chi tiết sách.
 * Đo: mở ra ⇒ `experience_start`; trang mẫu hiện tới mép dưới ⇒ `result_view`. Nơi dùng giữ việc chống phát trùng.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { BookOpen } from "lucide-react";
import type { ReviewSach } from "@/lib/tu-sach/review";

export type DoTrangMau = (ten: "experience_start" | "result_view") => void;

export function TrangMau({ r, ten, mo, onDoi, onDo, children }: { r: ReviewSach; ten: string; mo: boolean; onDoi: (mo: boolean) => void; onDo: DoTrangMau; /** Phần đứng trước trang mẫu. */ children?: ReactNode }) {
  const khung = useRef<HTMLDetailsElement>(null);
  const het = useRef<HTMLSpanElement>(null);

  // Mở bằng bìa thì đưa trang mẫu vào tầm mắt; tự bấm vào tiêu đề thì nó đã ở trong tầm mắt.
  useEffect(() => {
    if (mo) khung.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  }, [mo]);

  useEffect(() => {
    const o = het.current;
    if (!mo || !o) return;
    onDo("experience_start");
    if (typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver((ds) => {
      if (!ds.at(-1)?.isIntersecting) return;
      onDo("result_view");
      io.disconnect();
    });
    io.observe(o);
    return () => io.disconnect();
  }, [mo, onDo]);

  return (
    <details ref={khung} className="tsv-gt-mo" open={mo} onToggle={(e) => onDoi(e.currentTarget.open)}>
      <summary>
        <BookOpen size={18} aria-hidden="true" />
        Xem trang mẫu và mục lục
      </summary>
      {children}
      <div>
        <figure>
          <img src={`/api/tu-sach/trang/${r.so}/${r.trangMau.so}`} alt={`Trang ${r.trangMau.so} của sách “${ten}”: ${r.trangMau.noi}`} loading="lazy" width={992} height={1403} />
          <span ref={het} className="tsv-gt-het" aria-hidden="true" data-testid="moc-het-trang-mau" />
          <figcaption>
            Trang {r.trangMau.so}: {r.trangMau.noi}
          </figcaption>
        </figure>
        <ol aria-label="Mục lục">
          {r.mucLuc.map(([muc, trang]) => (
            <li key={muc}>
              <span>{muc}</span>
              <small>tr. {trang}</small>
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}
