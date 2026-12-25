/** Phần máy chủ của khối bộ quà trên /disc: chỉ bày khi đang MỜI được ít nhất một món thật (cấu hình quản trị đã áp). */
import { AN_LOI_HUA_QUA } from "@/lib/goc-gia-dinh/an-loi-hua-qua";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { CongMocLoiMoi } from "./cong-moc-loi-moi";
import { KhoiQuaLandingDisc } from "./landing-qua";

export async function KhoiQuaLandingDiscMayChu() {
  if (AN_LOI_HUA_QUA) return null; // Owner 05/12: tạm ẩn lời giới thiệu bộ quà
  const boQua = await boQuaDeMoiVaCapMoi("disc");
  return boQua ? (
    <CongMocLoiMoi cheDo="hien-som">
      <KhoiQuaLandingDisc boQua={boQua} />
    </CongMocLoiMoi>
  ) : null;
}
