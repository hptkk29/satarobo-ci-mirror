/**
 * L5-B T1 — MÁY CHỦ: phát dấu «PH đủ điều kiện nhận thư kết quả thật» cho giao diện (xem `ph-nhan-ket-qua-tin-hieu.tsx`). Chỉ dùng trong layout `force-dynamic` của /suc-khoe.
 * Không đủ điều kiện / khách / lỗi ⇒ `null` ⇒ giao diện KHÔNG gửi đáp án và số đo của trẻ. Không đưa dữ liệu người dùng nào xuống client.
 */
import { phDuDieuKienNhanKetQua } from "@/lib/goc-gia-dinh/server/thu-ket-qua-that";
import { DanhDauPhNhanDuocKetQua } from "./ph-nhan-ket-qua-tin-hieu";

export async function DanhDauPhNhanKetQuaGocGiaDinh() {
  const du = await phDuDieuKienNhanKetQua().catch(() => false);
  return du ? <DanhDauPhNhanDuocKetQua /> : null;
}
