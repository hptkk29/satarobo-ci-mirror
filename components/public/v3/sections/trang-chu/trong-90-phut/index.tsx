/**
 * «Trong 90 phút» (Figma): bốn bước, mỗi bước một ảnh dọc 308×420 + tên + một dòng mô tả. Máy tính một hàng bốn; tablet lưới 2×2;
 * mobile cuộn ngang (thẻ rộng 260, bám mép — khung «Cuộn ngang»).
 */
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { AnhRef } from "@/lib/public-site/kieu";
import { TieuDeMuc } from "../../../ui/tieu-de-muc";

export type Trong90PhutProps = {
  tieuDe: string;
  moTa: string;
  buoc: { ten: string; moTa: string; anh: AnhRef; anhAlt: string }[];
};

export function Trong90Phut({ props }: { props: Trong90PhutProps }) {
  return (
    <section className="pub-sec pub-b90" id="trong-90-phut">
      <div className="pub-sec-trong pub-b90-trong">
        <TieuDeMuc tieuDe={props.tieuDe} moTa={props.moTa} />
        <ol className="pub-b90-ds">
          {props.buoc.map((b) => (
            <li key={b.ten} className="pub-b90-buoc">
              <div className="pub-b90-anh">{b.anh.loai === "thiet-ke" ? <PubAnh id={b.anh.id} vt={b.anh.vt} alt={b.anhAlt} sizes="(max-width: 639px) 260px, (max-width: 1023px) 362px, 308px" className="pub-b90-anh-img" /> : null}</div>
              <div className="pub-b90-chu">
                <h3 className="pub-t-h2">{b.ten}</h3>
                <p className="pub-t-small pub-b90-mo-ta">{b.moTa}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
