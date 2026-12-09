import { ChevronRight, MessageCircle } from "lucide-react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { chiTietTinTucDto, type ChiTietTinTucDto } from "@/lib/public-site/bindings/tin-tuc-dto";
import type { AnhRef } from "@/lib/public-site/kieu";
import { hieuUng } from "../../../hieu-ung/lop";
import { DuongDan } from "../../../ui/duong-dan";
import { NutSaoChep } from "../../../ui/nut-sao-chep";
import { Nut } from "../../../ui/nut";
import { BieuTuongMang } from "../../lien-he/mang-xa-hoi/bieu-tuong";
import { AnhBia } from "../anh-bia";
import { BaiMarkdown } from "../markdown";
import "../pub3-tin-tuc.css";

type Props = {
  tacGia: string;
  gioiThieuTacGia: string;
  anhTacGia: AnhRef;
  mucLuc: string;
  ctaBai: { tieuDe: string; moTa: string; nut: string; anh: AnhRef };
  ctaBen: { tieuDe: string; moTa: string; nut: string; anh: AnhRef };
};

const idAnh = (a: AnhRef) => (a.loai === "thiet-ke" ? a.id : null);
const HOC_THU = "/lien-he?free-trial=true";

/**
 * CHỖ NỐI cho blocks renderer của lane C: `noiDung.loai` chọn bộ vẽ. Hôm nay chỉ có `markdown` (đúng V2); khi lane C thêm `khoi`, thêm một nhánh ở đây —
 * phần quanh bài (đầu bài, mục lục, CTA, thẻ, bài trước/sau) không đổi.
 */
function ThanBai({ noiDung }: { noiDung: ChiTietTinTucDto["noiDung"] }) {
  return <BaiMarkdown noiDung={noiDung.van} />;
}

function Anh({ a, sizes, lop }: { a: AnhRef; sizes: string; lop: string }) {
  const id = idAnh(a);
  return id ? <PubAnh id={id} vt={a.loai === "thiet-ke" ? a.vt : undefined} alt="" aria-hidden="true" sizes={sizes} className={lop} /> : null;
}

