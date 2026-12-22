/**
 * «Đăng ký học thử miễn phí» (Figma): cột trái (tiêu đề, lời hẹn gọi lại, hai cơ sở, giờ mở cửa) + thẻ form bên phải.
 * Cơ sở, giờ, SĐT là dữ liệu của binding (`lib/locations`). FORM là `FormHocThu` — giao diện V3 (SR/Input · SR/Select · SR/Checkbox · nút «Gửi đăng ký») của ĐÚNG luồng
 * lead V2: `contactSchema`, `dungPayloadLienHe` (nguồn khách, [ATT-W1]), `POST /api/leads`, ô đồng ý Chính sách bảo mật (BCT), honeypot — không đổi trường nào.
 * Nhãn nguồn lead giữ `home` như `LienHeForm variant="home"` trước đây.
 */
import { FormHocThu } from "../../../ui/form-hoc-thu";
import type { DuLieuLienHeDto } from "@/lib/public-site/bindings/trang-chu";

export type DangKyProps = { tieuDe: string; moTa: string; ghiChuGui: string };

export function DangKy({ props, data }: { props: DangKyProps; data: Readonly<Record<string, unknown>> }) {
  const lienHe = data["trang-chu.co-so"] as DuLieuLienHeDto | undefined;
  return (
    <section className="pub-sec pub-dk" id="dang-ky-hoc-thu">
      <div className="pub-sec-trong pub-dk-trong">
        <div className="pub-dk-thong-tin">
          <h2 className="pub-t-d2">{props.tieuDe}</h2>
          <p className="pub-t-body-l pub-dk-mo-ta">{props.moTa}</p>
          {lienHe ? (
            <>
              <ul className="pub-dk-co-so">
                {lienHe.coSo.map((c) => (
                  <li key={c.ten} className="pub-dk-co-so-muc">
                    <p className="pub-t-title">{c.ten}</p>
                    <p className="pub-t-small pub-dk-dia-chi">{c.diaChi}</p>
                  </li>
                ))}
              </ul>
              <p className="pub-t-small pub-dk-gio">
                Mở cửa {lienHe.gio}. Gọi {lienHe.sdtHien} hoặc nhắn Zalo.
              </p>
            </>
          ) : null}
        </div>
        <div className="pub-dk-the" id="lien-he">
          <FormHocThu bien="home" formId="f" hai coThem nhanGui="Gửi đăng ký" />
          <p className="pub-dk-ghi-chu pub-t-caption">{props.ghiChuGui}</p>
        </div>
      </div>
    </section>
  );
}
