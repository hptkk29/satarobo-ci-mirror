/** «Lời hứa» (Figma Trang chủ · Lời hứa): tiêu đề lớn bên trái, hai đoạn + nút hành động bên phải. Tablet / mobile xếp một cột, tiêu đề còn hai dòng. */
import { Nut } from "../../../ui/nut";
import { LienKetMuiTen } from "../../../ui/lien-ket-mui-ten";

export type LoiHuaProps = {
  tieuDe: string[];
  doanDau: string;
  doanHai: string;
  hanhDong: { nhan: string; href: string };
  lienKet: { nhan: string; href: string };
};

export function LoiHua({ props }: { props: LoiHuaProps }) {
  return (
    <section className="pub-sec pub-lh">
      <div className="pub-sec-trong pub-lh-trong">
        <h2 className="pub-lh-tieu-de">
          {props.tieuDe.map((d) => (
            <span key={d} className="pub-lh-dong">
              {d}{" "}
            </span>
          ))}
        </h2>
        <div className="pub-lh-chu">
          <p className="pub-lh-dau pub-t-lead">{props.doanDau}</p>
          <p className="pub-lh-hai pub-t-body-l">{props.doanHai}</p>
          <div className="pub-lh-hanh-dong">
            <Nut href={props.hanhDong.href} kieu="chinh">
              {props.hanhDong.nhan}
            </Nut>
            <LienKetMuiTen href={props.lienKet.href} nhan={props.lienKet.nhan} />
          </div>
        </div>
      </div>
    </section>
  );
}
