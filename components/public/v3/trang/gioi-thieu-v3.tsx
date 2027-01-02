import "@/components/public/nap-token-v3";
import { docGioiThieuCoSo } from "@/lib/public-site/bindings/gioi-thieu";
import { DungTrang } from "../dung-trang";
import { trangGioiThieu } from "./gioi-thieu";

/**
 * Thân V3 của `/ve-chung-toi` — `page.tsx` gọi khi `daChuyenV3("ve-chung-toi", danhSachRouteV3())`. JSON-LD (AboutPage + breadcrumb), metadata, canonical nằm ở `page.tsx` và
 * được phát ở CẢ HAI nhánh (không nhân đôi, không đổi). Binding là dữ liệu tĩnh của `lib/locations` ⇒ không có đường lỗi.
 */
export async function VeChungToiV3() {
  return <DungTrang trang={trangGioiThieu} nap={{ "gioi-thieu.co-so": () => docGioiThieuCoSo() }} />;
}
