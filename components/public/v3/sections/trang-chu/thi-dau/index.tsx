/** «Thi đấu» (Figma): ảnh lớn trái; phải là nhãn cuộc thi, tiêu đề hai dòng, đoạn mô tả, hai ảnh dọc và liên kết tin. Tablet / mobile xếp một cột (ảnh lớn trên). */
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { AnhRef } from "@/lib/public-site/kieu";
import { LienKetMuiTen } from "../../../ui/lien-ket-mui-ten";
import { LightboxAnh } from "../../../ui/lightbox-anh";

export type ThiDauProps = {
  nhan: string;
  tieuDe: string[];
  moTa: string;
  anhLon: AnhRef;
  anhLonAlt: string;
  anhNho: { anh: AnhRef; alt: string }[];
  lienKet: { nhan: string; href: string };
};

/** Nút phủ ảnh mở lightbox (đảo `LightboxAnh` bắt click uỷ quyền theo `data-pub3-phong-to`). */
function NutPhongTo({ vt, alt }: { vt: number; alt: string }) {
  return <button type="button" className="pub-phong-to" data-pub3-phong-to={vt} aria-label={`Phóng to ảnh: ${alt}`} />;
}

export function ThiDau({ props }: { props: ThiDauProps }) {
  // Thứ tự lightbox theo khung Figma: các ảnh nhỏ trước, ảnh lớn cuối («3 / 3»).
  const dai = [...props.anhNho.map((a) => ({ anh: a.anh, alt: a.alt })), { anh: props.anhLon, alt: props.anhLonAlt }].flatMap((a) => (a.anh.loai === "thiet-ke" ? [{ id: a.anh.id, alt: a.alt, chuThich: a.alt }] : []));
  return (
    <section className="pub-sec pub-td">
      <div className="pub-sec-trong pub-td-trong">
        <div className="pub-td-anh-lon">
          {props.anhLon.loai === "thiet-ke" ? <PubAnh id={props.anhLon.id} vt={props.anhLon.vt} alt={props.anhLonAlt} sizes="(max-width: 1023px) 100vw, 740px" className="pub-td-anh" /> : null}
          <NutPhongTo vt={props.anhNho.length} alt={props.anhLonAlt} />
        </div>
        <div className="pub-td-chu">
          <p className="pub-td-nhan pub-t-body-sb">{props.nhan}</p>
          <h2 className="pub-td-tieu-de">
            {props.tieuDe.map((d) => (
              <span key={d} className="pub-td-dong">
                {d}
              </span>
            ))}
          </h2>
          <p className="pub-td-mo-ta pub-t-body-l">{props.moTa}</p>
          <div className="pub-td-anh-nho">
            {props.anhNho.map((a, i) => (
              <div key={i} className="pub-td-anh-nho-khung">
                {a.anh.loai === "thiet-ke" ? <PubAnh id={a.anh.id} vt={a.anh.vt} alt={a.alt} sizes="(max-width: 639px) 167px, 222px" className="pub-td-anh" /> : null}
                <NutPhongTo vt={i} alt={a.alt} />
              </div>
            ))}
          </div>
          <LienKetMuiTen href={props.lienKet.href} nhan={props.lienKet.nhan} />
        </div>
      </div>
      <LightboxAnh nhan="Ảnh cuộc thi" anh={dai} />
    </section>
  );
}
