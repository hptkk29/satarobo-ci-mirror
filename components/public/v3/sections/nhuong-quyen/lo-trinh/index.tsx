import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import "../pub3-nhuong-quyen.css";

export function LoTrinh({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nhuong-quyen", "lo-trinh", data["nhuong-quyen"]);
  if (!d) return null;
  return (
    <section className={`pub-khoi pub-khoi--vien pub-nq-lo-trinh ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        {d.nhan ? <p className="pub-nq-nhan pub-t-eyebrow">{d.nhan}</p> : null}
        <h2 className="pub-t-d2 pub-nq-h2">{d.tieuDe}</h2>
        <ol className="pub-nq-buoc-ds">
          {d.buoc.map((b, i) => (
            <li key={`${i}-${b.tieuDe}`} className="pub-nq-buoc">
              <span className="pub-nq-so-buoc pub-t-label" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="pub-t-title">{b.tieuDe}</h3>
              {b.moTa ? <p className="pub-t-small">{b.moTa}</p> : null}
            </li>
          ))}
        </ol>
        {d.ghiChu ? <p className="pub-t-caption pub-nq-ghi-chu">{d.ghiChu}</p> : null}
      </div>
    </section>
  );
}
