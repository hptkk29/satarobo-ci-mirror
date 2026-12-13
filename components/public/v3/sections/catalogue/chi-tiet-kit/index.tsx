/**
 * Chi tiết học cụ ZMROBO (Figma «Học cụ · chi tiết»): ảnh, hãng / dòng / mã, tên, mô tả, điểm nổi, thông số, GIÁ = chuỗi `priceDisplay` do admin khai (mặc định «Liên hệ tư vấn»).
 * KHÔNG giỏ, KHÔNG số lượng, KHÔNG tồn kho (BCT mục 4: chưa đặt hàng được ⇒ trang chỉ hiện khi cờ route `hoc-cu` bật, `noindex`). Hành động duy nhất là tư vấn → /lien-he.
 */
import { ChevronRight } from "lucide-react";
import Image from "next/image";
import type { KetQua } from "@/lib/public-site/bindings/khoa-online";
import type { KitDto } from "@/lib/public-site/bindings/hoc-cu";
import { DuongDan } from "../../../ui/duong-dan";
import { Nut } from "../../../ui/nut";
import { ThanhHanhDong } from "../../../ui/thanh-hanh-dong";

export type ChiTietKitProps = { duongDan: { nhan: string; href?: string }[]; nhanTuVan: string; nhanDiem: string; nhanThongSo: string };

export function ChiTietKit({ props, data }: { props: ChiTietKitProps; data: Readonly<Record<string, unknown>> }) {
  const kq = data["catalogue.kit"] as KetQua<KitDto> | undefined;
  if (!kq || kq.trangThai !== "ok") return null;
  const k = kq.du;
  const hrefTuVan = `/lien-he?product=${encodeURIComponent(k.slug)}`;
  return (
    <section className="pub-sec pub-ctk">
      <div className="pub-sec-trong">
        <nav aria-label="Đường dẫn" className="pub-ctk-vun">
          <ol className="pub-vun">
            {props.duongDan.map((m, i) => {
              const cuoi = i === props.duongDan.length - 1;
              return (
                <li key={`${m.nhan}-${i}`} className={cuoi ? "pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb" : "pub-vun-muc pub-t-small"}>
                  {m.href && !cuoi ? <DuongDan href={m.href}>{m.nhan}</DuongDan> : <span aria-current={cuoi ? "page" : undefined}>{m.nhan}</span>}
                  {cuoi ? null : <ChevronRight size={14} aria-hidden="true" />}
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
      <div className="pub-sec-trong pub-ctk-trong">
        <div className="pub-ctk-anh">
          <div className="pub-khung pub-khung--lon">
            {k.anh ? (
              <Image src={k.anh} alt={k.ten} fill sizes="(max-width: 1023px) 100vw, 720px" className="pub-khung-anh pub-ctk-anh-kit" />
            ) : (
              <div className="pub-khung-cho pub-t-caption">Ảnh đang cập nhật</div>
            )}
          </div>
        </div>
        <div className="pub-ctk-chu">
          <p className="pub-t-small-sb pub-ctk-danh-muc">
            {k.hang} / {k.dong}
            {k.ma ? ` · ${k.ma}` : ""}
          </p>
          <h1 className="pub-ctk-ten pub-t-h1">{k.ten}</h1>
          <p className="pub-ctk-mo-ta pub-t-body-l">{k.phu}</p>
          <p className="pub-ctk-mo-ta pub-t-body">{k.moTa}</p>
          <p className="pub-ctk-gia">
            <span className="pub-ctk-gia-hien pub-t-title-l">{k.gia}</span>
          </p>
          <div className="pub-ctk-hanh-dong">
            <Nut href={hrefTuVan} kieu="chinh">
              {props.nhanTuVan}
            </Nut>
          </div>
          {k.diem.length > 0 ? (
            <div>
              <h2 className="pub-t-h4 pub-ctk-phu-de">{props.nhanDiem}</h2>
              <ul className="pub-ctk-diem">
                {k.diem.map((d) => (
                  <li key={d} className="pub-t-small">
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {k.dacTinh.length > 0 ? (
            <div>
              <h2 className="pub-t-h4 pub-ctk-phu-de">{props.nhanThongSo}</h2>
              <dl className="pub-ctk-thong-so pub-t-small">
                {k.dacTinh.map((d) => (
                  <div key={d.nhan}>
                    <dt>{d.nhan}</dt>
                    <dd>{d.giaTri}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </div>
      </div>
      <ThanhHanhDong nhan="Giá" so={k.gia} hanhDong={{ nhan: props.nhanTuVan, href: hrefTuVan }} />
    </section>
  );
}
