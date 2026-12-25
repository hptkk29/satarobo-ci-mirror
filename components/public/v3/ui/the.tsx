/**
 * Figma «SR/Course Card · Offline»: cả thẻ là MỘT liên kết; rê chuột ảnh phóng 1.05 trong khung cắt, tiêu đề đổi tím,
 * nút mũi tên tô cam. Dùng cho mọi thẻ có ảnh + tiêu đề + mô tả. Trạng thái «Loading» chưa dựng (trang V3 vẽ ở server).
 */
import { ArrowRight } from "lucide-react";
import type { AnhRef } from "@/lib/public-site/kieu";
import { DuongDan } from "./duong-dan";
import { KhungAnh } from "./khung-anh";
import { Nhan } from "./nhan";

export type NoiDungThe = {
  href: string;
  tieuDe: string;
  moTa?: string;
  nhan?: string;
  anh?: AnhRef;
  anhAlt?: string;
  /** URL ảnh công khai đã giải ở binding (ảnh bìa khoá Online) — xem `KhungAnh`. */
  anhUrl?: string | null;
  gia?: string;
  giaPhu?: string;
};

export function The({ href, tieuDe, moTa, nhan, anh, anhAlt, anhUrl, gia, giaPhu }: NoiDungThe) {
  return (
    <DuongDan href={href} className="pub-the">
      <div className="pub-the-anh">
        <KhungAnh anh={anh} url={anhUrl} alt={anhAlt} tiLe="the" sizes="(max-width: 639px) 290px, (max-width: 1023px) 50vw, 404px" />
        {nhan ? <Nhan chu={nhan} /> : null}
      </div>
      <div className="pub-the-than">
        <div className="pub-the-dau">
          <h3 className="pub-the-tieu-de pub-t-h3">{tieuDe}</h3>
          <span className="pub-the-mui-ten" aria-hidden="true">
            <ArrowRight size={20} />
          </span>
        </div>
        {moTa ? <p className="pub-the-mo-ta pub-t-small">{moTa}</p> : null}
        {gia ? (
          <p className="pub-the-gia">
            <span className="pub-t-title">{gia}</span>
            {giaPhu ? <span className="pub-the-gia-phu pub-t-small">{giaPhu}</span> : null}
          </p>
        ) : null}
      </div>
    </DuongDan>
  );
}
