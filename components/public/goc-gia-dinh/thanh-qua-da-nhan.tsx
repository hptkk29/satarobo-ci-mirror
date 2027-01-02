/**
 * ĐÃ GỠ (HF4 D3, Owner 02/12/2026): banner «Ba mẹ đã nhận quà ở trang này / Mở quà đã nhận» KHÔNG còn hiện ở đầu ba trang tính năng
 * (DISC · Sức khỏe · Tủ sách). Quà đã nhận vẫn mở được — KHÔNG thu hồi thẻ `sr_qua`/quyền đã cấp — qua khu «Quà của gia đình» ở
 * `/goc-gia-dinh` (hub + `/goc-gia-dinh/qua`), menu «Góc gia đình» và link mở lại trong email.
 *
 * Giữ export trả `null` để các trang đang ghép song song không vỡ build; nơi dùng gỡ thẻ này trong phần của mình, rồi tệp được xoá.
 */
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";

export function ThanhQuaDaNhan(_props: { nguon: NguonQua }): null {
  return null;
}
