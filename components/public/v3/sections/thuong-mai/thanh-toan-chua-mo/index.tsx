/**
 * Khối «Thanh toán trực tuyến chưa mở» của trang THẬT /thanh-toan. KHÔNG ô nhập (không thu địa chỉ / SĐT / hoá đơn khi chưa có nơi nhận), KHÔNG QR, KHÔNG số tiền.
 * Hành động duy nhất: «Nhờ tư vấn đặt khoá» → /lien-he (không đổi hợp đồng /api/leads) hoặc quay lại giỏ.
 */
import { ThanhToanChuaMo } from "../../../gio-hang/thanh-toan-view";

export function KhoiThanhToanChuaMo({ props }: { props: { hrefTuVan: string; hrefGio?: string }; data: Readonly<Record<string, unknown>> }) {
  return <ThanhToanChuaMo hrefTuVan={props.hrefTuVan} hrefGio={props.hrefGio} />;
}
