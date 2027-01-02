import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import { Nut } from "../../../ui/nut";
import "../pub3-nha-dau-tu.css";

export function TraoDoi({ data }: { props: Record<string, never>; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nha-dau-tu", "trao-doi", data["nha-dau-tu"]);
  if (!d) return null;
  return (
    <section className={`pub-khoi pub-ndt-trao-doi ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-ndt-trao-doi-luoi">
        <div className="pub-ndt-trao-doi-chu">
          <h2 className="pub-t-d2 pub-ndt-h2">{d.tieuDe}</h2>
          {d.moTa ? <p className="pub-t-body-l pub-ndt-dan">{d.moTa}</p> : null}
          {d.ghiChu ? <p className="pub-t-caption pub-ndt-ghi-chu">{d.ghiChu}</p> : null}
        </div>
        {d.nutChinh || d.nutPhu ? (
          <div className="pub-ndt-nut">
            {d.nutChinh ? (
              <Nut href={d.nutChinh.href} muiTen>
                {d.nutChinh.nhan}
              </Nut>
            ) : null}
            {d.nutPhu ? (
              <Nut href={d.nutPhu.href} kieu="phu">
                {d.nutPhu.nhan}
              </Nut>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
