import { hieuUng } from "../../../hieu-ung/lop";
import "../pub3-tuyen-dung.css";

export function DiemNoiBat({ props }: { props: { bienThe: "hang" | "buoc"; tieuDe: string; muc: { tieuDe: string; moTa: string }[] } }) {
  if (props.bienThe === "buoc") {
    return (
      <section className={`pub-khoi pub-td-cach ${hieuUng("hien-dan")}`.trim()}>
        <div className="pub-khoi-trong">
          <h2 className="pub-t-d2">{props.tieuDe}</h2>
          <ol className="pub-td-cach-ds">
            {props.muc.map((b, i) => (
              <li key={b.tieuDe} className="pub-td-cach-buoc">
                <span className="pub-td-so pub-t-label" aria-hidden="true">
                  {i + 1}
                </span>
                <h3 className="pub-t-title">{b.tieuDe}</h3>
                <p className="pub-t-small">{b.moTa}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }
  return (
    <section className={`pub-khoi pub-td-ly-do ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-td-ly-do-luoi">
        <h2 className="pub-t-d2 pub-td-ly-do-tieu">{props.tieuDe}</h2>
        <ul className="pub-td-ly-do-ds">
          {props.muc.map((m) => (
            <li key={m.tieuDe} className="pub-td-ly-do-dong">
              <h3 className="pub-t-h3">{m.tieuDe}</h3>
              <p className="pub-t-body">{m.moTa}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
