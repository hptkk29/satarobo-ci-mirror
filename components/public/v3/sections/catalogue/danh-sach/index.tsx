/**
 * Danh sách catalogue (Khoá online · Học cụ): thẻ + bộ lọc + sắp xếp (đảo `LocThe`) và các trạng thái của Figma:
 *  - «Lỗi tải»  : nguồn đọc lỗi ⇒ câu báo + «Thử lại» (tải lại trang).
 *  - «Trống»    : nguồn đọc được nhưng chưa có thẻ nào.
 *  - «Không có kết quả» (do bộ lọc) nằm trong `LocThe`.
 * «Đang tải» là `loading.tsx` của route. Khối không biết nguồn dữ liệu nào: nhận danh sách đã quy về `TheLoc` qua binding `catalogue.danh-sach`.
 */
import { TriangleAlert } from "lucide-react";
import type { KetQua } from "@/lib/public-site/bindings/khoa-online";
import { LocThe, type TheLoc } from "../../../ui/loc-the";

export type DanhSachCatalogueProps = { nhanDonVi: string; coBoLoc: boolean; thongBaoLoi: string; thongBaoTrong: string; hrefThuLai: string };

export function DanhSachCatalogue({ props, data }: { props: DanhSachCatalogueProps; data: Readonly<Record<string, unknown>> }) {
  const kq = data["catalogue.danh-sach"] as KetQua<TheLoc[]> | undefined;
  return (
    <section className="pub-sec pub-cat" id="danh-sach">
      <div className="pub-sec-trong">
        {!kq || kq.trangThai === "loi" ? (
          <div className="pub-cat-trang-thai" role="alert">
            <TriangleAlert size={24} aria-hidden="true" />
            <p className="pub-t-title">{props.thongBaoLoi}</p>
            <a href={props.hrefThuLai} className="pub-nut pub-nut--phu">
              <span>Thử lại</span>
            </a>
          </div>
        ) : kq.trangThai === "khong-co" || kq.du.length === 0 ? (
          <div className="pub-cat-trang-thai" role="status">
            <p className="pub-t-title">{props.thongBaoTrong}</p>
          </div>
        ) : (
          <LocThe the={kq.du} nhanDonVi={props.nhanDonVi} coBoLoc={props.coBoLoc} />
        )}
      </div>
    </section>
  );
}
