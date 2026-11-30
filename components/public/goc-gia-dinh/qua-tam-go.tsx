/**
 * Quản trị đã GỠ món (thu hồi / an toàn): nói rõ thay vì 404 trơ. Không mở nội dung nào, không phiếu, không lời mời mua.
 * Không hứa món sẽ trở lại và không đoán lý do gỡ.
 */
import Link from "next/link";
import { DUONG_DAN_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

const TRANG_TINH_NANG: Readonly<Record<NguonQua, { duong: string; nhan: string }>> = {
  disc: { duong: "/disc", nhan: "Về trang Khám phá DISC" },
  "suc-khoe": { duong: "/suc-khoe", nhan: "Về trang Sức khỏe cả nhà" },
  "tu-sach": { duong: "/tu-sach", nhan: "Về trang Tủ sách gia đình" },
};

export type QuaTamGoProps = {
  nguon: NguonQua;
  tenBo: string;
  /** Có ⇒ chỉ MỘT món bị gỡ; không ⇒ cả bộ. */
  tenMon: string | null;
  /** Bộ còn món khác mở được cho người này. */
  conMonKhac: boolean;
  daNhan: boolean;
};

export function QuaTamGo({ nguon, tenBo, tenMon, conMonKhac, daNhan }: QuaTamGoProps) {
  return (
    <section className="wrap ggd-qua">
      <p className="mono label">
        <b>Quà tặng</b> · {tenBo}
      </p>
      <h1>{tenMon ? "Món quà này đang tạm gỡ" : "Bộ quà này đang tạm gỡ"}</h1>
      <p className="ggd-qua-mota">
        {tenMon ? `Sata Robo đang tạm ngừng mở món «${tenMon}».` : "Sata Robo đang tạm ngừng mở tất cả các món trong bộ này."}
        {daNhan ? " Anh chị không cần để lại thông tin lần nữa." : ""}
      </p>
      <p>
        {conMonKhac ? (
          <Link className="btn btn-acc" href={DUONG_DAN_QUA(nguon)} prefetch={false}>
            Xem các món còn mở được
          </Link>
        ) : null}{" "}
        <Link className="btn btn-line" href={TRANG_TINH_NANG[nguon].duong}>
          {TRANG_TINH_NANG[nguon].nhan}
        </Link>
      </p>
    </section>
  );
}
