/**
 * KHỐI «KHÁM PHÁ BỘ QUÀ TẶNG» dùng chung cho DISC · Sức khỏe · Tủ sách (Owner 02/12, P0-03/P0-04). MỘT nơi viết, ba công cụ cùng import.
 *
 *  - `bien="dai"`: khối có hình (ba hình trang trí + ảnh xem trước TĨNH của bộ quà khác) rồi nút. Đây là «Niềm vui chưa dừng lại ở đây!» đã có,
 *    nay tự nạp CSS của chính nó nên dùng ở trang nào cũng ra đúng bố cục (không còn phụ thuộc trang quà nạp hộ);
 *  - `bien="gon"`: chỉ một dòng chữ + nút. Dùng nơi chật hoặc khi không có bộ nào khác để kể tên;
 *  - [ĐẢO HF5 §3 — Owner 19/12/2026] nút «Xem các bộ quà khác» → `/goc-gia-dinh` của Public Site (cùng host, không đòi đăng nhập), ở CẢ hai biến thể.
 *    Trước đây nút vào Cổng phụ huynh: khách chưa có tài khoản gặp form đăng nhập («ra lại CRM»). KHÔNG hứa thứ chưa có: `dsKhac` là bộ quà THẬT đang bật (lấy bằng `boKhacDangBat`
 *    ở máy chủ); `dai` mà không có bộ nào ⇒ tự lùi về `gon`, không vẽ khung rỗng;
 *  - THUẦN GIAO DIỆN, không hook, không gọi mạng ⇒ nhúng được cả trong cây client (HanhTrinhDiscV2, công cụ Sức khỏe/Tủ sách).
 *    Nguồn gọi chỉ để LOẠI bộ quà của chính công cụ đó khỏi danh sách (đã có phiếu nhận riêng) và gắn `data-nguon` cho kiểm thử.
 */
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { NiemVuiTiepTheo, NutXemBoQuaKhac, type BoKhac } from "./niem-vui-tiep-theo";
import { LOP_GGD2 } from "./v2/phong";
import "@/app/(public)/pub-design/ggd-khoi-qua.css";

export type KhoiKhamPhaQuaProps = {
  /** `dai` có hình · `gon` chỉ nút. Mặc định `dai`. */
  bien?: "dai" | "gon";
  /** Công cụ đang đứng: bộ quà của chính nó không nằm trong danh sách. */
  nguon: NguonQua;
  /** Bộ quà THẬT đang bật ở tính năng khác. Thiếu/rỗng ⇒ khối `dai` lùi về `gon`. */
  dsKhac?: readonly BoKhac[];
};

export function KhoiKhamPhaQua({ bien = "dai", nguon, dsKhac = [] }: KhoiKhamPhaQuaProps) {
  const ds = dsKhac.filter((b) => b.nguon !== nguon);
  if (bien === "dai" && ds.length > 0) {
    return (
      <div className="ggd-kp-vo" data-testid="khoi-kham-pha-qua" data-bien="dai" data-nguon={nguon}>
        <NiemVuiTiepTheo dsKhac={ds} />
      </div>
    );
  }
  return (
    <section className={`ggd-kp-gon ${LOP_GGD2}`} aria-label="Bộ quà tặng của Sata Robo" data-testid="khoi-kham-pha-qua" data-bien="gon" data-nguon={nguon}>
      <p className="g2-body">Góc gia đình Sata Robo có các bộ quà dành cho cả nhà.</p>
      <NutXemBoQuaKhac />
    </section>
  );
}
