import { ChevronRight } from "lucide-react";
import { chuyenMucTinTucDto } from "@/lib/public-site/bindings/tin-tuc-chuyen-muc";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { TheBai } from "../the-bai";
import "../pub3-tin-tuc.css";
import "./pub3-tin-tuc-chuyen-muc.css";
import { PhanTrang } from "./phan-trang";

type Props = { nhanTrangChu: string; nhanTinTuc: string; rongPhu: string; nhanPhanTrang: string; nhanTrangTruoc: string; nhanTrangSau: string };

export function ChuyenMuc({ props, data }: { props: Props; data: Readonly<Record<string, unknown>> }) {
  const d = chuyenMucTinTucDto.parse(data["tin-tuc.chuyen-muc"]);
  return (
    <>
      <section className={`pub-khoi pub-tt-dau ${hieuUng("hien-dan")}`.trim()}>
        <div className="pub-khoi-trong pub-tt-dau-trong">
          <nav aria-label="Đường dẫn">
            <ol className="pub-vun">
              <li className="pub-vun-muc pub-t-small">
                <DuongDan href="/">{props.nhanTrangChu}</DuongDan>
                <ChevronRight size={14} aria-hidden="true" />
              </li>
              <li className="pub-vun-muc pub-t-small">
                <DuongDan href="/tin-tuc">{props.nhanTinTuc}</DuongDan>
                <ChevronRight size={14} aria-hidden="true" />
              </li>
              <li className="pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb">
                <span aria-current="page">{d.tieuDeNhan}</span>
              </li>
            </ol>
          </nav>
          <div className="pub-tt-dau-hang">
            <div className="pub-cm-tieu-de">
              <p className="pub-cm-nhan pub-t-label">{d.nhan}</p>
              <h1 className="pub-tt-h1 pub-cm-h1 pub-t-d1">
                {d.tieuDe} <span className="pub-cm-h1-nhan">{d.tieuDeNhan}</span>
              </h1>
            </div>
            <p className="pub-tt-dan pub-t-body-l">{d.moTa}</p>
          </div>
        </div>
      </section>
      <section className="pub-khoi pub-tt-luoi-khoi">
        <div className="pub-khoi-trong">
          {d.bai.length === 0 ? (
            <div className="pub-tt-rong pub-t-body-l">
              <p className="pub-cm-rong-chinh pub-t-title">{d.rong}</p>
              <p>{props.rongPhu}</p>
            </div>
          ) : (
            <>
              <div className="pub-tt-lq-ds">
                {d.bai.map((b, i) => (
                  <TheBai key={b.slug} b={b} sizes="(max-width: 1023px) 100vw, 410px" uuTien={i < 3} />
                ))}
              </div>
              <PhanTrang hienTai={d.trangHienTai} tong={d.tongTrang} baseHref={d.baseHref} nhan={props.nhanPhanTrang} truoc={props.nhanTrangTruoc} sau={props.nhanTrangSau} />
            </>
          )}
        </div>
      </section>
    </>
  );
}
