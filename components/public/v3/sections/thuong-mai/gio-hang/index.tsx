/**
 * Khối Giỏ hàng: đưa BẢNG GIÁ (đọc từ danh sách khoá online công khai ở server) cho thành phần client ghép với giỏ trong trình duyệt.
 * Không đọc cờ, không phiên, không tính tiền.
 */
import type { KetQua } from "@/lib/public-site/bindings/khoa-online";
import { GioHangTrenMay } from "../../../gio-hang/gio-hang-tren-may";
import type { MucBangGia } from "../../../gio-hang/gio";

export function KhoiGioHang({ props, data }: { props: { coThanhToan: boolean; hrefThanhToan: string; hrefTuVan: string }; data: Readonly<Record<string, unknown>> }) {
  const kq = data["thuong-mai.bang-gia"] as KetQua<MucBangGia[]> | undefined;
  const bang = kq?.trangThai === "ok" ? kq.du : [];
  return <GioHangTrenMay bangGia={bang} loiBangGia={!kq || kq.trangThai !== "ok"} hanhDongChinh={props.coThanhToan ? { nhan: "Tiến hành thanh toán", href: props.hrefThanhToan } : { nhan: "Nhờ tư vấn đặt khoá", href: props.hrefTuVan }} />;
}
