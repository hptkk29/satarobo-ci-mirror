import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import "../pub3-nhuong-quyen.css";

export function ThongKe({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nhuong-quyen", "thong-ke", data["nhuong-quyen"]);
  if (!d) return null;
  return (
    <section className={`pub-khoi pub-khoi--vien pub-nq-thong-ke ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        <ul className="pub-nq-so-ds">
          {d.muc.map((m, i) => (
            <li key={`${i}-${m.giaTri}`} className="pub-nq-so">
              <span className="pub-nq-so-tri pub-t-d2">{m.giaTri}</span>
              <span className="pub-t-small pub-nq-so-nhan">{m.nhan}</span>
            </li>
          ))}
        </ul>
        {d.ghiChu ? <p className="pub-t-caption pub-nq-ghi-chu">{d.ghiChu}</p> : null}
      </div>
    </section>
  );
}
