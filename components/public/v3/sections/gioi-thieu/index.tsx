import { ArrowRight, Clock, MapPin } from "lucide-react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { AnhRef } from "@/lib/public-site/kieu";
import { gioiThieuCoSoDto } from "@/lib/public-site/bindings/gioi-thieu-dto";
import { hieuUng } from "../../hieu-ung/lop";
import { DuongDan } from "../../ui/duong-dan";
import { KhungAnh } from "../../ui/khung-anh";
import { Nut } from "../../ui/nut";
import "./pub3-gioi-thieu.css";

type Data = Readonly<Record<string, unknown>>;
type Lk = { nhan: string; href: string };
type AnhChuThich = { anh: AnhRef; alt: string; chuThich: string };

/** Figma «Hero» 225:272574: ảnh ngày hội phủ kín + lớp tối, đường dẫn · h1 · câu dẫn · hai nút · chú thích ảnh. */
export function Dau({ props }: { props: { tieuDe: string; moTa: string; anh: AnhRef; anhAlt: string; chuThich: string; nutChinh: Lk; nutPhu: Lk } }) {
  return (
    <section className={`pub-khoi pub-gt-dau ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-gt-dau-anh">
        {props.anh.loai === "thiet-ke" ? <PubAnh id={props.anh.id} vt={props.anh.vt} alt={props.anhAlt} sizes="100vw" priority className="pub-gt-dau-img" /> : null}
        <div className="pub-gt-dau-phu" aria-hidden="true" />
      </div>
      <div className="pub-gt-dau-trong">
        <nav aria-label="Đường dẫn">
          <ol className="pub-vun">
            <li className="pub-vun-muc pub-t-small">
              <DuongDan href="/">Trang chủ</DuongDan>
              <ArrowRight size={14} aria-hidden="true" />
            </li>
            <li className="pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb">
              <span aria-current="page">Về chúng tôi</span>
            </li>
          </ol>
        </nav>
        <h1 className="pub-gt-h1 pub-t-d1">{props.tieuDe}</h1>
        <p className="pub-gt-dau-mo-ta pub-t-lead">{props.moTa}</p>
        <div className="pub-gt-nut">
          <Nut href={props.nutChinh.href} muiTen>
            {props.nutChinh.nhan}
          </Nut>
          <Nut href={props.nutPhu.href} kieu="phu">
            {props.nutPhu.nhan}
          </Nut>
        </div>
      </div>
      <p className="pub-gt-dau-chu-thich pub-t-caption">{props.chuThich}</p>
    </section>
  );
}

/** Figma «Câu chuyện» 225:272693: nhãn · h2 · trích dẫn có vạch cam · đoạn · danh sách · ảnh. */
export function CauChuyen({
  props,
}: {
  props: { nhan: string; tieuDe: string; trich: string; doanDau: string; ds: string[]; doanCuoi: string; anh: AnhRef; anhAlt: string; chuThich: string };
}) {
  return (
    <section className="pub-khoi pub-gt-cc">
      <div className="pub-khoi-trong pub-gt-cc-luoi">
        <div className="pub-gt-cc-chu">
          <p className="pub-gt-nhan pub-t-label">{props.nhan}</p>
          <h2 className="pub-gt-tieu-de pub-t-d2">{props.tieuDe}</h2>
          <blockquote className="pub-gt-trich pub-gt-kieu-trich">{props.trich}</blockquote>
          <p className="pub-t-body pub-gt-phu">{props.doanDau}</p>
          <ul className="pub-gt-gach pub-t-body">
            {props.ds.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <p className="pub-t-body pub-gt-phu">{props.doanCuoi}</p>
        </div>
        <figure className="pub-gt-hinh">
          <KhungAnh anh={props.anh} alt={props.anhAlt} tiLe="lon" sizes="(max-width: 1023px) 100vw, 600px" />
          <figcaption className="pub-t-caption pub-gt-phu">{props.chuThich}</figcaption>
        </figure>
      </div>
    </section>
  );
}

/** Figma «Ngoài giờ học» (225:272726): ba ảnh có chú thích. Chỉ ảnh V2 đã dùng cho nhóm «Về chúng tôi». */
export function NgoaiGio({ props }: { props: { tieuDe: string; moTa: string; anh: AnhChuThich[] } }) {
  return (
    <section className="pub-khoi pub-gt-ng">
      <div className="pub-khoi-trong">
        <div className="pub-gt-ng-dau">
          <h2 className="pub-gt-tieu-de pub-t-d2">{props.tieuDe}</h2>
          <p className="pub-t-body pub-gt-phu">{props.moTa}</p>
        </div>
        <ul className="pub-gt-ng-ds">
          {props.anh.map((a) => (
            <li key={a.alt}>
              <figure className="pub-gt-hinh">
                <KhungAnh anh={a.anh} alt={a.alt} tiLe="the" sizes="(max-width: 1023px) 100vw, 420px" />
                <figcaption className="pub-t-caption pub-gt-phu">{a.chuThich}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Figma «Tầm nhìn và sứ mệnh» (225:272740): nền tím đậm, hai cột. */
export function TamNhin({ props }: { props: { tieuDe: string; moTa: string; muc: { nhan: string; noiDung: string }[] } }) {
  return (
    <section className="pub-khoi pub-gt-tn">
      <div className="pub-khoi-trong">
        <h2 className="pub-gt-tn-h pub-t-d2">{props.tieuDe}</h2>
        <p className="pub-gt-tn-mo-ta pub-t-body-l">{props.moTa}</p>
        <div className="pub-gt-tn-ds">
          {props.muc.map((m) => (
            <div key={m.nhan} className="pub-gt-tn-muc">
              <p className="pub-t-small">{m.nhan}</p>
              <p className="pub-gt-tn-nd pub-t-body-l">{m.noiDung}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Figma «Giá trị cốt lõi» (225:272750): bốn hàng tên lớn · tên tiếng Anh · mô tả. */
export function GiaTri({ props }: { props: { tieuDe: string; muc: { ten: string; anh: string; moTa: string }[] } }) {
  return (
    <section className="pub-khoi pub-gt-gtri">
      <div className="pub-khoi-trong">
        <h2 className="pub-gt-tieu-de pub-t-h3">{props.tieuDe}</h2>
        <ul className="pub-gt-gtri-ds">
          {props.muc.map((m) => (
            <li key={m.ten} className="pub-gt-gtri-muc">
              <p className="pub-gt-gtri-ten pub-t-d2">{m.ten}</p>
              <p className="pub-gt-phu pub-t-label">{m.anh}</p>
              <p className="pub-t-body">{m.moTa}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export type NguoiProps = { vaiTro: string; ten: string; chucDanh: string; ds: string[]; anh: AnhRef | null; anhAlt: string };

/**
 * Figma «Đội ngũ sáng lập» (225:272769): lời trích + nhà sáng lập (ảnh trái) + hai đồng sáng lập. Chữ và ảnh là của V2.
 * Chân dung hai đồng sáng lập: Figma cũ chỉ có ảnh nhà sáng lập; Owner 04/12 yêu cầu đủ ba chân dung ⇒ ảnh thật của từng người
 * (V2, `public/pub/4209a2aa…`, `104fdd55…`), thay được ở Admin «Ảnh giao diện public». Không có ảnh ⇒ không vẽ ô (không ảnh thay thế).
 */
export function DoiNgu({ props }: { props: { tieuDe: string; loiTrich: string; trichDan: string; nguoiChinh: NguoiProps; dongSangLap: NguoiProps[] } }) {
  return (
    <section className="pub-khoi pub-gt-dn">
      <div className="pub-khoi-trong">
        <h2 className="pub-gt-tieu-de pub-t-h3">{props.tieuDe}</h2>
        <div className="pub-gt-dn-luoi">
          <figure className="pub-gt-hinh pub-gt-dn-anh">
            <KhungAnh anh={props.nguoiChinh.anh ?? undefined} alt={props.nguoiChinh.anhAlt} tiLe="lon" sizes="(max-width: 1023px) 100vw, 520px" />
            <figcaption className="pub-t-caption pub-gt-phu">{props.nguoiChinh.anhAlt}</figcaption>
          </figure>
          <div className="pub-gt-dn-chu">
            <blockquote className="pub-gt-dn-trich pub-t-d2">{props.loiTrich}</blockquote>
            <p className="pub-t-small-sb pub-gt-phu">{props.trichDan}</p>
            <div className="pub-gt-nguoi">
              <p className="pub-gt-nhan pub-gt-kieu-eyebrow">{props.nguoiChinh.vaiTro}</p>
              <h3 className="pub-t-h3">{props.nguoiChinh.ten}</h3>
              <p className="pub-t-body-sb">{props.nguoiChinh.chucDanh}</p>
              <ul className="pub-gt-gach pub-t-small">
                {props.nguoiChinh.ds.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
            <div className="pub-gt-dsl">
              {props.dongSangLap.map((n) => (
                <div key={n.ten} className="pub-gt-nguoi pub-gt-nguoi--nho">
                  {n.anh ? (
                    <figure className="pub-gt-dsl-anh">
                      <KhungAnh anh={n.anh} alt={n.anhAlt} tiLe="the" sizes="(max-width: 639px) 280px, (max-width: 1023px) 45vw, 320px" />
                    </figure>
                  ) : null}
                  <p className="pub-gt-nhan pub-gt-kieu-eyebrow">{n.vaiTro}</p>
                  <h3 className="pub-t-title">{n.ten}</h3>
                  <p className="pub-t-small-sb">{n.chucDanh}</p>
                  <ul className="pub-gt-phu pub-t-small pub-gt-ds-tho">
                    {n.ds.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Figma «Hệ thống cơ sở» (225:272821): thẻ từng cơ sở + khung pháp nhân. Địa chỉ/giờ/pháp nhân đọc từ `lib/locations`; nhãn «Địa chỉ», KHÔNG «Trụ sở» (hồ sơ BCT). */
export function CoSo({ data }: { props: Record<string, never>; data: Data }) {
  const d = gioiThieuCoSoDto.parse(data["gioi-thieu.co-so"]);
  return (
    <section className="pub-khoi pub-gt-cs">
      <div className="pub-khoi-trong">
        <div className="pub-gt-ng-dau">
          <h2 className="pub-gt-tieu-de pub-t-d2">{d.tieuDe}</h2>
          <p className="pub-t-body pub-gt-phu">{d.moTa}</p>
        </div>
        <ul className="pub-gt-cs-ds">
          {d.coSo.map((c) => (
            <li key={c.ten} className="pub-gt-cs-muc">
              <KhungAnh anh={c.anh ?? undefined} alt={`Lớp học tại ${c.ten}`} tiLe="the" sizes="(max-width: 1023px) 100vw, 600px" />
              <p className="pub-gt-nhan pub-t-label">{c.nhan}</p>
              <h3 className="pub-gt-cs-ten pub-t-h3">{c.ten.toUpperCase()}</h3>
              <p className="pub-gt-cs-dong pub-t-small">
                <MapPin size={16} aria-hidden="true" />
                <span>
                  {c.diaChi} ({c.quan})
                </span>
              </p>
              <p className="pub-gt-cs-dong pub-t-small">
                <Clock size={16} aria-hidden="true" />
                <span>{c.gio}</span>
              </p>
              {c.moTa ? <p className="pub-t-small pub-gt-phu">{c.moTa}</p> : null}
              <a href={c.banDo} className="pub-gt-cs-lk pub-t-small-sb" target="_blank" rel="noopener noreferrer">
                Chỉ đường Google Maps
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        <div className="pub-gt-pn pub-t-small">
          <p className="pub-t-small-sb">{d.phapNhan.ten}</p>
          <p className="pub-gt-phu">
            Mã số doanh nghiệp: {d.phapNhan.maSo} · {d.phapNhan.coQuan} cấp ngày {d.phapNhan.ngayCap}
          </p>
          <p className="pub-gt-phu">Địa chỉ: {d.phapNhan.diaChi}</p>
        </div>
      </div>
    </section>
  );
}
