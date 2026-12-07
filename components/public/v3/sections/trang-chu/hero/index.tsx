/**
 * Hero trang chủ: nội dung đứng riêng bên cạnh khung ảnh, ảnh không bị chữ che.
 * Ảnh chính giữ vị trí Media Studio cũ; thêm tối đa hai ảnh, chỉ chuyển khi người xem chọn.
 * Server Component giữ chữ/CTA/PubAnh; đảo client trong ui chỉ quản lý chọn ảnh.
 */
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { BoAnhHero } from "../../../ui/bo-anh-hero";
import { Nut } from "../../../ui/nut";
import type { HeroProps } from "./dinh-nghia";

export type { HeroProps } from "./dinh-nghia";

export function Hero({ props }: { props: HeroProps }) {
  const danhSachAnh = [
    { anh: props.anh, anhAlt: props.anhAlt, chuThichAnh: props.chuThichAnh },
    ...(props.anhThem ?? []),
  ].map((a, i) => ({
    khoa: a.anh.loai === "thiet-ke" ? (a.anh.vt ?? a.anh.id) : a.anh.khoa,
    chuThich: a.chuThichAnh,
    noiDung:
      a.anh.loai === "thiet-ke" ? (
        <PubAnh
          id={a.anh.id}
          vt={a.anh.vt}
          alt={a.anhAlt}
          sizes="(max-width: 1023px) calc(100vw - 40px), (max-width: 1440px) 50vw, 680px"
          priority={i === 0}
          loading={i === 0 ? undefined : "lazy"}
          className="pub-hero-anh"
        />
      ) : null,
  }));

  return (
    <section className="pub-hero" data-pub3-hero-anh="">
      <div className="pub-hero-trong">
        <div className="pub-hero-chu">
          <p className="pub-hero-nhan pub-t-body-sb">{props.nhan}</p>
          <h1 className="pub-hero-h1 pub-t-d1">
            {props.tieuDe.map((d) => (
              <span key={d} className="pub-hero-dong">
                {d}
              </span>
            ))}
          </h1>
          <p className="pub-hero-mo-ta pub-t-body-l">{props.moTa}</p>
          <div className="pub-hero-hanh-dong">
            <Nut href={props.hanhDongChinh.href} kieu="chinh" lon>
              {props.hanhDongChinh.nhan}
            </Nut>
            <Nut href={props.hanhDongPhu.href} kieu="anh">
              {props.hanhDongPhu.nhan}
            </Nut>
          </div>
        </div>
        <BoAnhHero anh={danhSachAnh} />
      </div>
    </section>
  );
}
