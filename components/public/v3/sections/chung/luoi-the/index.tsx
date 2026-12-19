/** Lưới thẻ có đầu mục (Figma «Khoá học tiếp theo»; cùng bố cục với «Liên quan»). Mobile: dải cuộn ngang. */
import { hieuUng } from "../../../hieu-ung/lop";
import { The, type NoiDungThe } from "../../../ui/the";
import { TieuDeMuc } from "../../../ui/tieu-de-muc";

export type LuoiTheProps = {
  tieuDe: string;
  lienKet?: { nhan: string; href: string };
  the: NoiDungThe[];
};

export function LuoiThe({ props }: { props: LuoiTheProps }) {
  return (
    <section className={`pub-khoi pub-khoi--vien pub-luoi ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        <TieuDeMuc tieuDe={props.tieuDe} lienKet={props.lienKet} />
        <ul className="pub-luoi-ds">
          {props.the.map((t, i) => (
            <li key={`${t.href}-${i}`} className="pub-luoi-muc">
              <The {...t} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
