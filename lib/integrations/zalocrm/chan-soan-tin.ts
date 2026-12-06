/**
 * Cổng «không gọi» ở ô soạn tin Zalo CRM (OD-04; kiểm toán W13/F7): chặn theo MÃ PHIẾU và theo SỐ. Chỉ chặn theo mã phiếu thì gõ tay
 * `/zalo-crm?compose=<số>` (không kèm `?lead=`, hoặc kèm mã một phiếu khác) là vẫn soạn được cho số đang giữ mức chưa đồng ý.
 *
 * Phần tra theo số đọc KHÔNG scope có chủ đích: lead chỉ-nhận-quà thường không có cơ sở nên người ở cơ sở không thấy qua `scopedDb` —
 * tra trong scope thì cổng vô hiệu đúng ở ca chính. Hàm chỉ trả đúng/sai, không trả dữ liệu hồ sơ nào.
 */
import "server-only";
import { xetThuaKeBac } from "@/lib/goc-gia-dinh/server/ke-thua-bac";
import { leadDuocTuChia } from "@/lib/lead/cong-tuyen-sinh";

export async function chanSoanTinZalo(p: { leadId?: string | null; compose?: string | null }): Promise<boolean> {
  if (p.leadId && !(await leadDuocTuChia(p.leadId))) return true;
  if (!p.compose) return false;
  // Số dính «#» hay chữ (QA L7-06): bộ chuẩn hoá không nhận ⇒ đọc thêm PHẦN CHỮ SỐ. Chỉ thêm đường chặn; số thường vẫn qua.
  for (const so of new Set([p.compose, p.compose.replace(/[^0-9+]/g, "")])) {
    if ((await xetThuaKeBac(so, null)).kieu === "GIU") return true;
  }
  return false;
}
