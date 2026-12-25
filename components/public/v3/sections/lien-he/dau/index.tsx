import { ChevronRight, Mail, MessageSquare, Phone } from "lucide-react";
import { lienHeDto } from "@/lib/public-site/bindings/lien-he-dto";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { FormLienHeV3 } from "../../../ui/lien-he-form-v3";
import "../pub3-lien-he.css";

type Props = {
  tieuDe: string;
  dan: string;
  ghiChuZalo: string;
  ghiChuEmail: string;
  form: { tieuDe: string; thanhCongTieuDe: string; nhanGuiThem: string };
};

export function Dau({ props, data }: { props: Props; data: Readonly<Record<string, unknown>> }) {
  const d = lienHeDto.parse(data["lien-he"]);
  const kenh = [
    { ma: "zalo", Icon: MessageSquare, nhan: "Chat Zalo", giaTri: d.dienThoai, ghiChu: props.ghiChuZalo, hanhDong: "Mở Zalo", href: d.zaloHref, ngoai: true },
    { ma: "dien-thoai", Icon: Phone, nhan: "Gọi điện", giaTri: d.dienThoai, ghiChu: d.gioLamViec, hanhDong: "Gọi ngay", href: `tel:${d.dienThoaiTho}`, ngoai: false },
    { ma: "email", Icon: Mail, nhan: "Email", giaTri: d.email, ghiChu: props.ghiChuEmail, hanhDong: "Gửi email", href: `mailto:${d.email}`, ngoai: false },
  ];
  return (
    <section className={`pub-khoi pub-lh-dau ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-lh-dau-luoi">
        <div className="pub-lh-dau-chu">
          <nav aria-label="Đường dẫn">
            <ol className="pub-vun">
              <li className="pub-vun-muc pub-t-small">
                <DuongDan href="/">Trang chủ</DuongDan>
                <ChevronRight size={14} aria-hidden="true" />
              </li>
              <li className="pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb">
                <span aria-current="page">Liên hệ</span>
              </li>
            </ol>
          </nav>
          <h1 className="pub-lh-h1 pub-t-d1">{props.tieuDe}</h1>
          <p className="pub-t-lead pub-lh-dan">
            {d.phanHoi}. {props.dan}
          </p>
          <ul className="pub-lh-kenh-ds">
            {kenh.map((k) => (
              <li key={k.ma} className="pub-lh-kenh">
                <span className="pub-lh-kenh-icon" aria-hidden="true">
                  <k.Icon size={22} />
                </span>
                <span className="pub-lh-kenh-chu">
                  <span className="pub-t-small pub-lh-kenh-nhan">{k.nhan}</span>
                  <span className="pub-t-h3 pub-lh-kenh-so">{k.giaTri}</span>
                  <span className="pub-t-small pub-lh-kenh-ghi-chu">{k.ghiChu}</span>
                </span>
                <DuongDan href={k.href} className="pub-lh-kenh-lk pub-t-small-sb" {...(k.ngoai ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {k.hanhDong}
                </DuongDan>
              </li>
            ))}
          </ul>
        </div>
        <FormLienHeV3
          tieuDe={props.form.tieuDe}
          moTa={`Để lại thông tin, chúng tôi gọi lại trong vòng 30 phút (${d.gioLamViec}).`}
          thanhCong={{ tieuDe: props.form.thanhCongTieuDe, moTa: `Sata Robo sẽ gọi lại trong 30 phút (trong giờ làm việc: ${d.gioLamViec}).`, nhanGuiThem: props.form.nhanGuiThem }}
        />
      </div>
    </section>
  );
}
