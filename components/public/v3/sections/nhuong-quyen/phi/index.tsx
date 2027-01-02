import type { CSSProperties } from "react";
import { Info } from "lucide-react";
import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import "../pub3-nhuong-quyen.css";

export function Phi({ props, data }: { props: { nhanCotDau: string }; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nhuong-quyen", "phi", data["nhuong-quyen"]);
  if (!d) return null;
  return (
    <section id="phi" className={`pub-khoi pub-nq-phi ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        {d.nhan ? <p className="pub-nq-nhan pub-t-eyebrow">{d.nhan}</p> : null}
        <h2 className="pub-t-d2 pub-nq-h2">{d.tieuDe}</h2>
        {d.moTa ? <p className="pub-t-body-l pub-nq-dan">{d.moTa}</p> : null}
        <div className="pub-nq-bang pub-nq-bang--phi" tabIndex={0} role="region" aria-label={d.tieuDe}>
          <table style={{ "--so-goi": d.goi.length } as CSSProperties}>
            <caption className="pub-nq-an-nhan">{d.tieuDe}</caption>
            <thead>
              <tr>
                <th scope="col" className="pub-t-small-sb">
                  {props.nhanCotDau}
                </th>
                {d.goi.map((g, i) => (
                  <th key={`${i}-${g.ten}`} scope="col" className="pub-t-title">
                    {g.nhan ? <span className="pub-nq-goi-nhan pub-t-caption">{g.nhan}</span> : null}
                    {g.ten}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.dong.map((r, i) => (
                <tr key={`${i}-${r.nhan}`}>
                  <th scope="row" className="pub-t-body">
                    {r.nhan}
                  </th>
                  {r.giaTri.map((v, j) => (
                    <td key={j} className="pub-t-body-sb" data-goi={d.goi[j]?.ten}>
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {d.ghiChu ? <p className="pub-t-caption pub-nq-ghi-chu">{d.ghiChu}</p> : null}
        {d.luuY ? (
          <p className="pub-nq-luu-y pub-t-small">
            <Info size={18} aria-hidden="true" />
            <span>{d.luuY}</span>
          </p>
        ) : null}
      </div>
    </section>
  );
}
