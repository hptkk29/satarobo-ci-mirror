/**
 * Hero trang chủ (Figma «Trang chủ · Desktop» → Hero 1440×780, Tablet 860, Mobile 836): ảnh nền phủ kín + hai lớp scrim + nội dung đáy-trái.
 * Phát dấu `data-pub3-hero-anh`: khung V3 dùng nó (CSS `:has`) để đặt header TRONG SUỐT đè lên ảnh. Ảnh là ảnh LCP (`priority`).
 *
 * Hero nhiều ảnh (Owner 07/12): ảnh chính đứng yên ở dưới cùng (LCP, không hoạt ảnh); tối đa 2 ảnh thêm phủ lên. `XoayAnhHero` (ui/, client)
 * đổi `data-anh-hien` mỗi 6 giây, CSS chuyển mờ 0,6 giây; chú thích đổi cùng nhịp. Máy chủ vẽ `data-anh-hien="1"` ⇒ không JS vẫn là ảnh chính.
 * `prefers-reduced-motion` ⇒ không xoay.
 * Mỗi ảnh có điểm căn riêng (`tieuDiem`) qua biến CSS — ảnh không bị căn vào trần nhà / khoảng trống.
 */
import type { CSSProperties } from "react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { AnhRef } from "@/lib/public-site/kieu";
import { Nut } from "../../../ui/nut";
import { XoayAnhHero } from "../../../ui/xoay-anh-hero";

type TieuDiem = { pc: string; mb?: string };

export type HeroProps = {
  nhan: string;
  tieuDe: string[];
  moTa: string;
  anh: AnhRef;
  anhAlt: string;
  chuThichAnh: string;
  tieuDiemAnh?: TieuDiem;
  anhThem?: { anh: AnhRef; alt: string; chuThich: string; tieuDiem?: TieuDiem }[];
  anhChinhDienThoai?: 2 | 3;
  hanhDongChinh: { nhan: string; href: string };
  hanhDongPhu: { nhan: string; href: string };
};

function bienTieuDiem(t: TieuDiem | undefined): CSSProperties | undefined {
  if (!t) return undefined;
  return { "--v3-hero-vt": t.pc, "--v3-hero-vt-mb": t.mb ?? t.pc } as CSSProperties;
}

export function Hero({ props }: { props: HeroProps }) {
  const them = (props.anhThem ?? []).filter((a) => a.anh.loai === "thiet-ke");
  const soAnh = 1 + them.length;
  const chuThich = [props.chuThichAnh, ...them.map((a) => a.chuThich)];
  // Ảnh đứng đầu trên điện thoại (Owner 09/12): CSS đảo vai ảnh này với ảnh chính ở khung ≤ 640px; tải ngay (là ảnh LCP của điện thoại).
  const chinhMb = props.anhChinhDienThoai && props.anhChinhDienThoai <= soAnh ? props.anhChinhDienThoai : undefined;
  return (
    <section className="pub-hero" data-pub3-hero-anh="" data-so-anh={soAnh} data-anh-hien="1" data-chinh-mb={chinhMb}>
      {soAnh > 1 ? <XoayAnhHero soAnh={soAnh} /> : null}
      {props.anh.loai === "thiet-ke" ? (
        <PubAnh id={props.anh.id} vt={props.anh.vt} alt={props.anhAlt} sizes="100vw" priority className="pub-hero-anh" style={bienTieuDiem(props.tieuDiemAnh)} />
      ) : null}
      {them.map((a, i) =>
        a.anh.loai === "thiet-ke" ? (
          <PubAnh
            key={`${a.anh.id}-${i}`}
            id={a.anh.id}
            vt={a.anh.vt}
            alt={a.alt}
            sizes="100vw"
            className="pub-hero-anh pub-hero-anh-xoay"
            data-thu-tu={i + 2}
            loading={i + 2 === chinhMb ? "eager" : undefined}
            style={bienTieuDiem(a.tieuDiem)}
          />
        ) : null,
      )}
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
        {soAnh === 1 ? (
          <p className="pub-hero-chu-thich pub-t-caption">{props.chuThichAnh}</p>
        ) : (
          <p className="pub-hero-chu-thich pub-hero-chu-thich-xoay pub-t-caption" aria-hidden="true">
            {chuThich.map((c, i) => (
              <span key={`${c}-${i}`} data-thu-tu={i + 1}>
                {c}
              </span>
            ))}
          </p>
        )}
      </div>
    </section>
  );
}
