/**
 * Trình duyệt báo mức dùng món quà (đếm ẩn danh). Hỏng thì bỏ qua: việc đếm không bao giờ được làm phiền người đang xem quà.
 * Cùng luật cookie với phễu (`./su-kien`): chỉ gửi khi khách đã ĐỒNG Ý cookie phân tích.
 */
import type { NguonQua } from "./hop-dong";
import type { MucDungQua } from "./muc-dung-qua";
import { docDongYPhanTich } from "./su-kien";

export function baoDungQua(nguon: NguonQua, mon: string, muc: MucDungQua): void {
  try {
    if (docDongYPhanTich(document.cookie) !== true) return;
    void fetch("/api/goc-gia-dinh/qua-su-dung", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nguon, mon, muc }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // bỏ qua
  }
}
