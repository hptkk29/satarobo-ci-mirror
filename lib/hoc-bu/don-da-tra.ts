// lib/hoc-bu/don-da-tra.ts — đơn nào được tính vào lượt học bù. Thuần.
//
// Chủ dự án chốt 19/12/2026: "không có hình thức trả góp ở đây, nên chỉ cộng những học phần đã được thanh toán vào lượt bù".
// Đơn đã thanh toán = đơn đã xác nhận (`CONFIRMED`) hoặc đã hoàn tất (`COMPLETED`). Đơn chờ thanh toán KHÔNG tính.
// Đừng mượn `locDonNhanTien()` cho việc này: bộ lọc đó trả lời "đơn còn NHẬN được tiền không", nên cố ý giữ cả đơn chưa trả.
import type { OrderStatus, Prisma } from "@prisma/client";

export const TRANG_THAI_DON_DA_TRA = ["CONFIRMED", "COMPLETED"] as const satisfies readonly OrderStatus[];

export function locDonDaTra(): Prisma.OrderWhereInput {
  return { deletedAt: null, status: { in: [...TRANG_THAI_DON_DA_TRA] } };
}

export function locDonChuaTra(): Prisma.OrderWhereInput {
  return { OR: [{ status: { notIn: [...TRANG_THAI_DON_DA_TRA] } }, { deletedAt: { not: null } }] };
}
