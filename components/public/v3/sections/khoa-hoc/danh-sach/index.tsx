import { ArrowRight } from "lucide-react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { AnhRef } from "@/lib/public-site/kieu";
import { danhSachKhoaHocDto } from "@/lib/public-site/bindings/khoa-hoc-dto";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { KhungAnh } from "../../../ui/khung-anh";
import { Nut } from "../../../ui/nut";
import { The } from "../../../ui/the";
import { TieuDeMuc } from "../../../ui/tieu-de-muc";
import "../pub3-khoa-hoc.css";

type Data = Readonly<Record<string, unknown>>;
const KHOA = "khoa-hoc.danh-sach";
const doc = (data: Data) => danhSachKhoaHocDto.parse(data[KHOA]);

// ─── Hero ────────────────────────────────────────────────────────────────────

export type DauDanhSachProps = {
  nhan: string;
  tieuDe: string;
  moTa: string;
  anh: AnhRef;
  anhAlt: string;
  nutChinh: { nhan: string; href: string };
  nutPhu: { nhan: string; href: string };
};

/** Figma «Hero» 246:111049: ảnh phủ kín + lớp tối, nhãn · h1 · câu dẫn · hai nút (nút chính mở popup đăng ký — xem `ui/dang-ky-hoc-thu`). */
export function DauDanhSach({ props }: { props: DauDanhSachProps }) {
  return (
    <section className={`pub-khoi pub-kh-hero pub-kh-hero--cao ${hieuUng("hien-dan")}`.trim()}>
      <div className="pub-kh-hero-anh">
        {props.anh.loai === "thiet-ke" ? <PubAnh id={props.anh.id} vt={props.anh.vt} alt={props.anhAlt} sizes="100vw" priority className="pub-kh-hero-img" /> : null}
        <div className="pub-kh-hero-phu" aria-hidden="true" />
      </div>
      <div className="pub-kh-hero-trong">
        <nav aria-label="Đường dẫn">
          <ol className="pub-vun">
            <li className="pub-vun-muc pub-t-small">
              <DuongDan href="/">Trang chủ</DuongDan>
              <ArrowRight size={14} aria-hidden="true" />
            </li>
            <li className="pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb">
              <span aria-current="page">Khoá học</span>
            </li>
          </ol>
        </nav>
        <p className="pub-kh-hero-nhan pub-t-body-sb">{props.nhan}</p>
        <h1 className="pub-kh-h1 pub-kh-kieu-hero">{props.tieuDe}</h1>
        <p className="pub-kh-hero-mo-ta pub-t-lead">{props.moTa}</p>
        <div className="pub-kh-hero-nut">
          <Nut href={props.nutChinh.href}>{props.nutChinh.nhan}</Nut>
          <Nut href={props.nutPhu.href} kieu="phu">
            {props.nutPhu.nhan}
          </Nut>
        </div>
      </div>
    </section>
  );
}

// ─── Dải chỉ số dưới hero ────────────────────────────────────────────────────

/**
 * Figma «Chỉ số» dưới hero `/khoa-hoc` (246:111048, y 740–880): bốn ô «số lớn + chú thích», gạch trên mỗi ô.
 * Bốn câu là cam kết V2 đang hiển thị ở hero `/khoa-hoc` (components/public/khoa-hoc/trang-danh-sach.tsx: Hoàn 100% · ≤12 học viên · Trả góp 0% · Lab Robotics) — không cam kết mới.
 */
