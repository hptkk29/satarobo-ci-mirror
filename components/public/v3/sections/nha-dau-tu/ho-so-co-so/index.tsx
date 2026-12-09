import { ArrowRight } from "lucide-react";
import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import "../pub3-nha-dau-tu.css";

export function HoSoCoSo({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nha-dau-tu", "ho-so-co-so", data["nha-dau-tu"]);
  if (!d) return null;
  return (
    <section className={`pub-khoi pub-ndt-ho-so ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        <h2 className="pub-t-d2 pub-ndt-h2">{d.tieuDe}</h2>
        <dl className="pub-ndt-ds">
          {d.dong.map((r, i) => (
            <div key={`${i}-${r.nhan}`} className="pub-ndt-ds-dong">
              <dt className="pub-t-small">{r.nhan}</dt>
              <dd className="pub-t-body">{r.giaTri}</dd>
            </div>
          ))}
        </dl>
        {d.lienKet ? (
          <DuongDan href={d.lienKet.href} className="pub-ndt-lk pub-t-body-sb">
            <span>{d.lienKet.nhan}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </DuongDan>
        ) : null}
      </div>
    </section>
  );
}
