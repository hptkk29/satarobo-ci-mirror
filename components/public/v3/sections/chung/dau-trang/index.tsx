/** Đầu trang con: đường dẫn phân cấp + nhãn nhỏ + h1 + đoạn mở (Figma «Đầu trang» / «Mở đầu»). */
import { ChevronRight } from "lucide-react";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";

export type DauTrangProps = {
  duongDan: { nhan: string; href?: string }[];
  nhanNho?: string;
  /** Xuống dòng bằng `\n`. Viết hoa là việc của nội dung. */
  tieuDe: string;
  moTa?: string;
};

export function DauTrang({ props }: { props: DauTrangProps }) {
  return (
    <section className={`pub-khoi pub-dau-trang ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        <nav aria-label="Đường dẫn">
          <ol className="pub-vun">
            {props.duongDan.map((muc, i) => {
              const cuoi = i === props.duongDan.length - 1;
              return (
                <li key={`${muc.nhan}-${i}`} className={cuoi ? "pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb" : "pub-vun-muc pub-t-small"}>
                  {muc.href && !cuoi ? (
                    <DuongDan href={muc.href}>{muc.nhan}</DuongDan>
                  ) : (
                    <span aria-current={cuoi ? "page" : undefined}>{muc.nhan}</span>
                  )}
                  {cuoi ? null : <ChevronRight size={14} aria-hidden="true" />}
                </li>
              );
            })}
          </ol>
        </nav>
        {props.nhanNho ? <p className="pub-dau-trang-nhan pub-t-body-sb">{props.nhanNho}</p> : null}
        <h1 className="pub-dau-trang-tieu-de pub-t-d1">{props.tieuDe}</h1>
        {props.moTa ? <p className="pub-dau-trang-mo-ta pub-t-lead">{props.moTa}</p> : null}
      </div>
    </section>
  );
}
