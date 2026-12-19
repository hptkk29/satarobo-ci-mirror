/**
 * Đường tới PHIẾU NHẬN QUÀ công khai từ trong Cổng PH (HF6 W5). THUẦN.
 * PROD: cổng là host riêng `hocvien.satarobo.vn` — đường tương đối `/goc-gia-dinh/...` ở đó bị `decideRoute` viết lại thành `/portal/goc-gia-dinh/...`
 * (404) ⇒ trả URL tuyệt đối về Public Site. TEST/dev (một host, cổng ở `/portal/*`) ⇒ đường tương đối.
 */
import { HOST_PORTAL } from "@/lib/disc/rieng-tu-duong-dan";
import { DUONG_DAN_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

const HOST_PUBLIC_PROD = "satarobo.vn";

export function duongPhieuNhanQua(host: string | null | undefined, nguon: NguonQua): string {
  const h = (host ?? "").trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  return h === HOST_PORTAL ? `https://${HOST_PUBLIC_PROD}${DUONG_DAN_QUA(nguon)}` : DUONG_DAN_QUA(nguon);
}
