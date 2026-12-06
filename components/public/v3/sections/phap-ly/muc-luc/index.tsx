/**
 * Mục lục các chính sách (Figma 225:288699): khung + bảng pháp nhân (Đơn vị chủ quản · Mã số doanh nghiệp · Địa chỉ · Liên hệ) + huy hiệu Bộ Công Thương + danh sách trang.
 * GIỮ khối pháp nhân đủ cơ quan cấp + ngày cấp (hồ sơ BCT). Không gắn nhãn «Trụ sở chính» vào địa chỉ.
 */
import { ArrowRight } from "lucide-react";
import { HuyHieuBoCongThuong } from "@/components/public/huy-hieu-bo-cong-thuong";
import { mucLucPhapLyDto } from "@/lib/public-site/bindings/phap-ly-dto";
import { DuongDan } from "../../../ui/duong-dan";
import { KhungPhapLyV3 } from "../khung";

export function MucLuc({ props, data }: { props: { tieuDe: string; tieuDeDanhSach: string }; data: Readonly<Record<string, unknown>> }) {
  const d = mucLucPhapLyDto.parse(data["phap-ly.muc-luc"]);
  const p = d.phapNhan;
  return (
    <KhungPhapLyV3 khung={d.khung} laMucLuc tieuDe={props.tieuDe} moTa={d.moTa} ngayCapNhat={d.ngayCapNhat}>
      <dl className="pub-pl-phap-nhan">
        <div className="pub-pl-phap-nhan-dong">
          <dt className="pub-t-small">Đơn vị chủ quản</dt>
          <dd className="pub-t-body-sb">{p.ten}</dd>
        </div>
        <div className="pub-pl-phap-nhan-dong">
          <dt className="pub-t-small">Mã số doanh nghiệp</dt>
          <dd className="pub-t-body-sb">
            {p.maSoDoanhNghiep}
            <span className="pub-pl-phap-nhan-phu pub-t-small">
              {" "}
              do {p.coQuanCap} cấp ngày {p.ngayCap}
            </span>
          </dd>
        </div>
        <div className="pub-pl-phap-nhan-dong">
          <dt className="pub-t-small">Địa chỉ</dt>
          <dd className="pub-t-body-sb">{p.diaChi}</dd>
        </div>
        <div className="pub-pl-phap-nhan-dong">
          <dt className="pub-t-small">Liên hệ</dt>
          <dd className="pub-t-body-sb">
            <a href={`tel:${p.dienThoaiTho}`}>{p.dienThoai}</a> · <a href={`mailto:${p.email}`}>{p.email}</a>
          </dd>
        </div>
      </dl>
      <div className="pub-pl-huy-hieu">
        <HuyHieuBoCongThuong />
      </div>
      <h2 className="pub-pl-h2 pub-t-h2">{props.tieuDeDanhSach}</h2>
      <ul className="pub-pl-trang-ds">
        {d.trang.map((t) => (
          <li key={t.href}>
            <DuongDan href={t.href} className="pub-pl-trang">
              <span className="pub-pl-trang-chu">
                <span className="pub-t-title">{t.nhan}</span>
                {t.moTa ? <span className="pub-t-small">{t.moTa}</span> : null}
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </DuongDan>
          </li>
        ))}
      </ul>
    </KhungPhapLyV3>
  );
}
