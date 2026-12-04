import { writeAudit } from "@/lib/audit/audit-log";
import { db } from "@/lib/db";

/**
 * M8 D4 (Owner 28/11/2026) — «AUDIT» của một khoản tiền Online PHẢI GIỮ (về sau khi huỷ / hoàn, hoặc về sai tài khoản nhận). `BankTransaction` không có cột đơn gốc,
 * `unmatchedNote` là chữ cho người đọc và `IntegrationLog` là nhật ký kỹ thuật ⇒ đây là dấu bền duy nhất nối giao dịch ↔ đơn gốc trong sổ kiểm toán.
 *
 *  · MỘT dòng cho mỗi giao dịch, ghi lúc giữ lần đầu (cổng gửi lại không thêm dòng). Hai bản webhook chạy song song tuyệt đối vẫn có thể ra hai dòng giống nhau — chấp nhận, nhật ký không mang tiền.
 *  · CHỈ id / mã / số tiền / lý do. KHÔNG nội dung chuyển khoản, số tài khoản, số điện thoại (nội dung CK mang tên con / SĐT phụ huynh); các trường đó đã nằm ở chính `BankTransaction`.
 *  · KHÔNG BAO GIỜ ném: đây là đường webhook ngân hàng — hỏng nhật ký không được làm cổng thanh toán gửi lại giao dịch đã ghi sổ.
 */
export const HANH_DONG_GIU_TIEN_ONLINE = "ONLINE_TIEN_GIU_LAI";

export async function ghiNhatKyGiuTienOnline(p: {
  bankTransactionId: string;
  lyDo: "DON_HET_NHAN_TIEN" | "SAI_TAI_KHOAN_NHAN";
  orderId: string;
  orderCode: string;
  soTien: number;
  provider: string;
  providerTxnId: string;
}): Promise<void> {
  const { bankTransactionId, ...giaTri } = p;
  try {
    const daCo = await db.auditLog.findFirst({ where: { entityType: "BankTransaction", entityId: bankTransactionId, action: HANH_DONG_GIU_TIEN_ONLINE }, select: { id: true } });
    if (daCo) return;
    await writeAudit({ actor: { id: null, name: "Hệ thống (webhook ngân hàng)" }, module: "finance", entityType: "BankTransaction", entityId: bankTransactionId, action: HANH_DONG_GIU_TIEN_ONLINE, newValues: giaTri, changedFields: [], orgUnitId: null });
  } catch (err) {
    console.error(`[tien-online-giu] không ghi được nhật ký giữ tiền cho giao dịch ${bankTransactionId}:`, err);
  }
}
