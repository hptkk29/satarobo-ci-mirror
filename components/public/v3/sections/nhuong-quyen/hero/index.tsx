import { ChevronRight } from "lucide-react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { coNoiDung, docMuc } from "@/lib/public-site/noi-dung-trang";
import type { AnhRef } from "@/lib/public-site/kieu";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { Nut } from "../../../ui/nut";
import "../pub3-nhuong-quyen.css";

export function Hero({ props, data }: { props: { tenTrang: string; anh: AnhRef; anhAlt: string }; data: Readonly<Record<string, unknown>> }) {
  const muc = data["nhuong-quyen"];
  const h = docMuc("nhuong-quyen", "hero", muc);
  const co = coNoiDung(muc as Record<string, unknown>);
  return (
    <section className={`pub-khoi pub-nq-hero ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-nq-hero-luoi">
        <div className="pub-nq-hero-chu">
          <nav aria-label="Đường dẫn">
            <ol className="pub-vun">
              <li className="pub-vun-muc pub-t-small">
                <DuongDan href="/">Trang chủ</DuongDan>
                <ChevronRight size={14} aria-hidden="true" />
              </li>
              <li className="pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb">
                <span aria-current="page">{props.tenTrang}</span>
              </li>
            </ol>
          </nav>
          {h?.nhan ? <p className="pub-nq-nhan pub-t-eyebrow">{h.nhan}</p> : null}
          <h1 className="pub-nq-h1 pub-t-d2">{h ? h.tieuDe : props.tenTrang}</h1>
          {h?.moTa ? <p className="pub-nq-dan pub-t-lead">{h.moTa}</p> : null}
          {!h && !co ? <p className="pub-nq-rong pub-t-body-l">Nội dung đang được cập nhật.</p> : null}
          {h && (h.nutChinh || h.nutPhu) ? (
            <div className="pub-nq-nut">
              {h.nutChinh ? <Nut href={h.nutChinh.href}>{h.nutChinh.nhan}</Nut> : null}
              {h.nutPhu ? (
                <Nut href={h.nutPhu.href} kieu="phu">
                  {h.nutPhu.nhan}
                </Nut>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="pub-nq-hero-anh">
          {props.anh.loai === "thiet-ke" ? <PubAnh id={props.anh.id} vt={props.anh.vt} alt={props.anhAlt} sizes="(max-width: 1023px) 60vw, 420px" className="pub-nq-hero-hinh" priority /> : null}
        </div>
      </div>
    </section>
  );
}