export function ChiSo({ props }: { props: { muc: { so: string; chuThich: string }[] } }) {
  return (
    <section className="pub-khoi pub-kh-tso pub-kh-chi-so" aria-label="Điểm nổi bật">
      <div className="pub-khoi-trong">
        <ul className="pub-kh-tso-ds">
          {props.muc.map((m) => (
            <li key={m.so} className="pub-kh-tso-muc">
              <span className="pub-kh-chi-so-so">{m.so}</span>
              <span className="pub-t-small pub-kh-chi-so-chu">{m.chuThich}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ─── Danh mục khoá + bộ lọc CSS ──────────────────────────────────────────────

const lopTab = (tabs: number[]) => tabs.map((i) => `pub-kh-t${i}`).join(" ");

/**
 * Figma «Danh mục khoá» 246:111166 + «Lọc Lớp 3–4» 246:128150. Bộ lọc KHÔNG cần JS: bảy radio ẩn đứng trước, thẻ nào không thuộc tab đang chọn thì CSS ẩn.
 * Không JS ⇒ vẫn thấy «Tất cả». Số liệu (thẻ, giá đã qua cổng ẩn học phí, số khoá mỗi tab) đến từ binding.
 */
export function DanhMuc({ props, data }: { props: { tieuDe: string }; data: Data }) {
  const d = doc(data);
  return (
    <section id="danh-sach" className="pub-khoi pub-kh-dm">
      <div className="pub-khoi-trong">
        {d.tab.map((t, i) => (
          <input key={t.nhan} type="radio" name="pub-kh-loc" id={`pub-kh-loc-${i}`} className="pub-kh-radio" defaultChecked={i === 0} aria-label={t.nhan} />
        ))}
        <div className="pub-kh-dm-dau pub-kh-loc-bao">
          <h2 className="pub-t-d2 pub-kh-tieu-de">{props.tieuDe}</h2>
          <div className="pub-kh-loc">
            <div className="pub-kh-loc-ds" role="group" aria-label="Lọc khoá học theo lớp">
              {d.tab.map((t, i) => (
                <label key={t.nhan} htmlFor={`pub-kh-loc-${i}`} className={`pub-kh-chip pub-kh-chip--${i} pub-t-body-sb`}>
                  {t.nhan}
                </label>
              ))}
            </div>
            <p className="pub-t-small" aria-live="polite">
              {d.tab.map((t, i) => (
                <span key={t.nhan} className={`pub-kh-dem pub-kh-dem--${i}`}>
                  {t.dem}
                </span>
              ))}
            </p>
          </div>
        </div>
        {d.nhom.map((g) => (
          <div key={g.ma} className={`pub-kh-nhom ${lopTab(g.tabs)}`}>
            <div className="pub-kh-nhom-dau">
              <h2 className="pub-kh-kieu-h1 pub-kh-tieu-de">{g.tieuDe}</h2>
              <p className="pub-kh-nhom-phu pub-t-small">{g.phu}</p>
            </div>
            <ul className="pub-kh-luoi">
              {g.the.map((t) => (
                <li key={t.slug} className={`pub-kh-muc ${lopTab(t.tabs)}`}>
                  <The href={t.href} tieuDe={t.tieuDe} moTa={t.moTa} nhan={t.nhan} anh={t.anh ?? undefined} anhAlt={t.anhAlt} gia={t.gia.so} giaPhu={t.giaPhu || undefined} />
                </li>
              ))}
              {g.boDo5Nam ? (
                <li className={`pub-kh-muc ${lopTab(g.boDo5Nam.tabs)}`}>
                  <div className="pub-kh-do">
                    <p className="pub-kh-do-nhan pub-kh-kieu-eyebrow">LỘ TRÌNH 5 NĂM</p>
                    <p className="pub-kh-do-ten pub-kh-kieu-h1">{"LẬP TRÌNH ROBOT\nLỚP 1 → LỚP 8"}</p>
                    <ul className="pub-kh-do-ds pub-t-small">
                      {g.boDo5Nam.hang.map((h) => (
                        <li key={h.href}>
                          <span>{h.lop}</span>
                          <DuongDan href={h.href}>{h.ma}</DuongDan>
                        </li>
                      ))}
                    </ul>
                    <DuongDan href="/khoa-hoc/laptrinhrobot" className="pub-kh-do-lk pub-t-small-sb">
                      Xem bản đồ 5 năm
                      <ArrowRight size={16} aria-hidden="true" />
                    </DuongDan>
                  </div>
                </li>
              ) : null}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── Phương pháp ─────────────────────────────────────────────────────────────

export type PhuongPhapProps = {
  tieuDe: string;
  moTa: string;
  buoc: { chu: string; ten: string }[];
  nguyenTac: { tieuDe: string; moTa: string }[];
  chot: string;
};

/** Figma «Phương pháp» 246:111448: chữ thương hiệu tĩnh của V2 (ODAMPCA, PBL, Mastery, lớp nhỏ) — không có số liệu. */
export function PhuongPhap({ props }: { props: PhuongPhapProps }) {
  return (
    <section className="pub-khoi pub-kh-pp">
      <div className="pub-khoi-trong">
        <TieuDeMuc tieuDe={props.tieuDe} moTa={props.moTa} />
        <ol className="pub-kh-pp-buoc">
          {props.buoc.map((b, i) => (
            <li key={`${b.chu}-${i}`}>
              <p className="pub-kh-pp-chu" aria-hidden="true">
                {b.chu}
              </p>
              <p className="pub-kh-pp-ten pub-t-body-sb">{b.ten}</p>
            </li>
          ))}
        </ol>
        <ul className="pub-kh-pp-nt">
          {props.nguyenTac.map((n) => (
            <li key={n.tieuDe}>
              <h3 className="pub-kh-kieu-title-l">{n.tieuDe}</h3>
              <p className="pub-t-body">{n.moTa}</p>
            </li>
          ))}
        </ul>
        <p className="pub-kh-pp-chot">{props.chot}</p>
      </div>
    </section>
  );
}

// ─── Thi đấu & giải thưởng ───────────────────────────────────────────────────

/** Figma «Thi đấu & giải thưởng» 246:111485. Giải thưởng + cam kết quốc gia đọc từ `marketing-policy` (cùng nguồn V2). Hết dữ liệu ⇒ khối không vẽ. */
export function ThiDau({ props, data }: { props: { tieuDe: string }; data: Data }) {
  const g = doc(data).giai;
  if (!g) return null;
  return (
    <section className="pub-khoi pub-kh-thi">
      <div className="pub-khoi-trong">
        <TieuDeMuc tieuDe={props.tieuDe} />
        <div className="pub-kh-thi-luoi">
          <div className="pub-kh-thi-trai">
            <p className="pub-kh-thi-so">{g.tongGiai}</p>
            <p className="pub-t-body-l pub-kh-phu">{g.moTaTong}</p>
          </div>
          <table className="pub-kh-thi-bang pub-t-body">
            <thead>
              <tr>
                <th className="pub-t-small">Hạng</th>
                <th className="pub-t-small">Giải thưởng mỗi tháng</th>
              </tr>
            </thead>
            <tbody>
              {g.hang.map((h) => (
                <tr key={h.hang}>
                  <td>{h.hang}</td>
                  <td>{h.thuong}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pub-kh-thi-quoc-gia">
          <div>
            <h3 className="pub-kh-kieu-title-l">Cuộc thi Sáng tạo Robotics</h3>
            <p className="pub-t-body">{g.ghiChu}</p>
            {g.cauQuocGia.length > 0 ? (
              <ul className="pub-kh-thi-ds pub-t-body-sb">
                {g.cauQuocGia.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            ) : null}
          </div>
          <KhungAnh anh={g.anh ?? undefined} alt="Lễ trao giải Cuộc thi Sáng tạo Robotics TP Đà Nẵng" tiLe="the" sizes="(max-width: 1023px) 100vw, 480px" />
        </div>
      </div>
    </section>
  );
}

// ─── Ưu đãi ──────────────────────────────────────────────────────────────────

/** Figma «Ưu đãi» 246:111516. Chỉ hiển thị ưu đãi + quà mà V2 đang hiển thị (`getPromotions`, `getGifts`, `TOTAL_GIFT_VALUE`); không thêm gì. */
export function UuDai({ props, data }: { props: { tieuDe: string }; data: Data }) {
  const d = doc(data);
  if (d.uuDai.length === 0 && d.qua.muc.length === 0) return null;
  return (
    <section className="pub-khoi pub-kh-ud">
      <div className="pub-khoi-trong">
        <div className="pub-kh-ud-dau">
          <TieuDeMuc tieuDe={props.tieuDe} moTa={`Ưu đãi áp dụng đến hết ${d.hanUuDai}.`} />
        </div>
        <ul className="pub-kh-ud-ds">
          {d.uuDai.map((u) => (
            <li key={u.khoa} className="pub-kh-ud-muc">
              <p className="pub-kh-ud-lon">{u.lon}</p>
              <p className="pub-kh-ud-ten pub-t-title">{u.tieuDe}</p>
              <p className="pub-kh-ud-mo-ta pub-t-small">{u.moTa}</p>
            </li>
          ))}
        </ul>
        {d.qua.muc.length > 0 ? (
          <div className="pub-kh-qua">
            <p className="pub-kh-qua-nhan pub-kh-kieu-eyebrow">QUÀ TẶNG KHAI TRƯƠNG</p>
            <p className="pub-kh-qua-tong">{d.qua.tong}</p>
            <ul className="pub-kh-qua-ds">
              {d.qua.muc.map((q) => (
                <li key={q.ten} className="pub-kh-qua-muc pub-t-small">
                  <span>{q.ten}</span>
                  <b>{q.giaTri}</b>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}

// ─── Phụ huynh nói ───────────────────────────────────────────────────────────

/** Figma «Phụ huynh nói» 246:111557. CHỈ dùng lời có thật trong repo/DB (`getTestimonials` + dữ liệu tĩnh), không bịa; không có lời nào ⇒ không vẽ. */
export function CamNhan({ data }: { props: Record<string, never>; data: Data }) {
  const c = doc(data).camNhan;
  if (!c) return null;
  return (
    <section className="pub-khoi pub-kh-cn">
      <div className="pub-khoi-trong">
        <figure className="pub-kh-cn-bao">
          <blockquote className="pub-kh-cn-loi">“{c.noiDung}”</blockquote>
          <figcaption className="pub-kh-cn-ten pub-t-small">
            {c.ten} · {c.vaiTro}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
