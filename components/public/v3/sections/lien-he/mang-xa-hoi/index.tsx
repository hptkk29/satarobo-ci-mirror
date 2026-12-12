import { lienHeDto } from "@/lib/public-site/bindings/lien-he-dto";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { BieuTuongMang } from "./bieu-tuong";
import "../pub3-lien-he.css";

export function MangXaHoi({ props, data }: { props: { tieuDe: string; moTa: string }; data: Readonly<Record<string, unknown>> }) {
  const d = lienHeDto.parse(data["lien-he"]);
  return (
    <section className={`pub-khoi pub-khoi--vien ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-lh-mxh">
        <div className="pub-lh-mxh-chu">
          <h2 className="pub-t-d2">{props.tieuDe}</h2>
          <p className="pub-t-body pub-lh-mxh-mo-ta">{props.moTa}</p>
        </div>
        <ul className="pub-lh-mxh-ds">
          {d.mangXaHoi.map((m) => (
            <li key={m.ma}>
              <DuongDan href={m.href} target="_blank" rel="noopener noreferrer" className="pub-nut pub-nut--phu" aria-label={`${m.nhan} Sata Robo (mở tab mới)`}>
                <BieuTuongMang ma={m.ma} />
                <span>{m.nhan}</span>
              </DuongDan>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
