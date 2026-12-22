import { ArrowRight, Clock, Mail, MapPin } from "lucide-react";
import { danhSachViecLamDto } from "@/lib/public-site/bindings/tuyen-dung-dto";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import "../pub3-tuyen-dung.css";

/**
 * Bộ lọc không JS: hai nhóm radio đứng TRƯỚC danh sách; CSS `:has(#id:checked)` ẩn dòng có `data-ht`/`data-dd` khác chỉ số đã chọn (tối đa `SO_TAB_TOI_DA` tab mỗi chiều).
 * Trình duyệt cũ không có `:has` ⇒ danh sách hiện đủ (không mất vị trí nào).
 */
export function DanhSach({ props, data }: { props: { tieuDe: string; cvChuDong: string }; data: Readonly<Record<string, unknown>> }) {
  const d = danhSachViecLamDto.parse(data["tuyen-dung.danh-sach"]);
  const nhom = (ten: string, nhan: string, tabs: { nhan: string }[], tatCa: string) =>
    tabs.length === 0 ? null : (
      <fieldset className="pub-td-loc-nhom">
        <legend className="pub-td-an-nhan">{nhan}</legend>
        <input type="radio" name={ten} id={`${ten}-tat`} className="pub-td-radio" defaultChecked />
        <label htmlFor={`${ten}-tat`} className="pub-td-chip pub-t-small-sb">
          {tatCa}
        </label>
        {tabs.map((t, i) => (
          <span key={t.nhan} className="pub-td-chip-bao">
            <input type="radio" name={ten} id={`${ten}-${i}`} className="pub-td-radio" />
            <label htmlFor={`${ten}-${i}`} className="pub-td-chip pub-t-small-sb">
              {t.nhan}
            </label>
          </span>
        ))}
      </fieldset>
    );
  return (
    <section id="vi-tri" className={`pub-khoi pub-khoi--vien pub-td-ds ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong">
        <h2 className="pub-t-d2">{props.tieuDe}</h2>
        <p className="pub-t-small pub-td-dem">Đang mở: {d.viTri.length} vị trí.</p>
        <div className="pub-td-bang">
          {d.tabHinhThuc.length > 0 || d.tabDiaDiem.length > 0 ? (
            <div className="pub-td-loc">
              {nhom("pub-td-ht", "Lọc theo hình thức", d.tabHinhThuc, "Tất cả")}
              {nhom("pub-td-dd", "Lọc theo cơ sở", d.tabDiaDiem, "Mọi cơ sở")}
            </div>
          ) : null}
          {d.viTri.length === 0 ? (
            <p className="pub-td-rong pub-t-body">Hiện chưa có vị trí đang mở. Gửi CV chủ động để được liên hệ khi có vị trí phù hợp.</p>
          ) : (
            <ul className="pub-td-viec-ds">
              {d.viTri.map((v) => (
                <li key={v.slug} className="pub-td-viec" data-ht={v.chiSoHinhThuc} data-dd={v.chiSoDiaDiem}>
                  <DuongDan href={`/tuyen-dung/${v.slug}`} className="pub-td-viec-lk">
                    <span className="pub-td-viec-chu">
                      <span className="pub-td-viec-dau">
                        <span className="pub-t-h3 pub-td-viec-ten">{v.tieuDe}</span>
                        {v.boPhan ? <span className="pub-td-the pub-t-caption">{v.boPhan}</span> : null}
                      </span>
                      <span className="pub-td-viec-meta pub-t-small">
                        {v.hinhThuc ? (
                          <span className="pub-td-meta-muc">
                            <Clock size={14} aria-hidden="true" />
                            {v.hinhThuc}
                          </span>
                        ) : null}
                        {v.diaDiem ? (
                          <span className="pub-td-meta-muc">
                            <MapPin size={14} aria-hidden="true" />
                            {v.diaDiem}
                          </span>
                        ) : null}
                        {v.luong ? <span className="pub-td-meta-muc pub-td-luong">{v.luong}</span> : null}
                      </span>
                      <span className="pub-t-small pub-td-tom-tat">{v.tomTat}</span>
                    </span>
                    <span className="pub-td-viec-phai">
                      {v.hanNop ? <span className="pub-t-small pub-td-han">Hạn nộp {v.hanNop}</span> : null}
                      <span className="pub-td-mui-ten" aria-hidden="true">
                        <ArrowRight size={18} />
                      </span>
                    </span>
                  </DuongDan>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="pub-td-cv">
          <Mail size={20} aria-hidden="true" />
          <div className="pub-td-cv-chu">
            <p className="pub-t-body-sb">{props.cvChuDong}</p>
            <p className="pub-t-small">Tiêu đề email: {d.tieuDeThuChuDong}</p>
          </div>
          <a className="pub-td-cv-lk pub-t-small-sb" href={d.linkGuiCv}>
            {d.email}
          </a>
        </div>
      </div>
    </section>
  );
}
