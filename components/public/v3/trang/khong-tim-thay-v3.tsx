import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { MA_404_LINH_VAT, VT_404_LINH_VAT } from "@/lib/pub-anh/vi-tri-khoa";
import { LEGAL_INDEX_SLUG, LEGAL_PAGES, legalHref } from "@/lib/legal-pages";
import { LOP_PUB3 } from "../nen/goc";
import { LoiThoat404V3, type LoiDiTiep } from "../ui/loi-thoat-404-v3";
import "./khong-tim-thay-v3.css";

/** Số trang chính sách = đúng các liên kết ở chân trang V3 (trang mục lục + LEGAL_PAGES + Điều khoản sử dụng + Quyền riêng tư). */
export const SO_TRANG_CHINH_SACH = LEGAL_PAGES.length + 3;

const LOI: readonly LoiDiTiep[] = [
  { href: "/tin-tuc", tieuDe: "Tin tức", moTa: "Sự kiện, ưu đãi mới nhất", icon: "sach" },
  { href: "/lien-he", tieuDe: "Liên hệ", moTa: "Hotline, Zalo, địa chỉ 2 cơ sở", icon: "dien-thoai" },
  { href: "/ve-chung-toi", tieuDe: "Về chúng tôi", moTa: "Câu chuyện Sata Robo", icon: "nguoi" },
  { href: legalHref(LEGAL_INDEX_SLUG), tieuDe: "Chính sách", moTa: `${SO_TRANG_CHINH_SACH} trang chính sách và điều khoản`, icon: "tep" },
];

/** Ảnh linh vật robot — đã duyệt cho vị trí «Trang 404» (lib/pub-anh/vi-tri-dung.ts). */
const ANH_404 = MA_404_LINH_VAT;

/**
 * Thân V3 của trang 404 (Figma 225:289475 desktop · 225:292604 mobile). Dùng ở `app/not-found.tsx` và `app/(public)/not-found.tsx`
 * khi khung V3 bật. Server Component, KHÔNG đọc API động của request (lưới [NF404-W]).
 *
 * Lệch Figma có lý do: ảnh bên phải trong Figma là ảnh lớp học có trẻ em (thẻ D-ANH, chờ Owner) ⇒ dùng linh vật robot đã duyệt cho
 * «Trang 404», bỏ chú thích «sa bàn» vì không còn đúng ảnh. Tiêu đề phụ «Không tìm thấy trang» giữ là heading (e2e và máy đọc màn hình
 * nhận ra trang 404 bằng tên đó).
 */
export function Khoi404V3() {
  return (
    <div className={LOP_PUB3}>
      <section className="pub-404" aria-labelledby="pub-404-tieu-de">
        <div className="pub-404-trong">
          <div className="pub-404-chu">
            <h2 className="pub-404-nho pub-t-body-sb">
              <span aria-hidden="true">404 · </span>Không tìm thấy trang
            </h2>
            <h1 id="pub-404-tieu-de" className="pub-404-h1 pub-t-hero">
              Ối, robot lạc đường rồi!
            </h1>
            <p className="pub-404-mo-ta pub-t-lead">Trang ba mẹ tìm không tồn tại hoặc đã được chuyển đi. Thử một trong các lối dưới đây nhé.</p>
            <LoiThoat404V3 loi={LOI} />
          </div>
          <div className="pub-404-anh">
            <PubAnh id={ANH_404} vt={VT_404_LINH_VAT} alt="" sizes="(max-width: 1023px) 60vw, 360px" className="pub-404-anh-img" />
          </div>
        </div>
      </section>
    </div>
  );
}
