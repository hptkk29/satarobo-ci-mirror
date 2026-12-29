/**
 * «Con đang học lớp mấy?» (Figma Grade picker): hàng tab theo lớp, mỗi tab một bảng gồm ảnh + thông tin khoá + giá + hai nút.
 * Dữ liệu (tên, mô tả, ba điểm nổi, giá) là DỮ LIỆU THẬT của binding — giá `null` ⇒ ghi «Liên hệ trung tâm», KHÔNG bịa số.
 * Mọi bảng đều có trong HTML (tab chỉ ẩn / hiện) nên bot đọc được đủ sáu khoá.
 */
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { KhoaTheoLopDto } from "@/lib/public-site/bindings/trang-chu";
import { Nut } from "../../../ui/nut";
import { TabChon } from "../../../ui/tab-chon";
import { TieuDeMuc } from "../../../ui/tieu-de-muc";
import { vtChonKhoa } from "@/lib/pub-anh/vi-tri-khoa";

export type ChonKhoaProps = { tieuDe: string; moTa: string; ghiChu: string; hanhDongHocThu: { nhan: string; href: string }; nhanXemChiTiet: string };

export function ChonKhoa({ props, data }: { props: ChonKhoaProps; data: Readonly<Record<string, unknown>> }) {
  const khoa = (data["trang-chu.khoa-theo-lop"] as KhoaTheoLopDto[] | undefined) ?? [];
  if (khoa.length === 0) return null;
  return (
    <section className="pub-sec pub-kt" id="chon-khoa">
      <div className="pub-sec-trong pub-kt-trong">
        <TieuDeMuc tieuDe={props.tieuDe} moTa={props.moTa} />
        <div className="pub-kt-bo">
          <TabChon nhan={khoa.map((k) => k.nhanTab)} ten="lop">
            {khoa.map((k) => (
              <div key={k.slug} className="pub-kt-bang">
                <div className="pub-kt-anh">
                  <PubAnh id={k.anh} vt={vtChonKhoa(k.slug)} alt={k.anhAlt} sizes="(max-width: 639px) 350px, (max-width: 1023px) 740px, 720px" className="pub-kt-anh-img" />
                </div>
                <div className="pub-kt-thong-tin">
                  <span className="pub-kt-kit pub-t-small-sb">{k.kit}</span>
                  <h3 className="pub-kt-ten pub-t-h1">{k.ten}</h3>
                  <p className="pub-kt-mo-ta pub-t-body">{k.moTa}</p>
                  <ul className="pub-kt-diem">
                    {k.diemNoi.map((d) => (
                      <li key={d} className="pub-kt-diem-muc pub-t-body-sb">
                        <span className="pub-kt-gach" aria-hidden="true" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="pub-kt-gia">
                    {k.gia ? (
                      <>
                        <span className="pub-kt-gia-so pub-t-num">{k.gia.so}</span>
                        <span className="pub-kt-gia-don pub-t-small">{k.gia.don}</span>
                      </>
                    ) : (
                      <span className="pub-kt-gia-lien-he pub-t-title-l">{k.nhanLienHe}</span>
                    )}
                  </p>
                  <div className="pub-kt-hanh-dong">
                    <Nut href={props.hanhDongHocThu.href} kieu="chinh" muiTen>
                      {props.hanhDongHocThu.nhan}
                    </Nut>
                    <Nut href={`/khoa-hoc/${k.slug}`} kieu="phu">
                      {props.nhanXemChiTiet}
                    </Nut>
                  </div>
                </div>
              </div>
            ))}
          </TabChon>
        </div>
        <p className="pub-kt-ghi-chu pub-t-small">{props.ghiChu}</p>
      </div>
    </section>
  );
}
