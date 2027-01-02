import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import "../pub3-nhuong-quyen.css";

export function HoTro({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nhuong-quyen", "ho-tro", data["nhuong-quyen"]);
  if (!d) return null;
  return (
    <section className={`pub-khoi pub-khoi--vien pub-nq-ho-tro ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-nq-hai-cot">
        <div className="pub-nq-cot-tieu">
          {d.nhan ? <p className="pub-nq-nhan pub-t-eyebrow">{d.nhan}</p> : null}
          <h2 className="pub-t-d2 pub-nq-h2">{d.tieuDe}</h2>
          {d.moTa ? <p className="pub-t-body-l pub-nq-dan">{d.moTa}</p> : null}
        </div>
        <ul className="pub-nq-viec-ds">
          {d.muc.map((m, i) => (
            <li key={`${i}-${m.tieuDe}`} className="pub-nq-viec">
              <h3 className="pub-t-title">{m.tieuDe}</h3>
              {m.moTa ? <p className="pub-t-body">{m.moTa}</p> : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
