/** Đầu mục: tiêu đề `d2` + (tuỳ chọn) câu dẫn và liên kết mũi tên canh theo đường chân chữ. Viết hoa là việc của NỘI DUNG. */
import { LienKetMuiTen } from "./lien-ket-mui-ten";

export function TieuDeMuc({ tieuDe, moTa, lienKet, id }: { tieuDe: string; moTa?: string; lienKet?: { href: string; nhan: string }; id?: string }) {
  return (
    <div className="pub-dau-muc">
      <div className="pub-dau-muc-chu">
        <h2 className="pub-t-d2" id={id}>
          {tieuDe}
        </h2>
        {moTa ? <p className="pub-dau-muc-mo-ta pub-t-body">{moTa}</p> : null}
      </div>
      {lienKet ? <LienKetMuiTen {...lienKet} /> : null}
    </div>
  );
}
