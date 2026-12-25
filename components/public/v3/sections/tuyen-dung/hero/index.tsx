import { ChevronRight } from "lucide-react";
import { danhSachViecLamDto } from "@/lib/public-site/bindings/tuyen-dung-dto";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { KhungAnh } from "../../../ui/khung-anh";
import { Nut } from "../../../ui/nut";
import type { AnhCoChuThich } from "../truong";
import "../pub3-tuyen-dung.css";

export function Hero({ props, data }: { props: { tieuDe: string; moTa: string; anh: AnhCoChuThich[] }; data: Readonly<Record<string, unknown>> }) {
  const d = danhSachViecLamDto.parse(data["tuyen-dung.danh-sach"]);
  return (
    <section className={`pub-khoi pub-td-hero ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-td-hero-luoi">
        <div className="pub-td-hero-chu">
          <nav aria-label="Đường dẫn">
            <ol className="pub-vun">
              <li className="pub-vun-muc pub-t-small">
                <DuongDan href="/">Trang chủ</DuongDan>
                <ChevronRight size={14} aria-hidden="true" />
              </li>
              <li className="pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb">
                <span aria-current="page">Tuyển dụng</span>
              </li>
            </ol>
          </nav>
          <h1 className="pub-td-h1 pub-t-d1">{props.tieuDe}</h1>
          <p className="pub-t-lead pub-td-mo-ta">{props.moTa}</p>
          <div className="pub-td-nut">
            <Nut href="#vi-tri" muiTen>
              {d.viTri.length > 0 ? `Xem ${d.viTri.length} vị trí đang tuyển` : "Xem vị trí đang tuyển"}
            </Nut>
            <Nut href={d.linkGuiCv} kieu="phu">
              Gửi CV chủ động
            </Nut>
          </div>
        </div>
        <div className="pub-td-hero-anh">
          {props.anh.map((a, i) => (
            <figure key={`${a.alt}-${i}`} className={`pub-td-anh pub-td-anh--${i}`}>
              <KhungAnh anh={a.anh} alt={a.alt} tiLe="the" sizes="(max-width: 1023px) 100vw, 420px" />
              {a.chuThich ? <figcaption className="pub-t-caption">{a.chuThich}</figcaption> : null}
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
