import "@/components/public/nap-token-v3";
import { ArrowLeft, Check } from "lucide-react";
import type { ReactNode } from "react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import { LINH_VAT_XAC_THUC } from "@/lib/pub-anh/vi-tri-khoa";
import { LOP_THE_XAC_THUC } from "@/components/public/xac-thuc/lop-the";
import { LEGAL_INDEX_SLUG, legalHref } from "@/lib/legal-pages";
import { SATA_ROBO_PHONE } from "@/lib/locations";
import { LOP_PUB3 } from "../nen/goc";
import { DuongDan } from "../ui/duong-dan";
import "../ui/pub3-xac-thuc.css";
import "@/app/(public)/pub-design/pub3-khung.css"; // bỏ zoom ≥1920px cho khung xác thực (một màn, không cuộn)

/** Ba điểm lợi của cổng phụ huynh — đúng chữ V2 (components/public/xac-thuc/tranh-dangnhap.tsx), trùng khung Figma. */
const DIEM_LOI = ["Xem lịch học, điểm danh và nhận xét sau mỗi buổi", "Theo dõi tiến độ, dự án và kết quả thi đấu của con", "Thanh toán học phí, nhận thông báo qua Zalo"] as const;

/** Logo tròn của thanh thương hiệu (cũng thuộc nhóm «Đăng nhập & kích hoạt»). */
const ANH_LOGO = "7f3174f1b3c85f9cd78c9295c2624fe4";

export type ChuCotAnh = {
  /** Dòng nhỏ phía trên tiêu đề (Figma: «Cổng phụ huynh & học viên»). */
  nho: string;
  tieuDe: string;
  moTa?: string;
  /** Có vẽ ba điểm lợi không (DISC không có). */
  diemLoi?: boolean;
  /** Linh vật cột trái (Figma Tài khoản V2: mỗi màn một tư thế) — mã + khoá vị trí Studio ở `LINH_VAT_XAC_THUC`. Vắng ⇒ linh vật màn Đăng nhập. */
  linhVat?: { ma: string; vt: string };
};

/**
 * Khung hai cột của các màn xác thực V3 (Figma SRD·07). Server Component: ảnh + chữ bên trái, thanh thương hiệu / thẻ biểu mẫu / dải pháp lý bên phải.
 * Thẻ mang class `my-form` (lưới e2e [BC-03] đo hộp của nó) và dải pháp lý nằm TRONG DÒNG, không `position: fixed`.
 * Phải đứng bên trong `.page` của `PubRoot` — `app/(auth)/layout.tsx` đã bọc sẵn, cờ TẮT hay BẬT đều vậy.
 */
export function KhungXacThucV3({ cot, children }: { cot: ChuCotAnh; children: ReactNode }) {
  return (
    <div className={`${LOP_PUB3} pub-xt`} data-pub3="xac-thuc">
      <div className="pub-xt-bar">
        <DuongDan href="/" className="pub-xt-thuong-hieu">
          <PubAnh id={ANH_LOGO} alt="" sizes="36px" priority />
          <span className="pub-xt-ten">Sata Robo</span>
        </DuongDan>
        <DuongDan href="/" className="pub-xt-ve pub-t-body-sb">
          <ArrowLeft size={18} aria-hidden="true" />
          Về trang chủ
        </DuongDan>
      </div>

      <aside className="pub-xt-anh">
        <div className="pub-xt-anh-hinh" aria-hidden="true">
          <PubAnh id={(cot.linhVat ?? LINH_VAT_XAC_THUC.dangNhap).ma} vt={(cot.linhVat ?? LINH_VAT_XAC_THUC.dangNhap).vt} alt="" sizes="(max-width: 1023px) 160px, 260px" priority />
        </div>
        <div className="pub-xt-anh-chu">
          <p className="pub-xt-anh-nho pub-t-small">{cot.nho}</p>
          <p className="pub-xt-anh-h pub-t-d1">{cot.tieuDe}</p>
          {cot.moTa ? <p className="pub-xt-anh-mo-ta pub-t-lead">{cot.moTa}</p> : null}
          {cot.diemLoi ? (
            <ul className="pub-xt-diem">
              {DIEM_LOI.map((d) => (
                <li key={d} className="pub-t-small">
                  <Check size={18} aria-hidden="true" />
                  {d}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </aside>

      <main className="pub-xt-the-vung">
        <div className={`pub-xt-the ${LOP_THE_XAC_THUC}`}>{children}</div>
      </main>

      <p className="pub-xt-phap pub-t-caption">
        <span>© {new Date().getFullYear()} Sata Robo</span>
        <DuongDan href={legalHref(LEGAL_INDEX_SLUG)}>Chính sách của website</DuongDan>
        <DuongDan href={legalHref("chinh-sach-bao-mat")}>Chính sách bảo mật</DuongDan>
        <DuongDan href={legalHref("dieu-khoan-su-dung")}>Điều khoản</DuongDan>
        <span>
          Cần hỗ trợ? <DuongDan href={SATA_ROBO_PHONE.zalo}>Zalo</DuongDan>
        </span>
      </p>
    </div>
  );
}