export function Bai({ props, data }: { props: Props; data: Readonly<Record<string, unknown>> }) {
  const d = chiTietTinTucDto.parse(data["tin-tuc.chi-tiet"]);
  const url = encodeURIComponent(d.url);
  const meta = [d.ngay, `${d.phutDoc} phút đọc`].filter(Boolean).join(" · ");
  return (
    <>
      <header className={`pub-khoi pub-tt-bai-dau ${hieuUng("hien-dan")}`.trim()}>
        <div className="pub-khoi-trong pub-tt-bai-dau-trong">
          <nav aria-label="Đường dẫn">
            <ol className="pub-vun">
              <li className="pub-vun-muc pub-t-small">
                <DuongDan href="/">Trang chủ</DuongDan>
                <ChevronRight size={14} aria-hidden="true" />
              </li>
              <li className="pub-vun-muc pub-t-small">
                <DuongDan href="/tin-tuc">Tin tức</DuongDan>
                <ChevronRight size={14} aria-hidden="true" />
              </li>
              <li className="pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb">
                <span aria-current="page">{d.chuyenMuc ?? d.tieuDe}</span>
              </li>
            </ol>
          </nav>
          {d.chuyenMuc ? <p className="pub-tt-nhan-cm pub-t-eyebrow">{d.chuyenMuc}</p> : null}
          <h1 className="pub-tt-bai-h1 pub-t-d2">{d.tieuDe}</h1>
          {d.tomTat ? <p className="pub-tt-bai-lead pub-t-lead">{d.tomTat}</p> : null}
          <div className="pub-tt-tac-gia-hang">
            <p className="pub-tt-tac-gia">
              <span className="pub-t-small-sb">{props.tacGia}</span>
              <span className="pub-t-caption pub-tt-meta-ngay">{meta}</span>
            </p>
            <div className="pub-tt-chia" role="group" aria-label="Chia sẻ bài viết">
              <a className="pub-tt-chia-nut" href={`https://www.facebook.com/sharer/sharer.php?u=${url}`} target="_blank" rel="noopener noreferrer" aria-label="Chia sẻ lên Facebook (mở tab mới)">
                <BieuTuongMang ma="facebook" />
              </a>
              <a className="pub-tt-chia-nut" href={`https://zalo.me/share/url?url=${url}&title=${encodeURIComponent(d.tieuDe)}`} target="_blank" rel="noopener noreferrer" aria-label="Chia sẻ qua Zalo (mở tab mới)">
                <MessageCircle size={18} aria-hidden="true" />
              </a>
              <NutSaoChep url={d.url} nhan="Sao chép liên kết bài viết" nhanXong="Đã sao chép liên kết" />
            </div>
          </div>
        </div>
      </header>

      <div className="pub-khoi pub-tt-bia">
        <div className="pub-khoi-trong pub-tt-bia-trong">
          <figure className="pub-tt-bia-hinh">
            <AnhBia src={d.anhBia} alt={d.tieuDe} sizes="(max-width: 1439px) 100vw, 1280px" uuTien />
          </figure>
        </div>
      </div>

      <div className="pub-khoi pub-tt-than">
        <div className="pub-khoi-trong pub-tt-than-luoi">
          {d.mucLuc.length >= 2 ? (
            <nav className="pub-tt-muc-luc" aria-label="Mục lục">
              <p className="pub-t-label pub-tt-muc-luc-nhan">{props.mucLuc}</p>
              <ol>
                {d.mucLuc.map((m) => (
                  <li key={m.id}>
                    <a href={`#${m.id}`} className="pub-t-small">
                      {m.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : (
            <span aria-hidden="true" />
          )}

          <div className="pub-tt-bai-than">
            <article className="pub-tt-md">
              <ThanBai noiDung={d.noiDung} />
            </article>

            <aside className="pub-tt-cta-bai" aria-label={props.ctaBai.tieuDe}>
              <Anh a={props.ctaBai.anh} sizes="72px" lop="pub-tt-cta-anh" />
              <div className="pub-tt-cta-chu">
                <p className="pub-t-title">{props.ctaBai.tieuDe}</p>
                <p className="pub-t-small">{props.ctaBai.moTa}</p>
              </div>
              <Nut href={HOC_THU}>{props.ctaBai.nut}</Nut>
            </aside>

            {d.tag.length > 0 ? (
              <ul className="pub-tt-tag-ds" aria-label="Thẻ">
                {d.tag.map((t) => (
                  <li key={t.nhan}>
                    <DuongDan href={t.href} className="pub-tt-tag pub-t-small-sb">
                      #{t.nhan}
                    </DuongDan>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="pub-tt-tac-gia-khung">
              <Anh a={props.anhTacGia} sizes="48px" lop="pub-tt-tac-gia-anh" />
              <div>
                <p className="pub-t-body-sb">{props.tacGia}</p>
                <p className="pub-t-small pub-tt-tac-gia-gt">{props.gioiThieuTacGia}</p>
              </div>
            </div>

            {d.truoc || d.sau ? (
              <nav className="pub-tt-truoc-sau" aria-label="Bài trước và bài sau">
                {d.truoc ? (
                  <DuongDan href={`/tin-tuc/${d.truoc.slug}`} className="pub-tt-ts pub-tt-ts--truoc">
                    <span className="pub-t-caption pub-tt-ts-nhan">Bài trước</span>
                    <span className="pub-t-body-sb">{d.truoc.tieuDe}</span>
                  </DuongDan>
                ) : (
                  <span />
                )}
                {d.sau ? (
                  <DuongDan href={`/tin-tuc/${d.sau.slug}`} className="pub-tt-ts pub-tt-ts--sau">
                    <span className="pub-t-caption pub-tt-ts-nhan">Bài sau</span>
                    <span className="pub-t-body-sb">{d.sau.tieuDe}</span>
                  </DuongDan>
                ) : (
                  <span />
                )}
              </nav>
            ) : null}
          </div>

          <aside className="pub-tt-ben" aria-label={props.ctaBen.tieuDe}>
            <Anh a={props.ctaBen.anh} sizes="96px" lop="pub-tt-ben-anh" />
            <p className="pub-t-body-sb">{props.ctaBen.tieuDe}</p>
            <p className="pub-t-small pub-tt-ben-mo-ta">{props.ctaBen.moTa}</p>
            <Nut href={HOC_THU}>{props.ctaBen.nut}</Nut>
          </aside>
        </div>
      </div>
    </>
  );
}
