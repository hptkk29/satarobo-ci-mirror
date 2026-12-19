import "./pub3-khung.css";
import "@/app/(public)/pub-design/pub3-khung.css";
import type { CoCongThongTin } from "@/lib/cong-thong-tin/nav";
import { SATA_ROBO_PHONE } from "@/lib/locations";
import { LOP_PUB3 } from "../nen/goc";
import { DauTrangDao } from "./dau-trang-dao";
import { dungMegaKhoaHoc, dungMucNav } from "./nav";

/**
 * PS-v3 KHUNG — header V3 (server). KHÔNG đọc cờ / env: layout đọc cờ ở server rồi truyền `discEnabled`, `congThongTin` xuống bằng prop
 * (bắt buộc, như header V2: quên truyền = mục «Góc gia đình» biến mất mà không lỗi nào báo).
 * Gốc `.pub3` + `display: contents` (pub3-khung.css) để header vẫn dính (sticky) theo `.page` mà luật CSS V3 vẫn đứng dưới `.page .pub3`.
 */
export function DauTrangV3({ discEnabled, congThongTin }: { discEnabled: boolean; congThongTin: CoCongThongTin }) {
  return (
    <div className={`${LOP_PUB3} pub-bo-khung`} data-pub3-khung="dau">
      <DauTrangDao muc={dungMucNav(discEnabled, congThongTin)} khoa={dungMegaKhoaHoc()} soDienThoai={SATA_ROBO_PHONE.hien} soTho={SATA_ROBO_PHONE.tho} />
    </div>
  );
}
