/**
 * Hero trang chủ (Figma «Trang chủ · Desktop» → Hero 1440×780, Tablet 860, Mobile 836): ảnh nền phủ kín + hai lớp scrim + nội dung đáy-trái.
 * Phát dấu `data-pub3-hero-anh`: khung V3 dùng nó (CSS `:has`) để đặt header TRONG SUỐT đè lên ảnh. Ảnh là ảnh LCP (`priority`).
 *
 * Hero nhiều ảnh (Owner 07/12): ảnh chính đứng yên ở dưới cùng (LCP, không hoạt ảnh); tối đa 2 ảnh thêm phủ lên. `XoayAnhHero` (ui/, client)
 * đổi `data-anh-hien` mỗi 6 giây, CSS chuyển mờ 0,6 giây; chú thích đổi cùng nhịp. Máy chủ vẽ `data-anh-hien="1"` ⇒ không JS vẫn là ảnh chính.
 * `prefers-reduced-motion` ⇒ không xoay.
 * Mỗi ảnh có điểm căn riêng (`tieuDiem`) qua biến CSS — ảnh không bị căn vào trần nhà / khoảng trống.
 *
 * Owner 10/12: admin sửa chữ / nút / alt / chú thích / thứ tự / điểm lấy nét ở `/site-content/hero` (nháp → xem trước → xuất bản → khôi phục);
 * bản đã xuất bản đến qua binding `trang-chu.hero-cau-hinh`, ghép bằng `heroHien` (ap-cau-hinh.ts) — vắng ⇒ y như trên.
 * Slide đầu là ảnh LCP. Nút trước / sau / tạm dừng ở `XoayAnhHero` (vẽ sẵn từ máy chủ, không xô bố cục).
 */
import type { CSSProperties } from "react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { DuLieuKhoi } from "@/lib/public-site/kieu";
import type { HeroProps, TieuDiem } from "./kieu";
import type { CauHinhHero } from "@/lib/pub-anh/hero-thuan";
import { KHOA_BINDING_TRANG_CHU } from "@/lib/public-site/bindings/trang-chu";
import { Nut } from "../../../ui/nut";
import { XoayAnhHero } from "../../../ui/xoay-anh-hero";
import { heroHien } from "./ap-cau-hinh";

export type { HeroProps } from "./kieu";

function bienTieuDiem(t: TieuDiem | undefined): CSSProperties | undefined {
  if (!t) return undefined;
  return { "--v3-hero-vt": t.pc, "--v3-hero-vt-mb": t.mb ?? t.pc } as CSSProperties;
}

export function Hero({ props, data }: { props: HeroProps; data?: DuLieuKhoi }) {
  // Cấu hình admin đã xuất bản (binding `trang-chu.hero-cau-hinh`, Owner 10/12); vắng ⇒ cấu hình gốc, y như trước.
  const cfg = (data?.[KHOA_BINDING_TRANG_CHU.heroCauHinh] ?? null) as CauHinhHero | null;
  const h = heroHien(props, cfg);
  const [dau, ...them] = h.slides;
  if (!dau) return null;
  const soAnh = h.slides.length;
  const chuThich = h.slides.map((s) => s.chuThich);
  // Ảnh đứng đầu trên điện thoại (Owner 09/12): CSS đảo vai ảnh này với ảnh chính ở khung ≤ 640px; tải ngay (là ảnh LCP của điện thoại).
  const chinhMb = h.chinhMb;
  return (
    <section className="pub-hero" data-pub3-hero-anh="" data-so-anh={soAnh} data-anh-hien="1" data-chinh-mb={chinhMb} aria-roledescription={soAnh > 1 ? "băng chuyền ảnh" : undefined}>
      <PubAnh id={dau.id} vt={dau.vt} alt={dau.alt} sizes="100vw" priority className="pub-hero-anh" style={bienTieuDiem(dau.tieuDiem)} />
      {them.map((a, i) => (
        <PubAnh
          key={`${a.vt ?? a.id}-${i}`}
          id={a.id}
          vt={a.vt}
          alt={a.alt}
          sizes="100vw"
          className="pub-hero-anh pub-hero-anh-xoay"
          data-thu-tu={i + 2}
          loading={i + 2 === chinhMb ? "eager" : undefined}
          style={bienTieuDiem(a.tieuDiem)}
        />
      ))}
      <div className="pub-hero-scrim" aria-hidden="true" />
      <div className="pub-hero-scrim-trai" aria-hidden="true" />
      <div className="pub-hero-trong">
        <div className="pub-hero-chu">
          <p className="pub-hero-nhan pub-t-body-sb">{h.nhan}</p>
          <h1 className="pub-hero-h1 pub-t-d1">
            {h.tieuDe.map((d, i) => (
              <span key={`${d}-${i}`} className="pub-hero-dong">
                {d}
              </span>
            ))}
          </h1>
          <p className="pub-hero-mo-ta pub-t-body-l">{h.moTa}</p>
          <div className="pub-hero-hanh-dong">
            <Nut href={h.hanhDongChinh.href} kieu="chinh" lon>
              {h.hanhDongChinh.nhan}
            </Nut>
            <Nut href={h.hanhDongPhu.href} kieu="anh">
              {h.hanhDongPhu.nhan}
            </Nut>
          </div>
        </div>
        <div className="pub-hero-goc">
          {soAnh === 1 ? (
            <p className="pub-hero-chu-thich pub-t-caption">{dau.chuThich}</p>
          ) : (
            <p className="pub-hero-chu-thich pub-hero-chu-thich-xoay pub-t-caption" aria-hidden="true">
              {chuThich.map((c, i) => (
                <span key={`${c}-${i}`} data-thu-tu={i + 1}>
                  {c}
                </span>
              ))}
            </p>
          )}
          {soAnh > 1 ? <XoayAnhHero soAnh={soAnh} chuThich={chuThich} chinhMb={chinhMb} /> : null}
        </div>
      </div>
    </section>
  );
}
