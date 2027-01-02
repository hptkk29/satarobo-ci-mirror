import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import "../pub3-nhuong-quyen.css";

export function QuanTri({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nhuong-quyen", "quan-tri", data["nhuong-quyen"]);
  if (!d) return null;
  return (
    <section className={`pub-khoi pub-khoi--vien pub-nq-quan-tri ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        {d.nhan ? <p className="pub-nq-nhan pub-t-eyebrow">{d.nhan}</p> : null}
        <h2 className="pub-t-d2 pub-nq-h2">{d.tieuDe}</h2>
        {d.moTa ? <p className="pub-t-body-l pub-nq-dan">{d.moTa}</p> : null}
        <ul className="pub-nq-module-ds">
          {d.muc.map((m, i) => (
            <li key={`${i}-${m.tieuDe}`} className="pub-nq-module">
              <h3 className="pub-t-title">{m.tieuDe}</h3>
              {m.moTa ? <p className="pub-t-small">{m.moTa}</p> : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
