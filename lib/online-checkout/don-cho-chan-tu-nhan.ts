import type { Prisma, PrismaClient } from "@prisma/client";
import type { KiemDonCho } from "@/lib/elearning-online/quyen-hoc-db";

/**
 * KC-1 (Owner 29/11/2026) — ĐƠN ĐANG GIỮ CHỖ một cặp (học viên × khoá) khiến TỰ NHẬN miễn phí phải đợi. MỘT chỗ cho cả cổng ghi (dưới khoá cấp quyền) lẫn cờ hiển thị.
 * Tệp này CHỈ đọc. E-learning KHÔNG import tệp này (cầu nối một chiều, `[OCK-W3]`): `docDonGiuCho` được đưa vào `capQuyenHoc` / `tuNhanKhoaMienPhi` qua tham số `kiemDonCho`.
 *
 * «Giữ chỗ» = dòng đơn CHƯA cấp xong quyền (`PENDING` / `NEEDS_REVIEW` / `REJECTED`) của một đơn còn sống:
 *   · `PENDING_PAYMENT` chưa trả (khách đang định trả tiền cho đúng thứ này) — gỡ được: phụ huynh tự huỷ, hoặc hết thời hạn giữ cấu hình (`don-cho-qua-han.ts`);
 *   · đã thu tiền mà quyền chưa cấp xong (đang thử lại / chờ nhân viên) — không cấp miễn phí chen vào quyền khách đã trả tiền.
 * KHÔNG giữ chỗ: đơn `CANCELLED` / `REFUNDED` / `DRAFT` / đã xoá mềm. Tiền về trên đơn đã huỷ ở lại hàng chờ đối soát (`tien-ve-don-het-nhan.ts`), không cấp quyền.
 * KHÔNG lọc theo người tạo đơn: giữ chỗ theo CẶP.
 */
export type DonChanTuNhan = { orderId: string; orderCode: string; trangThaiDon: string; taoLuc: Date };

export async function docDonChanTuNhan(cli: PrismaClient | Prisma.TransactionClient, input: { studentId: string; courseId: string }): Promise<DonChanTuNhan[]> {
  const ds = await cli.orderOnlineGrant.findMany({
    where: {
      studentId: input.studentId,
      courseId: input.courseId,
      status: { in: ["PENDING", "NEEDS_REVIEW", "REJECTED"] },
      orderItem: { order: { status: { in: ["PENDING_PAYMENT", "CONFIRMED", "COMPLETED"] }, deletedAt: null } },
    },
    select: { orderItem: { select: { order: { select: { id: true, code: true, status: true, createdAt: true } } } } },
    orderBy: { createdAt: "asc" },
  });
  return ds.map((g) => ({ orderId: g.orderItem.order.id, orderCode: g.orderItem.order.code, trangThaiDon: g.orderItem.order.status, taoLuc: g.orderItem.order.createdAt }));
}

/** Cổng GHI của tự nhận miễn phí: đơn đầu tiên đang giữ chỗ cặp này (đọc trong giao dịch cấp quyền, dưới khoá cặp). */
export const docDonGiuCho: KiemDonCho = async (tx, cap) => {
  const [d] = await docDonChanTuNhan(tx, cap);
  return d ? { orderId: d.orderId, orderCode: d.orderCode } : null;
};
