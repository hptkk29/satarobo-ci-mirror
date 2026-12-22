/**
 * Chọn học viên nhận khoá (Figma «SR/Online Learner Option»: Default · Hover · Selected · Focus · Đã có khoá · Thêm hồ sơ).
 * THUẦN: nhận DTO, không đọc phiên / hồ sơ. Danh sách học viên, khoá đã có, đường «Thêm hồ sơ» là dữ liệu của Workstream A (cần phiên phụ huynh + kiểm sở hữu +
 * `StudentConsent`; không lộ `studentId` ra URL). Ở trang THẬT chưa dùng; chỉ dựng ở `/test-ui/pub3/thuong-mai?v=chon-hoc-vien`.
 * Mỗi lựa chọn là `radio` thật (bàn phím, đọc màn hình); học viên đã có khoá thì vô hiệu và mang nhãn «Đã có».
 */
import { Check, Plus } from "lucide-react";
import { DuongDan } from "../ui/duong-dan";

export type HocVienChonDto = {
  id: string;
  ten: string;
  /** Chữ viết tắt trong vòng tròn (MK). */
  vietTat: string;
  /** Dòng phụ đã định dạng («Lớp 5 · chưa có khoá này»). */
  phu: string;
  /** Đã có khoá này ⇒ không chọn được. */
  daCoKhoa?: boolean;
  daChon?: boolean;
};

export type ChonHocVienProps = {
  tieuDe: string;
  /** Tên nhóm radio (duy nhất mỗi khoá trong giỏ). */
  nhom: string;
  ds: HocVienChonDto[];
  nhanDaCo: string;
  /** Đường «Thêm hồ sơ con»; null ⇒ không vẽ dòng này. */
  themHoSo: { nhan: string; phu: string; href: string } | null;
};

export function ChonHocVien({ tieuDe, nhom, ds, nhanDaCo, themHoSo }: ChonHocVienProps) {
  return (
    <fieldset className="pub-hv">
      <legend className="pub-hv-tieu-de pub-t-title">{tieuDe}</legend>
      <div className="pub-hv-ds" role="radiogroup" aria-label={tieuDe}>
        {ds.map((h) => (
          <label key={h.id} className="pub-hv-muc" data-chon={h.daChon ? "" : undefined} data-da-co={h.daCoKhoa ? "" : undefined}>
            <input type="radio" name={nhom} value={h.id} defaultChecked={h.daChon} disabled={h.daCoKhoa} />
            <span className="pub-hv-avt pub-t-small-sb" aria-hidden="true">
              {h.vietTat}
            </span>
            <span className="pub-hv-chu">
              <span className="pub-t-body-sb">{h.ten}</span>
              <span className="pub-t-caption">{h.phu}</span>
            </span>
            {h.daCoKhoa ? (
              <span className="pub-hv-da-co pub-t-caption">
                <Check size={12} aria-hidden="true" /> {nhanDaCo}
              </span>
            ) : (
              <span className="pub-hv-dau" aria-hidden="true" />
            )}
          </label>
        ))}
        {themHoSo ? (
          <DuongDan href={themHoSo.href} className="pub-hv-them">
            <span className="pub-hv-them-dau" aria-hidden="true">
              <Plus size={16} />
            </span>
            <span className="pub-hv-chu">
              <span className="pub-t-body-sb">{themHoSo.nhan}</span>
              <span className="pub-t-caption">{themHoSo.phu}</span>
            </span>
          </DuongDan>
        ) : null}
      </div>
    </fieldset>
  );
}
