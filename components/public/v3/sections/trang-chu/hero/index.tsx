/**
 * Hero trang chủ (Figma «Trang chủ · Desktop» → Hero 1440×780, Tablet 860, Mobile 836): ảnh nền phủ kín + hai lớp scrim + nội dung đáy-trái.
 * Phát dấu `data-pub3-hero-anh`: khung V3 dùng nó (CSS `:has`) để đặt header TRONG SUỐT đè lên ảnh. Ảnh là ảnh LCP (`priority`).
 */
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { AnhRef } from "@/lib/public-site/kieu";
import { Nut } from "../../../ui/nut";

export type HeroProps = {
  nhan: string;
  tieuDe: string[];
  moTa: string;
  anh: AnhRef;
  anhAlt: string;
  chuThichAnh: string;
  hanhDongChinh: { nhan: string; href: string };
  hanhDongPhu: { nhan: string; href: string };
};

export function Hero({ props }: { props: HeroProps }) {
  return (
    <section className="pub-hero" data-pub3-hero-anh="">
      {props.anh.loai === "thiet-ke" ? <PubAnh id={props.anh.id} vt={props.anh.vt} alt={props.anhAlt} sizes="100vw" priority className="pub-hero-anh" /> : null}
      <div className="pub-hero-scrim" aria-hidden="true" />
      <div className="pub-hero-scrim-trai" aria-hidden="true" />
      <div className="pub-hero-trong">
        <div className="pub-hero-chu">
          <p className="pub-hero-nhan pub-t-body-sb">{props.nhan}</p>
          <h1 className="pub-hero-h1 pub-t-d1">
            {props.tieuDe.map((d) => (
              <span key={d} className="pub-hero-dong">
                {d}
              </span>
            ))}
          </h1>
          <p className="pub-hero-mo-ta pub-t-body-l">{props.moTa}</p>
          <div className="pub-hero-hanh-dong">
            <Nut href={props.hanhDongChinh.href} kieu="chinh" lon>
              {props.hanhDongChinh.nhan}
            </Nut>
            <Nut href={props.hanhDongPhu.href} kieu="anh">
              {props.hanhDongPhu.nhan}
            </Nut>
          </div>
        </div>
        <p className="pub-hero-chu-thich pub-t-caption">{props.chuThichAnh}</p>
      </div>
    </section>
  );
}
