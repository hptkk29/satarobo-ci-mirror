import { ArrowLeft, ArrowRight } from "lucide-react";
import { DuongDan } from "../../../ui/duong-dan";

/** Cửa sổ trang giống V2 (`app/(public)/tin-tuc/_components/pagination.tsx`): trang đầu, trang cuối và ±2 quanh trang hiện tại; chỗ hở là «…». */
export function cuaSoTrang(hienTai: number, tong: number): (number | "…")[] {
  const ra: (number | "…")[] = [];
  for (let i = 1; i <= tong; i++) {
    if (i === 1 || i === tong || Math.abs(i - hienTai) <= 2) ra.push(i);
    else if (ra[ra.length - 1] !== "…") ra.push("…");
  }
  return ra;
}

/** Đường dẫn thật có `?page=` (như V2 — kể cả trang 1) để bot và người dùng không JS đều đi được. */
const href = (goc: string, trang: number) => `${goc}${goc.includes("?") ? "&" : "?"}page=${trang}`;

export function PhanTrang({ hienTai, tong, baseHref, nhan, truoc, sau }: { hienTai: number; tong: number; baseHref: string; nhan: string; truoc: string; sau: string }) {
  if (tong <= 1) return null;
  return (
    <nav className="pub-cm-pt" aria-label={nhan}>
      {hienTai > 1 ? (
        <DuongDan href={href(baseHref, hienTai - 1)} className="pub-cm-pt-o" aria-label={truoc}>
          <ArrowLeft size={16} aria-hidden="true" />
        </DuongDan>
      ) : (
        <span className="pub-cm-pt-o pub-cm-pt-o--tat" aria-hidden="true">
          <ArrowLeft size={16} aria-hidden="true" />
        </span>
      )}
      {cuaSoTrang(hienTai, tong).map((p, i) =>
        p === "…" ? (
          <span key={`ho-${i}`} className="pub-cm-pt-ho" aria-hidden="true">
            …
          </span>
        ) : (
          <DuongDan key={p} href={href(baseHref, p)} className={p === hienTai ? "pub-cm-pt-o pub-cm-pt-o--nay pub-t-body-sb" : "pub-cm-pt-o pub-t-body-sb"} aria-current={p === hienTai ? "page" : undefined}>
            {p}
          </DuongDan>
        ),
      )}
      {hienTai < tong ? (
        <DuongDan href={href(baseHref, hienTai + 1)} className="pub-cm-pt-o" aria-label={sau}>
          <ArrowRight size={16} aria-hidden="true" />
        </DuongDan>
      ) : (
        <span className="pub-cm-pt-o pub-cm-pt-o--tat" aria-hidden="true">
          <ArrowRight size={16} aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
