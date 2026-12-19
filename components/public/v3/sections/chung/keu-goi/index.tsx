/**
 * Khối kêu gọi đăng ký học thử / tư vấn — CHỈ phần trình bày; nút là liên kết, form thật nối ở làn sau.
 * `gon` = Figma «Tư vấn» (một dải) · `kem-anh` = Figma «Học thử» (chữ + ảnh). Danh sách cơ sở trong khung «Học thử»
 * là dữ liệu của binding miền nên không nằm ở khối chung này.
 */
import { hieuUng } from "../../../hieu-ung/lop";
import { KhungAnh } from "../../../ui/khung-anh";
import { Nut, type KieuNut } from "../../../ui/nut";
import type { AnhRef } from "@/lib/public-site/kieu";

export type KeuGoiProps = {
  bienThe: "gon" | "kem-anh";
  tieuDe: string;
  moTa?: string;
  hanhDong: { nhan: string; href: string; kieu: KieuNut }[];
  anh?: AnhRef;
  anhAlt?: string;
  ghiChu?: string;
};

export function KeuGoi({ props }: { props: KeuGoiProps }) {
  const kemAnh = props.bienThe === "kem-anh";
  return (
    <section className={`pub-khoi pub-khoi--vien pub-keu-goi pub-keu-goi--${props.bienThe} ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        <div className="pub-keu-goi-chu">
          <div className="pub-keu-goi-loi">
            <h2 className="pub-t-d2">{props.tieuDe}</h2>
            {props.moTa ? <p className={`pub-keu-goi-mo-ta ${kemAnh ? "pub-t-body-l" : "pub-t-body"}`}>{props.moTa}</p> : null}
          </div>
          <div className="pub-keu-goi-nut">
            {props.hanhDong.map((h, i) => (
              <Nut key={`${h.href}-${i}`} href={h.href} kieu={h.kieu}>
                {h.nhan}
              </Nut>
            ))}
          </div>
          {props.ghiChu ? <p className="pub-keu-goi-ghi-chu pub-t-small">{props.ghiChu}</p> : null}
        </div>
        {kemAnh ? (
          <div className="pub-keu-goi-anh">
            <KhungAnh anh={props.anh} alt={props.anhAlt} tiLe="lon" sizes="(max-width: 1023px) 100vw, 600px" />
          </div>
        ) : null}
      </div>
    </section>
  );
}
