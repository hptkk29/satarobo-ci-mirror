import "./pub3-khung.css";
import "@/app/(public)/pub-design/pub3-khung.css";
import type { CoCongThongTin } from "@/lib/cong-thong-tin/nav";
import { SATA_ROBO_PHONE } from "@/lib/locations";
import { LOP_PUB3 } from "../nen/goc";
import { DauTrangDao } from "./dau-trang-dao";
import { Suspense } from "react";
import { DanhMucOnlineBang, DanhMucOnlineDiDong } from "./danh-muc-online";
import { dungMegaKhoaHoc, dungMucNav, type CoThuongMai } from "./nav";

/**
 * PS-v3 KHUNG — header V3 (server). KHÔNG đọc cờ / env: layout đọc cờ ở server rồi truyền `discEnabled`, `congThongTin`, `nhuongQuyen`, `thuongMai` xuống bằng prop
 * (bắt buộc, như header V2: quên truyền = mục «Góc gia đình» biến mất mà không lỗi nào báo).
 * Phần «Khoá online» trong bảng «Khoá học» (chỉ khi cờ route `khoa-online` bật) = danh mục admin E-learning đang có khoá công khai (đọc fail-soft, đệm 5 phút).
 * Gốc `.pub3` + `display: contents` (pub3-khung.css) để header vẫn dính (sticky) theo `.page` mà luật CSS V3 vẫn đứng dưới `.page .pub3`.
 */
export function DauTrangV3({ discEnabled, congThongTin, nhuongQuyen, thuongMai, dauTu }: { discEnabled: boolean; congThongTin: CoCongThongTin; nhuongQuyen: boolean; thuongMai: CoThuongMai; dauTu?: boolean }) {
  // Danh mục online là SLOT do server vẽ (Suspense riêng): header không chờ DB, đọc lỗi ⇒ phần online chỉ còn «Tất cả khoá online».
  const khoaOnline = thuongMai.khoaOnline
    ? {
        bang: (
          <Suspense fallback={null}>
            <DanhMucOnlineBang />
          </Suspense>
        ),
        diDong: (
          <Suspense fallback={null}>
            <DanhMucOnlineDiDong />
          </Suspense>
        ),
      }
    : undefined;
  return (
    <div className={`${LOP_PUB3} pub-bo-khung`} data-pub3-khung="dau">
      <DauTrangDao muc={dungMucNav(discEnabled, congThongTin, thuongMai.khoaOnline, nhuongQuyen, dauTu)} khoa={dungMegaKhoaHoc()} khoaOnline={khoaOnline} thuongMai={thuongMai} soDienThoai={SATA_ROBO_PHONE.hien} soTho={SATA_ROBO_PHONE.tho} />
    </div>
  );
}
