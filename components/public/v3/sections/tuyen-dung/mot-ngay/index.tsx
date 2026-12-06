import { hieuUng } from "../../../hieu-ung/lop";
import { KhungAnh } from "../../../ui/khung-anh";
import type { AnhCoChuThich } from "../truong";
import "../pub3-tuyen-dung.css";

export function MotNgay({ props }: { props: { tieuDe: string; moTa: string; anh: AnhCoChuThich[] } }) {
  return (
    <section className={`pub-khoi pub-td-ngay ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        <h2 className="pub-t-d2">{props.tieuDe}</h2>
        {props.moTa ? <p className="pub-t-body-l pub-td-ngay-mo-ta">{props.moTa}</p> : null}
        <div className="pub-td-ngay-luoi">
          {props.anh.map((a, i) => (
            <figure key={`${a.alt}-${i}`} className={`pub-td-ngay-anh pub-td-ngay-anh--${i}`}>
              <KhungAnh anh={a.anh} alt={a.alt} tiLe="the" sizes="(max-width: 1023px) 100vw, 520px" />
              {a.chuThich ? <figcaption className="pub-t-caption">{a.chuThich}</figcaption> : null}
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
