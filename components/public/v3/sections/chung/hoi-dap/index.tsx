/**
 * Hỏi đáp (Figma «Hỏi đáp» + «SR/Accordion Item»). Dùng `<details>`: bấm cả hàng để mở, trình đọc màn hình biết trạng thái,
 * không cần JS nên khối vẫn là Server Component. Câu đầu mở sẵn như khung Figma. Câu trả lời là chữ thuần, giữ xuống dòng.
 */
import { Minus, Plus } from "lucide-react";
import { hieuUng } from "../../../hieu-ung/lop";
import { TieuDeMuc } from "../../../ui/tieu-de-muc";

export type HoiDapProps = {
  tieuDe: string;
  moTa?: string;
  cauHoi: { hoi: string; dap: string }[];
};

export function HoiDap({ props }: { props: HoiDapProps }) {
  return (
    <section className={`pub-khoi pub-hoi-dap ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        <TieuDeMuc tieuDe={props.tieuDe} moTa={props.moTa} />
        <div className="pub-hoi-dap-ds">
          {props.cauHoi.map((c, i) => (
            <details key={`${c.hoi}-${i}`} className="pub-hoi-dap-muc" open={i === 0}>
              <summary className="pub-hoi-dap-hoi pub-t-title">
                <span>{c.hoi}</span>
                <Plus className="pub-hoi-dap-mo" size={22} aria-hidden="true" />
                <Minus className="pub-hoi-dap-dong" size={22} aria-hidden="true" />
              </summary>
              <p className="pub-hoi-dap-dap pub-t-body">{c.dap}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
