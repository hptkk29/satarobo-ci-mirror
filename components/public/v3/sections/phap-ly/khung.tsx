/**
 * Khung chung của khu «Chính sách» (Figma 225:288699 / 225:289002): đường dẫn · thanh bên 13 trang · tiêu đề · câu dẫn · ngày cập nhật + «In / lưu PDF» · thân · trang trước/sau.
 * Server Component thuần; hai khối `van-ban` và `muc-luc` dùng chung. Thanh bên có hai dạng: cột trái (≥ 1024) và `<details>` «Mục lục» (nhỏ hơn) — không cần JS.
 */
import { ChevronRight, Menu } from "lucide-react";
import type { ReactNode } from "react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { MA_PHAP_LY_HO_TRO, VT_PHAP_LY_HO_TRO } from "@/lib/pub-anh/vi-tri-khoa";
import type { KhungPhapLy } from "@/lib/public-site/bindings/phap-ly-dto";
import { DuongDan } from "../../ui/duong-dan";
import { Nut } from "../../ui/nut";
import { NutIn } from "../../ui/nut-in";
import "./pub3-phap-ly.css";

/** Linh vật trong khối hỗ trợ cuối văn bản (cùng ảnh V2, đã ghi cho nhóm «Chính sách» trong `lib/pub-anh/vi-tri-dung.ts`; test `[PUB3-PL-04]`). */
export const ANH_HO_TRO_PHAP_LY = MA_PHAP_LY_HO_TRO;

export function KhungPhapLyV3({
  khung,
  laMucLuc,
  tieuDe,
  moTa,
  ngayCapNhat,
  children,
}: {
  khung: KhungPhapLy;
  laMucLuc: boolean;
  tieuDe: string;
  moTa: string;
  ngayCapNhat: string | null;
  children: ReactNode;
}) {
  const duongDan = laMucLuc ? [{ nhan: "Chính sách" }] : [{ nhan: "Chính sách", href: "/chinh-sach" }, { nhan: khung.tenTrang }];
  const lienKetBen = (
    <ul className="pub-pl-ben-ds">
      {khung.thanhBen.map((m) => (
        <li key={m.href}>
          <DuongDan href={m.href} className={`pub-pl-ben-lk pub-t-small${m.dangChon ? " pub-pl-ben-lk--chon" : ""}`} aria-current={m.dangChon ? "page" : undefined}>
            {m.nhan}
          </DuongDan>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="pub-khoi pub-pl">
      <div className="pub-pl-trong">
        <nav aria-label="Đường dẫn" className="pub-pl-vun-bao">
          <ol className="pub-vun">
            <li className="pub-vun-muc pub-t-small">
              <DuongDan href="/">Trang chủ</DuongDan>
              <ChevronRight size={14} aria-hidden="true" />
            </li>
            {duongDan.map((m, i) => {
              const cuoi = i === duongDan.length - 1;
              return (
                <li key={`${m.nhan}-${i}`} className={cuoi ? "pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb" : "pub-vun-muc pub-t-small"}>
                  {"href" in m && m.href && !cuoi ? <DuongDan href={m.href}>{m.nhan}</DuongDan> : <span aria-current={cuoi ? "page" : undefined}>{m.nhan}</span>}
                  {cuoi ? null : <ChevronRight size={14} aria-hidden="true" />}
                </li>
              );
            })}
          </ol>
        </nav>

        <details className="pub-pl-ben-gon">
          <summary className="pub-pl-ben-gon-tieu pub-t-small-sb">
            <Menu size={18} aria-hidden="true" />
            <span>Chính sách &amp; điều khoản</span>
          </summary>
          <nav aria-label="Các chính sách (rút gọn)">{lienKetBen}</nav>
        </details>

        <div className="pub-pl-luoi">
          <nav className="pub-pl-ben" aria-label="Các chính sách">
            <p className="pub-pl-ben-tieu">Chính sách &amp; điều khoản</p>
            {lienKetBen}
          </nav>

          <article className="pub-pl-bai">
            <header className="pub-pl-dau">
              <h1 className="pub-pl-h1 pub-t-d2">{tieuDe}</h1>
              {moTa ? <p className="pub-pl-mo-ta pub-t-lead">{moTa}</p> : null}
              <div className="pub-pl-meta">
                {ngayCapNhat ? <p className="pub-t-small">Cập nhật lần cuối: {ngayCapNhat}</p> : null}
                <NutIn nhan="In / lưu PDF" />
              </div>
            </header>
            <div className="pub-pl-than">{children}</div>
            {laMucLuc ? null : (
              <aside className="pub-pl-ho-tro" aria-label="Hỗ trợ về chính sách">
                <PubAnh id={ANH_HO_TRO_PHAP_LY} vt={VT_PHAP_LY_HO_TRO} alt="" aria-hidden="true" sizes="72px" className="pub-pl-ho-tro-anh" />
                <div className="pub-pl-ho-tro-chu">
                  <p className="pub-t-title">Còn thắc mắc về chính sách?</p>
                  <p className="pub-t-small">Gọi {khung.dienThoai} hoặc nhắn Zalo – Sata Robo phản hồi trong giờ làm việc.</p>
                </div>
                <Nut href="/lien-he">Liên hệ ngay</Nut>
              </aside>
            )}
            {khung.truoc || khung.sau ? (
              <nav className="pub-pl-truoc-sau" aria-label="Trang trước và sau">
                {khung.truoc ? (
                  <DuongDan href={khung.truoc.href} className="pub-pl-ts pub-pl-ts--truoc">
                    <span className="pub-t-caption">Trang trước</span>
                    <span className="pub-t-title">{khung.truoc.nhan}</span>
                  </DuongDan>
                ) : (
                  <span />
                )}
                {khung.sau ? (
                  <DuongDan href={khung.sau.href} className="pub-pl-ts pub-pl-ts--sau">
                    <span className="pub-t-caption">Trang sau</span>
                    <span className="pub-t-title">{khung.sau.nhan}</span>
                  </DuongDan>
                ) : null}
              </nav>
            ) : null}
          </article>
        </div>
      </div>
    </section>
  );
}
