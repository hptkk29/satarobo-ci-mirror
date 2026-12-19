import { Clock, MapPin } from "lucide-react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { lienHeDto } from "@/lib/public-site/bindings/lien-he-dto";
import type { AnhRef } from "@/lib/public-site/kieu";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { vtCoSo } from "@/lib/pub-anh/vi-tri-khoa";
import "../pub3-lien-he.css";

/**
 * Chọn cơ sở không JS: radio đứng TRƯỚC nhãn; CSS `:has(#id:checked)` ẩn chi tiết của cơ sở khác (tối đa 6). Không có `:has` ⇒ hiện đủ mọi cơ sở.
 * Bản đồ (Owner 04/12): nhúng Google Maps THẬT thay ô giữ chỗ của Figma. iframe `loading="lazy"` + nằm trong chi tiết cơ sở bị ẩn ⇒ chỉ cơ sở đang chọn
 * mới tải bản đồ, và chỉ khi cuộn tới; `referrerPolicy="no-referrer"`; không khoá API. Không đo được iframe khác miền có tải được không ⇒ DỰ PHÒNG luôn hiện
 * ngay dưới bản đồ: địa chỉ + «Chỉ đường» + «Mở Google Maps» (không JS, không phụ thuộc Google). Admin tắt/đổi ghim: mục «Liên hệ — Bản đồ».
 * Ảnh cơ sở: Figma dùng ảnh lớp học có trẻ em ⇒ THAY bằng ảnh robot/thiết bị đã ghi cho nhóm «Liên hệ» (Owner 01/12; mã nằm trong props, lưới `[PUB3-LH-04a]`).
 */
export function CoSo({ props, data }: { props: { tieuDe: string; anh: AnhRef; anhAlt: string }; data: Readonly<Record<string, unknown>> }) {
  const d = lienHeDto.parse(data["lien-he"]);
  return (
    <section id="co-so" className={`pub-khoi pub-khoi--vien pub-lh-coso ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-lh-coso-bang">
        <h2 className="pub-t-d2 pub-lh-coso-h2">{props.tieuDe}</h2>
        <fieldset className="pub-lh-cs-chon">
          <legend className="pub-lh-an-nhan">Chọn cơ sở</legend>
          {d.coSo.map((c, i) => (
            <span key={c.ma} className="pub-lh-cs-bao">
              <input type="radio" name="pub-lh-cs" id={`pub-lh-cs-${i}`} className="pub-lh-radio" defaultChecked={i === 0} />
              <label htmlFor={`pub-lh-cs-${i}`} className="pub-lh-cs-the">
                <span className="pub-lh-cs-dau" aria-hidden="true" />
                <span className="pub-lh-cs-chu">
                  <span className="pub-t-caption pub-lh-cs-nhan">{c.nhan}</span>
                  <span className="pub-t-title">{c.ten}</span>
                  <span className="pub-t-small pub-lh-cs-dc">
                    {c.diaChi} ({c.quan})
                  </span>
                </span>
              </label>
            </span>
          ))}
        </fieldset>
        <div className="pub-lh-ct-ds">
          {d.coSo.map((c, i) => (
            <article key={c.ma} className="pub-lh-ct" data-cs={i} aria-label={c.ten}>
              <div className="pub-lh-ct-chu">
                <h3 className="pub-t-h2 pub-lh-ct-ten">{c.ten}</h3>
                <p className="pub-lh-dong pub-t-body">
                  <MapPin size={18} aria-hidden="true" />
                  <span>
                    {c.diaChi} ({c.quan})
                  </span>
                </p>
                {c.moTa ? <p className="pub-t-body pub-lh-mo-ta">{c.moTa}</p> : null}
                <p className="pub-lh-dong pub-t-body-sb">
                  <Clock size={18} aria-hidden="true" />
                  <span>Giờ mở cửa</span>
                </p>
                <dl className="pub-lh-gio">
                  {c.gio.map((g) => (
                    <div key={`${g.ngay}-${g.gio}`} className="pub-lh-gio-dong">
                      <dt className="pub-t-body">{g.ngay}</dt>
                      <dd className={`pub-t-body-sb ${g.gio === "Nghỉ" ? "pub-lh-gio-nghi" : ""}`.trim()}>{g.gio}</dd>
                    </div>
                  ))}
                </dl>
                <div className="pub-lh-ct-nut">
                  <DuongDan href={c.banDo.chiDuong} target="_blank" rel="noopener noreferrer" className="pub-nut pub-nut--phu pub-lh-nut-toi">
                    <span>Chỉ đường Google Maps</span>
                  </DuongDan>
                  <DuongDan href={`tel:${d.dienThoaiTho}`} className="pub-nut pub-nut--phu">
                    <span>Gọi {d.dienThoai}</span>
                  </DuongDan>
                </div>
              </div>
              <div className="pub-lh-ct-phai">
              {props.anh.loai === "thiet-ke" ? (
                <div className="pub-lh-co-so-anh">
                  <PubAnh id={props.anh.id} vt={vtCoSo(props.anh.vt, c.ma)} alt={props.anhAlt} sizes="(max-width: 1023px) 100vw, 820px" className="pub-lh-co-so-hinh" />
                </div>
              ) : null}
              <div className={`pub-lh-ban-do ${c.banDo.nhung ? "pub-lh-ban-do--nhung" : ""}`.trim()}>
                {c.banDo.nhung ? (
                  <iframe
                    className="pub-lh-ban-do-khung"
                    src={c.banDo.nhung}
                    title={`Bản đồ Google Maps: ${c.ten}, ${c.diaChi} (${c.quan})`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    allowFullScreen
                  />
                ) : null}
                <div className="pub-lh-ban-do-du-phong">
                  <span className="pub-lh-ban-do-ghim" aria-hidden="true">
                    <MapPin size={24} />
                  </span>
                  <p className="pub-t-body-sb pub-lh-ban-do-dc">
                    {c.diaChi} ({c.quan})
                  </p>
                  <span className="pub-lh-ban-do-nut">
                    <DuongDan href={c.banDo.chiDuong} target="_blank" rel="noopener noreferrer" className="pub-nut pub-nut--chinh">
                      <span>Chỉ đường</span>
                    </DuongDan>
                    <DuongDan href={c.hrefBanDo} target="_blank" rel="noopener noreferrer" className="pub-nut pub-nut--phu">
                      <span>Mở Google Maps</span>
                    </DuongDan>
                  </span>
                </div>
              </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
