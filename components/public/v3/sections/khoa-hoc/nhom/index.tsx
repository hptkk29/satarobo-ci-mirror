import { ArrowRight, Check } from "lucide-react";
import type { AnhRef } from "@/lib/public-site/kieu";
import { trangKhoaDto } from "@/lib/public-site/bindings/khoa-hoc-dto";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { KhungAnh } from "../../../ui/khung-anh";
import { Nut } from "../../../ui/nut";
import { TieuDeMuc } from "../../../ui/tieu-de-muc";
import "../pub3-khoa-hoc.css";
import "../pub3-khoa-hoc-nhom.css";

type Data = Readonly<Record<string, unknown>>;
const doc = (data: Data) => trangKhoaDto.parse(data["khoa-hoc.trang"]);

/** Figma «Bản đồ 5 năm» (246:118000): năm cấp độ. Giá từng cấp cùng nguồn trang riêng của khoá (đã cổng ẩn học phí). */
export function BanDo({ data }: { props: Record<string, never>; data: Data }) {
  const d = doc(data);
  if (!d.banDo) return null;
  return (
    <section className="pub-khoi pub-kh-bd">
      <div className="pub-khoi-trong">
        <TieuDeMuc tieuDe={d.banDo.tieuDe} moTa={d.banDo.moTa} />
        <ol className="pub-kh-bd-ds">
          {d.banDo.nam.map((n) => (
            <li key={n.href} className="pub-kh-bd-muc">
              <p className="pub-kh-bd-nam pub-kh-kieu-eyebrow">{n.nam}</p>
              <p className="pub-kh-bd-lop pub-kh-kieu-h1">{n.lop}</p>
              <p className="pub-t-title">{n.ma}</p>
              <p className="pub-t-small-sb">{n.ten}</p>
              <p className="pub-kh-phu pub-t-small">{n.thietBi}</p>
              <p className="pub-kh-bd-gia pub-t-body-sb">{n.giaThang}</p>
              {n.giaNam ? <p className="pub-kh-phu pub-t-caption">{n.giaNam}</p> : null}
              <DuongDan href={n.href} className="pub-kh-bd-lk pub-t-small-sb">
                Xem chi tiết
                <ArrowRight size={16} aria-hidden="true" />
              </DuongDan>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Figma «Hero · Chọn bảng» (246:118520): chữ + bốn thông số bên trái, thẻ bảng R1/R2 bên phải. Chọn bảng bằng radio CSS (không JS); số liệu bảng từ binding. */
export function ChonBang({ props, data }: { props: { nutChinh: { nhan: string; href: string } }; data: Data }) {
  const d = doc(data);
  if (!d.bang || d.bang.length === 0) return null;
  return (
    <section className={`pub-khoi pub-kh-cb ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-khoi-trong pub-kh-cb-luoi">
        <div className="pub-kh-cb-trai">
          <nav aria-label="Đường dẫn">
            <ol className="pub-vun">
              <li className="pub-vun-muc pub-t-small">
                <DuongDan href="/">Trang chủ</DuongDan>
                <ArrowRight size={14} aria-hidden="true" />
              </li>
              {d.duongDan.map((m, i) => (
                <li key={`${m.nhan}-${i}`} className={`pub-vun-muc ${m.href ? "pub-t-small" : "pub-vun-muc--cuoi pub-t-small-sb"}`}>
                  {m.href ? (
                    <>
                      <DuongDan href={m.href}>{m.nhan}</DuongDan>
                      <ArrowRight size={14} aria-hidden="true" />
                    </>
                  ) : (
                    <span aria-current="page">{m.nhan}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
          <p className="pub-kh-cb-nhan pub-t-body-sb">{d.nhan}</p>
          <h1 className="pub-kh-tieu-de pub-kh-kieu-h1">{d.tieuDe}</h1>
          <p className="pub-kh-phu pub-t-lead">{d.moTa}</p>
          <dl className="pub-kh-tso-ds pub-kh-cb-tso">
            {d.thongSo.map((t) => (
              <div key={t.nhan} className="pub-kh-tso-muc">
                <dt className="pub-t-small">{t.nhan}</dt>
                <dd className="pub-kh-kieu-title-l">{t.giaTri}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="pub-kh-cb-phai">
          {d.bang.map((b, i) => (
            <input key={b.ma} type="radio" name="pub-kh-bang" id={`pub-kh-bang-${i}`} className="pub-kh-bang-radio" defaultChecked={i === 0} aria-label={b.nhan} />
          ))}
          <div className="pub-kh-bang-tab" role="group" aria-label="Chọn bảng đề">
            {d.bang.map((b, i) => (
              <label key={b.ma} htmlFor={`pub-kh-bang-${i}`} className={`pub-kh-chip pub-kh-bang-chip--${i} pub-t-body-sb`}>
                {b.nhan}
              </label>
            ))}
          </div>
          {d.bang.map((b) => (
            <article key={b.ma} className="pub-kh-bang-muc">
              <h2 className="pub-kh-kieu-h2 pub-kh-tieu-de">{b.tieuDe}</h2>
              <p className="pub-kh-phu pub-t-small-sb">{b.doiTuong}</p>
              <p className="pub-kh-bang-gia">
                <span className="pub-kh-hphi-so pub-kh-bang-so">{b.giaBan}</span>
                <span className="pub-kh-bang-goc pub-t-small">
                  <s>{b.giaGoc}</s>
                  <b>{b.giamGia}</b>
                </span>
                <span className="pub-kh-phu pub-t-small">/ bảng</span>
              </p>
              <ul className="pub-kh-hphi-ds pub-t-small">
                {b.loiIch.map((x) => (
                  <li key={x}>
                    <Check size={18} aria-hidden="true" />
                    {x}
                  </li>
                ))}
              </ul>
              <Nut href={props.nutChinh.href}>{b.nut}</Nut>
              <p className="pub-kh-phu pub-t-caption">{b.ghiChu}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export type ChangProps = {
  tieuDe: string;
  moTa: string;
  chang: { nhan: string; tieuDe: string; moTa: string }[];
  dongHo: { nhan: string; so: string; donVi: string; ghiChu: string };
  anh: AnhRef;
  anhAlt: string;
  ketQua: { nhan: string; muc: { so: string; nhan: string }[] };
};

/** Figma «Lộ trình 18 buổi» (246:118707) + «Kết quả» (246:118735): ba chặng, đồng hồ 180:00, dải kết quả học viên. Chữ tĩnh của V2. */
export function Chang({ props }: { props: ChangProps }) {
  return (
    <>
      <section className="pub-khoi pub-kh-chang">
        <div className="pub-khoi-trong">
          <TieuDeMuc tieuDe={props.tieuDe} moTa={props.moTa} />
          <ol className="pub-kh-chang-ds">
            {props.chang.map((c) => (
              <li key={c.tieuDe} className="pub-kh-chang-muc">
                <p className="pub-kh-phu pub-t-label">{c.nhan}</p>
                <h3 className="pub-kh-kieu-h2 pub-kh-tieu-de">{c.tieuDe}</h3>
                <p className="pub-kh-phu pub-t-small">{c.moTa}</p>
              </li>
            ))}
          </ol>
          <div className="pub-kh-chang-duoi">
            <KhungAnh anh={props.anh} alt={props.anhAlt} tiLe="lon" sizes="(max-width: 1023px) 100vw, 620px" />
            <div className="pub-kh-chang-dh">
              <p className="pub-kh-phu pub-kh-kieu-eyebrow">{props.dongHo.nhan}</p>
              <p className="pub-kh-thi-so pub-kh-chang-so">{props.dongHo.so}</p>
              <p className="pub-kh-phu pub-t-small">{props.dongHo.donVi}</p>
              <p className="pub-t-body">{props.dongHo.ghiChu}</p>
            </div>
          </div>
        </div>
      </section>
      <section className="pub-khoi pub-kh-kqhv">
        <div className="pub-khoi-trong">
          <p className="pub-kh-kqhv-nhan pub-kh-kieu-eyebrow">{props.ketQua.nhan}</p>
          <ul className="pub-kh-kqhv-ds">
            {props.ketQua.muc.map((m) => (
              <li key={m.nhan}>
                <p className="pub-kh-kqhv-so">{m.so}</p>
                <p className="pub-kh-kqhv-ct pub-t-small">{m.nhan}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
