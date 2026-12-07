import { ArrowRight, Check, Minus, Plus } from "lucide-react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { trangKhoaDto } from "@/lib/public-site/bindings/khoa-hoc-dto";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { KhungAnh } from "../../../ui/khung-anh";
import { Nut } from "../../../ui/nut";
import { The } from "../../../ui/the";
import { TieuDeMuc } from "../../../ui/tieu-de-muc";
import { HoiDap } from "../../chung/hoi-dap";
import "../pub3-khoa-hoc.css";

type Data = Readonly<Record<string, unknown>>;
type Nut2 = { nhan: string; href: string };
const doc = (data: Data) => trangKhoaDto.parse(data["khoa-hoc.trang"]);

/** Figma «Hero» (vd Sata3 246:111757): ảnh phủ kín + lớp tối, đường dẫn · nhãn · h1 · câu dẫn · hai nút. Hai nút là liên kết `?free-trial=true`; popup đăng ký bắt click (xem `ui/dang-ky-hoc-thu`). */
export function DauKhoa({ props, data }: { props: { nutChinh: Nut2; nutPhu: Nut2 }; data: Data }) {
  const d = doc(data);
  const pt = d.phongThi;
  const chu = (
    <>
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
      <p className="pub-kh-hero-nhan pub-t-body-sb">{d.nhan}</p>
      <h1 className="pub-kh-h1 pub-kh-kieu-hero">{d.tieuDe}</h1>
      <p className="pub-kh-hero-mo-ta pub-t-lead">{d.moTa}</p>
      <div className="pub-kh-hero-nut">
        <Nut href={props.nutChinh.href}>{props.nutChinh.nhan}</Nut>
        <Nut href={props.nutPhu.href} kieu="phu">
          {props.nutPhu.nhan}
        </Nut>
      </div>
    </>
  );
  if (pt) {
    // Figma Sata1 «Hero · Phòng thi» (246:115131): nền tối, không ảnh; đồng hồ «N:00» bên phải. Dải thông số (`ThongSo`) tự đổi nền tối theo `phongThi`.
    return (
      <section className={`pub-khoi pub-kh-hero pub-kh-hero--phong-thi ${hieuUng("hien-dan")}`.trim()}>
        <div className="pub-kh-hero-trong pub-kh-hero-trong--hai">
          <div className="pub-kh-hero-chu">{chu}</div>
          <div className="pub-kh-dong-ho">
            <p className="pub-kh-dong-ho-nhan pub-t-eyebrow">{pt.nhan}</p>
            <p className="pub-kh-dong-ho-so">
              <span aria-hidden="true">
                {pt.phut}
                <span className="pub-kh-dong-ho-cham">:</span>00
              </span>
              <span className="pub-kh-an">{pt.phut}</span>
            </p>
            <p className="pub-kh-dong-ho-mo-ta pub-t-small">{pt.moTa}</p>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className={`pub-khoi pub-kh-hero ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-kh-hero-anh">
        {d.anhHero?.loai === "thiet-ke" ? <PubAnh id={d.anhHero.id} vt={d.anhHero.vt} alt={d.anhHeroAlt} sizes="100vw" priority className="pub-kh-hero-img" /> : null}
        <div className="pub-kh-hero-phu" aria-hidden="true" />
      </div>
      <div className="pub-kh-hero-trong">{chu}</div>
    </section>
  );
}

/** Figma «Thông số» (246:111874): bốn ô đối tượng · thời lượng · mỗi buổi · học phí. Học phí đã qua cổng ẩn học phí ở binding. */
export function ThongSo({ data }: { props: Record<string, never>; data: Data }) {
  const d = doc(data);
  // Hero «Phòng thi» (Sata1): dải thông số nối liền nền tối của hero như Figma 246:115245.
  return (
    <section className={`pub-khoi pub-kh-tso${d.phongThi ? " pub-kh-tso--toi" : ""}`}>
      <div className="pub-khoi-trong">
        <dl className="pub-kh-tso-ds">
          {d.thongSo.map((t) => (
            <div key={t.nhan} className="pub-kh-tso-muc">
              <dt className="pub-t-small">{t.nhan}</dt>
              <dd className="pub-kh-kieu-title-l">{t.giaTri}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** Figma «Con nhận được gì» (246:111950): tiêu đề ngang trên, mỗi dòng «tên | mô tả» (bố cục ở pub3-khoa-hoc.css). */
export function KetQua({ props, data }: { props: { tieuDe: string }; data: Data }) {
  const d = doc(data);
  if (d.nhanDuoc.length === 0) return null;
  return (
    <section className="pub-khoi pub-kh-kq">
      <div className="pub-khoi-trong">
        <h2 className="pub-t-d2 pub-kh-tieu-de">{d.tieuDeKetQua ?? props.tieuDe}</h2>
        <ul className="pub-kh-kq-ds">
          {d.nhanDuoc.map((n) => (
            <li key={n.tieuDe} className="pub-kh-kq-muc">
              <h3 className="pub-t-h3">{n.tieuDe}</h3>
              <p className="pub-t-body-l">{n.moTa}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Figma «Kỹ năng» (246:111966): lưới 4 cột + thanh «Nền tảng → Chuyên sâu». Tiêu đề đếm theo số kỹ năng thật của khoá. */
export function KyNang({ data }: { props: Record<string, never>; data: Data }) {
  const d = doc(data);
  if (d.kyNang.length === 0) return null;
  return (
    <section className="pub-khoi pub-kh-ky-nang">
      <div className="pub-khoi-trong">
        <h2 className="pub-t-d2 pub-kh-tieu-de">{`${d.kyNang.length} KỸ NĂNG CỐT LÕI`}</h2>
        {d.kyNangTruc ? (
          <p className="pub-kh-ky-truc pub-t-small" aria-hidden="true">
            <span>Nền tảng</span>
            <span>Chuyên sâu</span>
          </p>
        ) : null}
        <ul className="pub-kh-ky-ds">
          {d.kyNang.map((k) => (
            <li key={k} className="pub-kh-ky-muc pub-t-label">
              <span className="pub-kh-ky-dau" aria-hidden="true" />
              {k}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Figma «Gallery» (246:111911): chỉ dùng ảnh thư viện của khoá mà V2 đã dùng cho nhóm «Khoá học». Không có ảnh ⇒ không vẽ. */
export function ThuVien({ props, data }: { props: { tieuDe: string }; data: Data }) {
  const d = doc(data);
  if (d.thuVien.length === 0) return null;
  return (
    <section className="pub-khoi pub-kh-tv">
      <div className="pub-khoi-trong">
        <h2 className="pub-t-d2 pub-kh-tieu-de">{props.tieuDe}</h2>
        <ul className="pub-kh-tv-ds">
          {d.thuVien.map((a, i) => (
            <li key={`${a.loai === "thiet-ke" ? a.id : a.khoa}-${i}`}>
              <KhungAnh anh={a} alt={`${d.tenKhoa} — hình ${i + 1}`} tiLe="the" sizes="(max-width: 1023px) 50vw, 280px" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Figma «Lộ trình buổi học» (246:112000): `<details>` — không JS; học phần đầu mở sẵn. Tên bài từ giáo trình (nguồn V2). */
export function LoTrinh({ data }: { props: Record<string, never>; data: Data }) {
  const d = doc(data);
  if (!d.loTrinh) return null;
  return (
    <section id="chuong-trinh" className="pub-khoi pub-kh-lt">
      <div className="pub-khoi-trong">
        <TieuDeMuc tieuDe={d.loTrinh.tieuDe} moTa={d.loTrinh.moTa} />
        <div className="pub-kh-lt-ds">
          {d.loTrinh.hocPhan.map((h, i) => (
            <details key={h.ma} className="pub-kh-hp" open={i === 0}>
              <summary className="pub-kh-hp-dau">
                <div className="pub-kh-hp-chu">
                  <p className="pub-kh-hp-ma pub-t-small">
                    <b>{h.ma}</b>
                    <span>{h.thongKe}</span>
                  </p>
                  <h3 className="pub-kh-hp-ten pub-kh-kieu-h2">{h.tieuDe}</h3>
                  <p className="pub-kh-hp-tom pub-t-body">{h.tomTat}</p>
                </div>
                <span className="pub-kh-hp-nut">
                  <Plus className="pub-kh-hp-mo" size={20} aria-hidden="true" />
                  <Minus className="pub-kh-hp-dong" size={20} aria-hidden="true" />
                </span>
              </summary>
              {h.baiHoc.length > 0 ? (
                <ol className="pub-kh-hp-bai pub-t-body">
                  {h.baiHoc.map((b, j) => (
                    <li key={`${b.ten}-${j}`}>
                      <p>{b.ten}</p>
                      <span className="pub-t-small">{b.loai}</span>
                    </li>
                  ))}
                </ol>
              ) : null}
              <div className="pub-kh-hp-kq">
                <p className="pub-kh-hp-kq-nhan pub-t-small">Sản phẩm / kết quả cuối học phần</p>
                <p className="pub-kh-hp-kq-chu pub-t-body">{h.ketQua}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Figma «Học phí» (246:112122). Học phí CHỈ ĐỌC từ binding (đã cổng ẩn học phí): ẩn ⇒ «Liên hệ trung tâm» + ghi chú, không số nào lọt ra. */
export function HocPhi({ props, data }: { props: { nutChinh: Nut2; nutPhu: Nut2 }; data: Data }) {
  const d = doc(data);
  const h = d.hocPhi;
  if (!h) return null;
  return (
    <section id="hoc-phi" className="pub-khoi pub-kh-hphi">
      <div className="pub-khoi-trong">
        <div className="pub-kh-hphi-trai">
          <p className="pub-kh-hphi-nhan pub-t-label">{`Học phí ${h.tenKhoa}`}</p>
          <p className="pub-kh-hphi-gia">
            <span className={`pub-kh-hphi-so ${h.gia ? "" : "pub-kh-hphi-so--chu"}`.trim()}>{h.gia ? h.gia.so : h.nhanGia}</span>
            {h.gia ? <span className="pub-kh-hphi-don-vi pub-kh-kieu-title-l">{h.gia.donVi}</span> : null}
          </p>
          <p className="pub-kh-hphi-ghi-chu pub-t-body">{h.ghiChu}</p>
          {d.qua ? (
            <ul className="pub-kh-hphi-ds pub-t-body">
              {h.diem.map((x) => (
                <li key={x}>
                  <Check size={18} aria-hidden="true" />
                  {x}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="pub-kh-hero-nut">
            <Nut href={props.nutChinh.href}>{props.nutChinh.nhan}</Nut>
            <Nut href={props.nutPhu.href} kieu="phu">
              {props.nutPhu.nhan}
            </Nut>
          </div>
        </div>
        <div className="pub-kh-hphi-phai">
          {d.qua ? (
            <>
              <p className="pub-kh-kieu-title-l">{d.qua.tieuDe}</p>
              <ul className="pub-kh-qua-ds">
                {d.qua.muc.map((q) => (
                  <li key={q.ten} className="pub-kh-qua-muc pub-t-small">
                    <span>{q.ten}</span>
                    <b>{q.giaTri}</b>
                  </li>
                ))}
              </ul>
              <p className="pub-kh-hphi-phu pub-t-caption">{d.qua.han}</p>
            </>
          ) : (
            <>
              <p className="pub-t-body-sb">Học phí đã gồm</p>
              <ul className="pub-kh-hphi-ds pub-t-body">
                {h.diem.map((x) => (
                  <li key={x}>
                    <Check size={18} aria-hidden="true" />
                    {x}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** Figma «Hỏi đáp» (246:112219): dùng lại khối hỏi đáp chung; chữ lấy từ `nd.trang.faqs` — cùng nguồn với FAQPage JSON-LD. */
export function HoiDapKhoa({ props, data }: { props: { tieuDe: string; moTa?: string }; data: Data }) {
  const d = doc(data);
  if (d.hoiDap.length === 0) return null;
  return <HoiDap props={{ tieuDe: d.tieuDeHoiDap ?? props.tieuDe, moTa: props.moTa, cauHoi: d.hoiDap }} />;
}

/** Figma «Khoá học tiếp theo» (246:112272): ba thẻ gợi ý; giá cùng nguồn với trang riêng của khoá đó. */
export function KhoaKhac({ props, data }: { props: { tieuDe: string }; data: Data }) {
  const d = doc(data);
  if (d.khac.length === 0) return null;
  return (
    <section className="pub-khoi pub-kh-khac">
      <div className="pub-khoi-trong">
        <TieuDeMuc tieuDe={props.tieuDe} lienKet={{ href: "/khoa-hoc", nhan: "Tất cả khoá" }} />
        <ul className="pub-kh-luoi">
          {d.khac.map((k) => (
            <li key={k.href}>
              <The href={k.href} tieuDe={k.tieuDe} moTa={k.moTa} nhan={k.nhan} anh={k.anh ?? undefined} anhAlt={k.tieuDe} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
