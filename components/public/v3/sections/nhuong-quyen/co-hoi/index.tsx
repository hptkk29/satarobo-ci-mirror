import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import "../pub3-nhuong-quyen.css";

export function CoHoi({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nhuong-quyen", "co-hoi", data["nhuong-quyen"]);
  if (!d) return null;
  return (
    <section className={`pub-khoi pub-khoi--vien pub-nq-co-hoi ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-nq-hai-cot">
        <div className="pub-nq-cot-tieu">
          {d.nhan ? <p className="pub-nq-nhan pub-t-eyebrow">{d.nhan}</p> : null}
          <h2 className="pub-t-d2 pub-nq-h2">{d.tieuDe}</h2>
        </div>
        <ul className="pub-nq-ly-do-ds">
          {d.muc.map((m, i) => (
            <li key={`${i}-${m.tieuDe}`} className="pub-nq-ly-do">
              <h3 className="pub-t-title">{m.tieuDe}</h3>
              <p className="pub-t-body">{m.moTa}</p>
              {m.nguon ? <p className="pub-t-caption pub-nq-nguon">Nguồn: {m.nguon}</p> : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
