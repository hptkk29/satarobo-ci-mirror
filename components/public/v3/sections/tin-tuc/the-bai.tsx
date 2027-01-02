import { ArrowRight } from "lucide-react";
import type { BaiTinTucDto } from "@/lib/public-site/bindings/tin-tuc-dto";
import { DuongDan } from "../../ui/duong-dan";
import { AnhBia } from "./anh-bia";

/**
 * Thẻ bài viết (Figma «Bài · …»): cả thẻ là MỘT liên kết. Cùng một cấu trúc cho thẻ lớn / ngang / liên quan — kiểu hiển thị do CSS theo vị trí quyết định
 * (`pub-tt-luoi`: lớn, ngang; `pub-tt-lq`: dọc). `data-cm` = chỉ số chuyên mục cho bộ lọc CSS. Thẻ chỉ có ngày ở trang chi tiết, không ở thẻ (đúng Figma).
 */
export function TheBai({ b, lopThem = "", sizes, uuTien = false }: { b: BaiTinTucDto; lopThem?: string; sizes: string; uuTien?: boolean }) {
  return (
    <article className={`pub-tt-the ${lopThem}`.trim()} data-cm={b.chiSoChuyenMuc}>
      <DuongDan href={`/tin-tuc/${b.slug}`} className="pub-tt-the-lk">
        <AnhBia src={b.anhBia} alt={b.tieuDe} sizes={sizes} uuTien={uuTien} />
        <div className="pub-tt-the-chu">
          <p className="pub-tt-meta pub-t-caption">
            {b.chuyenMuc ? <span className="pub-tt-meta-cm">{b.chuyenMuc}</span> : null}
            {b.chuyenMuc ? <span aria-hidden="true">·</span> : null}
            <span>{b.phutDoc} phút đọc</span>
          </p>
          <h3 className="pub-tt-the-tieu pub-t-h3">{b.tieuDe}</h3>
          {b.tomTat ? <p className="pub-tt-the-tom pub-t-small">{b.tomTat}</p> : null}
          <span className="pub-tt-doc pub-t-body-sb">
            Đọc bài
            <ArrowRight size={16} aria-hidden="true" />
          </span>
        </div>
      </DuongDan>
    </article>
  );
}
