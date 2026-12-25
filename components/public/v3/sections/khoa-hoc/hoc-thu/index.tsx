import type { AnhRef } from "@/lib/public-site/kieu";
import { hieuUng } from "../../../hieu-ung/lop";
import { KhungAnh } from "../../../ui/khung-anh";
import { Nut, type KieuNut } from "../../../ui/nut";
import "../pub3-khoa-hoc.css";

export type HocThuProps = {
  tieuDe: string;
  moTa: string;
  hanhDong: { nhan: string; href: string; kieu: KieuNut }[];
  coSo: { nhan: string; diaChi: string }[];
  ghiChu: string;
  anh?: AnhRef;
  anhAlt?: string;
};

/** Figma «Học thử» (246:111624): chữ + hai nút + hai cơ sở + giờ làm việc, ảnh bên phải. Nút dẫn tới `?free-trial=true` / tư vấn; popup bắt click. */
export function HocThu({ props }: { props: HocThuProps }) {
  return (
    <section className={`pub-khoi pub-khoi--vien pub-kh-ht ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        <div className="pub-kh-ht-chu">
          <h2 className="pub-t-d2 pub-kh-tieu-de">{props.tieuDe}</h2>
          <p className="pub-t-body-l pub-kh-phu">{props.moTa}</p>
          <div className="pub-kh-ht-nut">
            {props.hanhDong.map((h, i) => (
              <Nut key={`${h.href}-${i}`} href={h.href} kieu={h.kieu}>
                {h.nhan}
              </Nut>
            ))}
          </div>
          <ul className="pub-kh-ht-co-so">
            {props.coSo.map((c) => (
              <li key={c.nhan}>
                <p className="pub-t-title">{c.nhan}</p>
                <p className="pub-kh-ht-dia-chi pub-t-small">{c.diaChi}</p>
              </li>
            ))}
          </ul>
          <p className="pub-kh-ht-gio pub-t-small">{props.ghiChu}</p>
        </div>
        {props.anh ? <KhungAnh anh={props.anh} alt={props.anhAlt} tiLe="lon" sizes="(max-width: 1023px) 100vw, 600px" /> : null}
      </div>
    </section>
  );
}
