import { ArrowRight, ChevronRight, Mail, Phone } from "lucide-react";
import { chiTietViecLamDto } from "@/lib/public-site/bindings/tuyen-dung-dto";
import type { AnhRef } from "@/lib/public-site/kieu";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { KhungAnh } from "../../../ui/khung-anh";
import { Nut } from "../../../ui/nut";
import "../pub3-tuyen-dung.css";

export function ChiTiet({ props, data }: { props: { anh: AnhRef; anhAlt: string }; data: Readonly<Record<string, unknown>> }) {
  const d = chiTietViecLamDto.parse(data["tuyen-dung.chi-tiet"]);
  return (
    <>
      <section className={`pub-khoi pub-td-ct-dau ${hieuUng("hien-dan")}`.trim()}>
        <div className="pub-khoi-trong">
          <nav aria-label="Đường dẫn">
            <ol className="pub-vun">
              <li className="pub-vun-muc pub-t-small">
                <DuongDan href="/">Trang chủ</DuongDan>
                <ChevronRight size={14} aria-hidden="true" />
              </li>
              <li className="pub-vun-muc pub-t-small">
                <DuongDan href="/tuyen-dung">Tuyển dụng</DuongDan>
                <ChevronRight size={14} aria-hidden="true" />
              </li>
              <li className="pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb">
                <span aria-current="page">{d.tieuDe}</span>
              </li>
            </ol>
          </nav>
          <p className="pub-td-the-ds">
            {d.boPhan ? <span className="pub-td-the pub-t-caption">{d.boPhan}</span> : null}
            {d.soLuong > 1 ? <span className="pub-td-the pub-t-caption">Số lượng: {d.soLuong}</span> : null}
          </p>
          <h1 className="pub-td-h1 pub-t-d1">{d.tieuDe}</h1>
          {d.tomTat ? <p className="pub-t-lead pub-td-mo-ta">{d.tomTat}</p> : null}
          {d.thongTin.length > 0 ? (
            <dl className="pub-td-thong-tin">
              {d.thongTin.map((t) => (
                <div key={t.nhan} className="pub-td-thong-tin-o">
                  <dt className="pub-t-caption">{t.nhan}</dt>
                  <dd className="pub-t-body-sb">{t.giaTri}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <div className="pub-td-nut">
            <Nut href="#ung-tuyen">Ứng tuyển ngay</Nut>
            <DuongDan href="/tuyen-dung" className="pub-td-tat-ca pub-t-small-sb">
              Tất cả vị trí
              <ArrowRight size={16} aria-hidden="true" />
            </DuongDan>
          </div>
          <div className="pub-td-ct-anh">
            <KhungAnh anh={props.anh} alt={props.anhAlt} tiLe="lon" sizes="(max-width: 1023px) 100vw, 1280px" />
          </div>
        </div>
      </section>

      <section className="pub-khoi pub-td-ct-than">
        <div className="pub-khoi-trong pub-td-ct-luoi">
          <div className="pub-td-ct-chinh">
            {d.khoi.map((k, i) => (
              <div key={k.tieuDe} className="pub-td-ct-muc">
                <h2 className="pub-t-h2 pub-td-ct-h2">{k.tieuDe}</h2>
                {i === 0
                  ? d.doanMoTa.map((p, j) => (
                      <p key={`${j}-${p.slice(0, 20)}`} className="pub-t-body-l pub-td-doan">
                        {p}
                      </p>
                    ))
                  : null}
                <ul className="pub-td-gach">
                  {k.muc.map((m, j) => (
                    <li key={`${j}-${m.slice(0, 20)}`} className="pub-t-body-l">
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {d.khoi.length === 0 ? (
              <div className="pub-td-ct-muc">
                <h2 className="pub-t-h2 pub-td-ct-h2">Mô tả công việc</h2>
                {d.doanMoTa.map((p, j) => (
                  <p key={`${j}-${p.slice(0, 20)}`} className="pub-t-body-l pub-td-doan">
                    {p}
                  </p>
                ))}
              </div>
            ) : null}
            <div className="pub-td-ct-muc">
              <h2 className="pub-t-h2 pub-td-ct-h2">Quy trình ứng tuyển</h2>
              <ol className="pub-td-cach-ds pub-td-cach-ds--ct">
                {d.quyTrinh.map((b) => (
                  <li key={b.so} className="pub-td-cach-buoc">
                    <span className="pub-td-so pub-t-label" aria-hidden="true">
                      {b.so}
                    </span>
                    <h3 className="pub-t-title">{b.tieuDe}</h3>
                    <p className="pub-t-small">{b.moTa}</p>
                  </li>
                ))}
              </ol>
            </div>
            {d.khac.length > 0 ? (
              <div className="pub-td-ct-muc">
                <h2 className="pub-t-h2 pub-td-ct-h2">Vị trí khác đang tuyển</h2>
                <ul className="pub-td-viec-ds">
                  {d.khac.map((v) => (
                    <li key={v.slug} className="pub-td-viec">
                      <DuongDan href={`/tuyen-dung/${v.slug}`} className="pub-td-viec-lk">
                        <span className="pub-td-viec-chu">
                          <span className="pub-td-viec-dau">
                            <span className="pub-t-title pub-td-viec-ten">{v.tieuDe}</span>
                            {v.boPhan ? <span className="pub-td-the pub-t-caption">{v.boPhan}</span> : null}
                          </span>
                          {v.diaDiem ? <span className="pub-t-small pub-td-tom-tat">{v.diaDiem}</span> : null}
                        </span>
                        <span className="pub-td-mui-ten" aria-hidden="true">
                          <ArrowRight size={18} />
                        </span>
                      </DuongDan>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <aside id="ung-tuyen" className="pub-td-ung-tuyen" aria-label="Ứng tuyển">
            <h2 className="pub-t-h3">Ứng tuyển</h2>
            <p className="pub-t-small pub-td-ung-tuyen-vt">{d.tieuDe}</p>
            <p className="pub-t-small">Gửi CV qua email hoặc liên hệ trực tiếp bộ phận Nhân sự Sata Robo.</p>
            <Nut href={d.linkEmail}>Gửi CV qua email</Nut>
            <Nut href={`tel:${d.dienThoaiTho}`} kieu="phu">
              Gọi HR Sata Robo
            </Nut>
            <div className="pub-td-ung-tuyen-lh pub-t-small">
              <a href={`mailto:${d.email}`}>
                <Mail size={16} aria-hidden="true" /> {d.email}
              </a>
              <a href={`tel:${d.dienThoaiTho}`}>
                <Phone size={16} aria-hidden="true" /> {d.dienThoai}
              </a>
            </div>
            <p className="pub-t-caption pub-td-ung-tuyen-ghi-chu">Hồ sơ chuyển thẳng đến bộ phận Nhân sự Sata Robo.</p>
          </aside>
        </div>
      </section>
    </>
  );
}
