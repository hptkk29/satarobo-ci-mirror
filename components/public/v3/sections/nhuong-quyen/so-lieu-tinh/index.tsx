import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import "../pub3-nhuong-quyen.css";

export function SoLieuTinh({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nhuong-quyen", "so-lieu-tinh", data["nhuong-quyen"]);
  if (!d) return null;
  return (
    <section id="so-lieu" className={`pub-khoi pub-khoi--vien pub-nq-so-lieu ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        {d.nhan ? <p className="pub-nq-nhan pub-t-eyebrow">{d.nhan}</p> : null}
        <h2 className="pub-t-d2 pub-nq-h2">{d.tieuDe}</h2>
        {d.moTa ? <p className="pub-t-body-l pub-nq-dan">{d.moTa}</p> : null}
        <div className="pub-nq-bang" tabIndex={0} role="region" aria-label={d.tieuDe}>
          <table>
            <caption className="pub-nq-an-nhan">{d.tieuDe}</caption>
            <thead>
              <tr>
                {d.cot.map((c, i) => (
                  <th key={`${i}-${c}`} scope="col" className="pub-t-small-sb">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.dong.map((r, i) => (
                <tr key={i}>
                  {r.map((o, j) =>
                    j === 0 ? (
                      <th key={j} scope="row" className="pub-t-body-sb">
                        {o}
                      </th>
                    ) : (
                      <td key={j} className="pub-t-body">
                        {o}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {d.ghiChu ? <p className="pub-t-caption pub-nq-ghi-chu">{d.ghiChu}</p> : null}
        {d.nguon ? <p className="pub-t-caption pub-nq-ghi-chu">Nguồn: {d.nguon}</p> : null}
      </div>
    </section>
  );
}
