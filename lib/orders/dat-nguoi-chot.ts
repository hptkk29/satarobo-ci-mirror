import type { Prisma } from "@prisma/client";
import { writeAudit } from "@/lib/audit/audit-log";

// lib/orders/dat-nguoi-chot.ts — màn «Chuyển đổi đơn» điền NGƯỜI CHỐT (`Lead.convertedById`) = SALE PHỤ TRÁCH lead [Owner 11/12/2026].
//
// VÌ SAO: hoa hồng tầng SALE (engine mới `LEAD_CONVERTED_BY`, engine cũ `nguoiHuong`) đọc `Lead.convertedById`. Màn hợp nhất `/orders/[id]/chuyen-doi` (PRC-10) thay `/leads/[id]/convert`
// nhưng KHÔNG ghi cột này ⇒ mọi lead chuyển đổi bằng màn mới có `convertedById = NULL` ⇒ Sale 4% TREO (`LEAD_THIEU_NGUOI`). Đo prod 11/12: 19 lead chuyển đổi từ 18/10 đều trống.
//
// LUẬT (Owner chốt 11/12/2026 — «Sale phụ trách lead», cùng nguồn với `Enrollment.saleId`, KHÔNG phải người bấm):
//   · người chốt = `Lead.assignedToId` (chính là `duLieu.saleId` của màn chuyển đổi). Admin/QLCS bấm hộ KHÔNG bị nhận nhầm 4%.
//   · CHỈ ĐIỀN Ô TRỐNG: `updateMany` có điều kiện `convertedById = NULL` ⇒ không bao giờ đè người chốt đã có (lead chốt bằng `convertLead`, hoặc đã sửa tay) và chạy lại không đổi gì.
//   · Không có lead hoặc lead chưa có Sale phụ trách ⇒ KHÔNG làm gì (không đoán, không lùi về người bấm).
//   · KHÔNG đụng `convertedAt`/`status`: các cổng phễu và đếm «đã chốt» đọc `convertedAt`; đổi nó là quyết định khác (chưa được duyệt).
//   · Ghi dòng AuditLog riêng (`SET_CONVERTED_BY`) — chỉ khi THỰC SỰ điền.
// Chạy TRONG transaction của `ghiChuyenDoi` (cùng `tx`, KHÔNG scope).

type Tx = Prisma.TransactionClient;

export const MA_LY_DO_NGUOI_CHOT_THEO_SALE = "CHUYEN_DOI_DON_SALE_PHU_TRACH" as const;

export async function datNguoiChotTheoSalePhuTrach(
  tx: Tx,
  p: { leadId: string | null; saleId: string | null; orderId: string; maDon: string; actor: { id: string | null; name: string } },
): Promise<{ daDien: boolean }> {
  if (!p.leadId || !p.saleId) return { daDien: false };
  const dien = await tx.lead.updateMany({
    where: { id: p.leadId, convertedById: null, deletedAt: null },
    data: { convertedById: p.saleId },
  });
  if (dien.count === 0) return { daDien: false };
  await writeAudit({
    tx,
    actor: p.actor,
    module: "orders",
    entityType: "Lead",
    entityId: p.leadId,
    action: "SET_CONVERTED_BY",
    oldValues: { convertedById: null },
    newValues: { convertedById: p.saleId, reasonCode: MA_LY_DO_NGUOI_CHOT_THEO_SALE, orderId: p.orderId, maDon: p.maDon },
  });
  return { daDien: true };
}
