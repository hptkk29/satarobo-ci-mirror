import { MessageSquare } from "lucide-react";
import { lienHeDto } from "@/lib/public-site/bindings/lien-he-dto";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { BieuTuongMang } from "../../lien-he/mang-xa-hoi/bieu-tuong";
import "../pub3-tin-tuc.css";

/** «facebook.com/satarobo» / «@satarobo» từ URL thật (không gõ cứng); URL lạ ⇒ giữ nguyên. */
export function hienLienKet(href: string, kieu: "facebook" | "youtube"): string {
  try {
    const u = new URL(href);
    const duong = u.pathname.replace(/\/+$/, "");
    return kieu === "youtube" ? duong.replace(/^\//, "") : `${u.hostname.replace(/^www\./, "")}${duong}`;
  } catch {
    return href;
  }
}

export function TheoDoi({
  props,
  data,
}: {
  props: { tieuDe: string; moTa: string; nhanTheoDoi: string; ghiChu: { facebook: string; youtube: string; zalo: string } };
  data: Readonly<Record<string, unknown>>;
}) {
  const d = lienHeDto.parse(data["lien-he"]);
  const fb = d.mangXaHoi.find((m) => m.ma === "facebook");
  const yt = d.mangXaHoi.find((m) => m.ma === "youtube");
  const kenh = [
    fb ? { ma: "facebook", ten: "Facebook", giaTri: hienLienKet(fb.href, "facebook"), ghiChu: props.ghiChu.facebook, href: fb.href, bieuTuong: <BieuTuongMang ma="facebook" /> } : null,
    yt ? { ma: "youtube", ten: "YouTube", giaTri: hienLienKet(yt.href, "youtube"), ghiChu: props.ghiChu.youtube, href: yt.href, bieuTuong: <BieuTuongMang ma="youtube" /> } : null,
    { ma: "zalo", ten: "Zalo", giaTri: d.dienThoai, ghiChu: props.ghiChu.zalo, href: d.zaloHref, bieuTuong: <MessageSquare size={20} aria-hidden="true" /> },
  ].filter((k): k is NonNullable<typeof k> => k !== null);
  return (
    <section className={`pub-khoi pub-khoi--vien pub-tt-theo-doi ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-tt-theo-doi-luoi">
        <div className="pub-tt-theo-doi-chu">
          <h2 className="pub-t-d2">{props.tieuDe}</h2>
          <p className="pub-t-body pub-tt-theo-doi-mo-ta">{props.moTa}</p>
        </div>
        <ul className="pub-tt-kenh-ds">
          {kenh.map((k) => (
            <li key={k.ma} className="pub-tt-kenh">
              <span className="pub-tt-kenh-icon" aria-hidden="true">
                {k.bieuTuong}
              </span>
              <span className="pub-tt-kenh-chu">
                <span className="pub-t-title">{k.ten}</span>
                <span className="pub-t-small pub-tt-kenh-so">{k.giaTri}</span>
                <span className="pub-t-small pub-tt-kenh-ghi-chu">{k.ghiChu}</span>
              </span>
              <DuongDan href={k.href} target="_blank" rel="noopener noreferrer" className="pub-tt-kenh-lk pub-t-small-sb" aria-label={`${props.nhanTheoDoi} ${k.ten} Sata Robo (mở tab mới)`}>
                {props.nhanTheoDoi}
              </DuongDan>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
