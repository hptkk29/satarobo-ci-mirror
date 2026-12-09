/**
 * CỔNG «KHÔNG GỌI» phần máy chủ (Góc gia đình V2): lead chỉ xin quà (chưa tích tư vấn) không được tự chia Sale / báo Sale.
 * Luật THUẦN ở `lib/goc-gia-dinh/hop-dong.ts` (`duocVaoTuyenSinh`); đây chỉ là câu đọc bậc đã LƯU trên lead.
 * Quyết theo DỮ LIỆU chứ không theo cờ: lead thường mang NULL ⇒ hành vi cũ giữ nguyên; tắt cờ lại cũng không đẩy lead quà sang Sale.
 */
import { db } from "@/lib/db";
import { duocVaoTuyenSinh } from "@/lib/goc-gia-dinh/hop-dong";

import { LY_DO_CHUA_VAO_TUYEN_SINH } from "./ly-do-chua-tuyen-sinh";

export { LY_DO_CHUA_VAO_TUYEN_SINH };

/** Không thấy lead ⇒ `true`: để nơi gọi tự xử «lead không tồn tại» như trước. */
export async function leadDuocTuChia(leadId: string): Promise<boolean> {
  const lead = await db.lead.findUnique({ where: { id: leadId }, select: { familyConsentStage: true } });
  return duocVaoTuyenSinh(lead?.familyConsentStage);
}
