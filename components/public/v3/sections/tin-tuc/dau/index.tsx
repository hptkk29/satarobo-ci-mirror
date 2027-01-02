import { ChevronRight } from "lucide-react";
import { danhSachTinTucDto } from "@/lib/public-site/bindings/tin-tuc-dto";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import "../pub3-tin-tuc.css";

/**
 * Tab chuyên mục không JS: radio nằm TRONG khối này, bộ lọc ở khối lưới bài do CSS `.pub3:has(#pub-tt-cm-N:checked)` làm (cùng tổ tiên `.pub3`; tối đa 6 tab).
 * Không có `:has` ⇒ ẩn cả hàng tab (`@supports not selector(:has(*))`) và danh sách vẫn hiện đủ — không tab nào chết.
 */
export function Dau({ props, data }: { props: { tieuDe: string; moTa: string; nhanTatCa: string; nhanNhom: string }; data: Readonly<Record<string, unknown>> }) {
  const d = danhSachTinTucDto.parse(data["tin-tuc.danh-sach"]);
  return (
    <section className={`pub-khoi pub-tt-dau ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-tt-dau-trong">
        <nav aria-label="Đường dẫn">
          <ol className="pub-vun">
            <li className="pub-vun-muc pub-t-small">
              <DuongDan href="/">Trang chủ</DuongDan>
              <ChevronRight size={14} aria-hidden="true" />
            </li>
            <li className="pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb">
              <span aria-current="page">Tin tức</span>
            </li>
          </ol>
        </nav>
        <div className="pub-tt-dau-hang">
          <h1 className="pub-tt-h1 pub-t-d1">{props.tieuDe}</h1>
          <p className="pub-tt-dan pub-t-body-l">{props.moTa}</p>
        </div>
        {d.chuyenMuc.length > 0 ? (
          <fieldset className="pub-tt-chuyen-muc">
            <legend className="pub-tt-an-nhan">{props.nhanNhom}</legend>
            <span className="pub-tt-chip-bao">
              <input type="radio" name="pub-tt-cm" id="pub-tt-cm-tat" className="pub-tt-radio" defaultChecked />
              <label htmlFor="pub-tt-cm-tat" className="pub-tt-chip pub-t-body-sb">
                {props.nhanTatCa}
              </label>
            </span>
            {d.chuyenMuc.map((c, i) => (
              <span key={c.nhan} className="pub-tt-chip-bao">
                <input type="radio" name="pub-tt-cm" id={`pub-tt-cm-${i}`} className="pub-tt-radio" />
                <label htmlFor={`pub-tt-cm-${i}`} className="pub-tt-chip pub-t-body-sb">
                  {c.nhan}
                </label>
              </span>
            ))}
          </fieldset>
        ) : null}
      </div>
    </section>
  );
}
