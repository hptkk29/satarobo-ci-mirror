import { docMuc } from "@/lib/public-site/noi-dung-trang";
import { hieuUng } from "../../../hieu-ung/lop";
import { FormHopTacV3 } from "../../../ui/hop-tac-form-v3";
import "../pub3-nhuong-quyen.css";

export function DangKy({ props, data }: { props: { tieuDeMacDinh: string }; data: Readonly<Record<string, unknown>> }) {
  const d = docMuc("nhuong-quyen", "dang-ky", data["nhuong-quyen"]);
  return (
    <section id="dang-ky" className={`pub-khoi pub-nq-dang-ky ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-nq-hai-cot pub-nq-dang-ky-luoi">
        <div className="pub-nq-cot-tieu">
          {d?.nhan ? <p className="pub-nq-nhan pub-t-eyebrow">{d.nhan}</p> : null}
          <h2 className="pub-t-d2 pub-nq-h2">{d?.tieuDe ?? props.tieuDeMacDinh}</h2>
          {d?.moTa ? <p className="pub-t-body-l pub-nq-dan">{d.moTa}</p> : null}
          {d?.ghiChu ? <p className="pub-t-caption pub-nq-ghi-chu">{d.ghiChu}</p> : null}
        </div>
        <FormHopTacV3 bien="nhuong-quyen" thanhCong={{ tieuDe: d?.thanhCongTieuDe ?? "Đã nhận thông tin", moTa: d?.thanhCongMoTa ?? "Sata Robo sẽ liên hệ lại với anh/chị sớm." }} />
      </div>
    </section>
  );
}
