/** «Bắt đầu từ đâu» (Figma): hai ô ảnh lớn theo độ tuổi, nhãn + tiêu đề + chip bộ robot đặt trên scrim. Mỗi ô là MỘT liên kết. */
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { AnhRef } from "@/lib/public-site/kieu";
import { DuongDan } from "../../../ui/duong-dan";

export type BatDauProps = {
  tieuDe: string;
  o: { nhan: string; tieuDe: string; chip: string; href: string; anh: AnhRef; anhAlt: string }[];
};

export function BatDau({ props }: { props: BatDauProps }) {
  return (
    <section className="pub-sec pub-bd">
      <div className="pub-sec-trong pub-bd-trong">
        <h2 className="pub-t-d2 pub-bd-tieu-de">{props.tieuDe}</h2>
        <div className="pub-bd-luoi">
          {props.o.map((o) => (
            <DuongDan key={o.href + o.tieuDe} href={o.href} className="pub-bd-o">
              {o.anh.loai === "thiet-ke" ? <PubAnh id={o.anh.id} vt={o.anh.vt} alt={o.anhAlt} sizes="(max-width: 1023px) 100vw, 632px" className="pub-bd-anh" /> : null}
              <span className="pub-bd-scrim" aria-hidden="true" />
              <span className="pub-bd-chu">
                <span className="pub-bd-nhan pub-t-body-sb">{o.nhan}</span>
                <span className="pub-bd-o-tieu-de pub-t-d2">{o.tieuDe}</span>
                <span className="pub-bd-chip pub-t-label">{o.chip}</span>
              </span>
            </DuongDan>
          ))}
        </div>
      </div>
    </section>
  );
}
