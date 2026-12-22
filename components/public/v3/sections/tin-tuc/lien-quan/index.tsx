import { chiTietTinTucDto } from "@/lib/public-site/bindings/tin-tuc-dto";
import { hieuUng } from "../../../hieu-ung/lop";
import { TheBai } from "../the-bai";
import "../pub3-tin-tuc.css";

export function LienQuan({ props, data }: { props: { tieuDe: string }; data: Readonly<Record<string, unknown>> }) {
  const d = chiTietTinTucDto.parse(data["tin-tuc.chi-tiet"]);
  if (d.lienQuan.length === 0) return null;
  return (
    <section className={`pub-khoi pub-khoi--vien pub-tt-lq ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        <h2 className="pub-t-d2 pub-tt-lq-h2">{props.tieuDe}</h2>
        <div className="pub-tt-lq-ds">
          {d.lienQuan.map((b) => (
            <TheBai key={b.slug} b={b} sizes="(max-width: 1023px) 100vw, 410px" />
          ))}
        </div>
      </div>
    </section>
  );
}
