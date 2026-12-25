import "server-only";
/**
 * Đặt đơn khoá E-learning ONLINE từ site công khai (Owner 13/12/2026: khách vãng lai mua được; tiền vào tài khoản HỘI SỞ).
 *
 * Một giao dịch: tạo `Order` (`type = ONLINE_COURSE`, `PENDING_PAYMENT`, cơ sở = Hội sở, phương thức = chuyển khoản của Hội sở) +
 * các dòng `ONLINE_COURSE` (giá do MÁY CHỦ tính) + đúng một phiếu "thu toàn đơn" (`ensureFullOrderRequest` — sinh `matchKey` cho
 * nhánh đối khớp (a) của webhook SePay). KHÔNG tạo học viên / tài khoản ở bước này: khách bỏ đơn thì không để lại học viên rác —
 * việc đó làm khi tiền về đủ (`hoan-tat.ts`).
 *
 * Bấm lại (cùng SĐT + cùng bé + cùng tập khoá, đơn còn chờ trả trong 24 giờ) ⇒ trả lại ĐƠN CŨ, không đẻ đơn và mã QR thứ hai.
 */
import type { Prisma, PrismaClient } from "@prisma/client";
import { generateOrderCode, withUniqueRetry } from "@/lib/orders/code";
import { ensureFullOrderRequest } from "@/lib/payments/payment-request";
import { chuanTen, lapDongDon, type DatDonVao } from "./lap-don";

/**
 * Cơ sở nhận tiền + xuất hoá đơn cho khoá online — Owner chốt 13/12/2026: «Tài khoản Hội sở», hoá đơn theo pháp nhân Sata Robo.
 * Tra theo `Center.code` (không theo slug id). Đổi cơ sở nhận tiền = đổi hằng này + đối chiếu phương thức chuyển khoản của cơ sở mới.
 */
export const MA_CO_SO_BAN_ONLINE = "HO";

/** Đơn còn chờ trả trong khoảng này thì bấm lại trả về đơn cũ. */
const GIU_DON_CHO_MS = 24 * 3600 * 1000;

type Db = PrismaClient | Prisma.TransactionClient;

export type KetQuaDatDon =
  | { ok: true; orderId: string; maDon: string; donCu: boolean }
  | { ok: false; thongBao: string };

/** `email` nằm ở ĐÂY, KHÔNG ở `Order.customerEmail` — xem chú thích tại chỗ tạo đơn. */
export type MetaDongOnline = { kenh: "PUBLIC_ONLINE"; slug: string; tenCon: string; lopCon: number | null; email: string | null };

/** Đọc cơ sở + phương thức chuyển khoản DUY NHẤT đang bật của cơ sở bán online. Thiếu / mơ hồ ⇒ null (không đoán tài khoản nhận tiền). */
export async function docNoiNhanTien(db: Db): Promise<{ centerId: string; paymentMethodId: string } | null> {
  const cs = await db.center.findFirst({ where: { code: MA_CO_SO_BAN_ONLINE }, select: { id: true } });
  if (!cs) return null;
  const pt = await db.paymentMethod.findMany({ where: { centerId: cs.id, type: "BANK_TRANSFER", isActive: true }, select: { id: true }, take: 2 });
  if (pt.length !== 1) return null;
  return { centerId: cs.id, paymentMethodId: pt[0]!.id };
}

export async function datDonKhoaOnline(db: PrismaClient, vao: DatDonVao, now: Date): Promise<KetQuaDatDon> {
  const khoa = await db.onlCourse.findMany({
    where: { slug: { in: [...new Set(vao.khoa.map((s) => s.trim().toLowerCase()))] } },
    select: { id: true, slug: true, name: true, salePrice: true, saleStatus: true, saleOpensAt: true, publishedVersionId: true, deletedAt: true },
  });
  const lap = lapDongDon(vao.khoa, khoa, now);
  if (!lap.ok) return { ok: false, thongBao: lap.thongBao };

  const noi = await docNoiNhanTien(db);
  if (!noi) return { ok: false, thongBao: "Thanh toán trực tuyến đang tạm dừng — vui lòng liên hệ Sata Robo để được hỗ trợ" };

  // ── Bấm lại ⇒ đơn cũ ──
  const tapKhoa = lap.dong.map((d) => d.onlCourseId).sort().join(",");
  const cu = await db.order.findMany({
    where: { type: "ONLINE_COURSE", status: "PENDING_PAYMENT", deletedAt: null, customerPhone: vao.sdt, createdAt: { gt: new Date(now.getTime() - GIU_DON_CHO_MS) } },
    select: { id: true, code: true, totalAmount: true, items: { select: { onlCourseId: true, metadata: true } } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  for (const o of cu) {
    const cungKhoa = o.items.map((i) => i.onlCourseId ?? "").sort().join(",") === tapKhoa;
    const tenCon = (o.items[0]?.metadata as Partial<MetaDongOnline> | null)?.tenCon ?? "";
    if (cungKhoa && chuanTen(tenCon) === chuanTen(vao.tenCon) && o.totalAmount === lap.tong) {
      // Thông tin HOÁ ĐƠN theo lần gõ MỚI NHẤT (14/12/2026): đơn chờ đặt trước bản có ô địa chỉ không có địa chỉ, khách bấm lại có thể đã sửa — để nguyên
      // là tờ hoá đơn thiếu / sai địa chỉ. Chỉ khi đơn VẪN chờ thanh toán (đã thu thì thông tin người mua thuộc khâu kế toán, không ghi đè từ form công khai).
      await db.order.updateMany({ where: { id: o.id, status: "PENDING_PAYMENT" }, data: { customerAddress: vao.diaChi, invoiceEmail: vao.email } });
      return { ok: true, orderId: o.id, maDon: o.code, donCu: true };
    }
  }

  return db.$transaction(async (tx) => {
    const order = await withUniqueRetry(async () =>
      tx.order.create({
        data: {
          code: await generateOrderCode(tx, now),
          type: "ONLINE_COURSE",
          status: "PENDING_PAYMENT",
          customerName: vao.tenPhuHuynh,
          customerPhone: vao.sdt,
          // KHÔNG ghi `customerEmail`: mọi đường tiền gọi `ensureParentAccountForOrder` khi đơn thu đủ, hàm đó khớp user theo SĐT HOẶC email
          // và GHI SĐT của đơn vào user khớp theo email nếu user chưa có SĐT. Đơn này do KHÁCH VÃNG LAI gõ ⇒ gõ email người khác + SĐT mình
          // là chiếm được tên đăng nhập của người ta. Email người mua đi vào `invoiceEmail` (dưới) — cột của HOÁ ĐƠN, không đường cấp tài khoản nào đọc.
          customerEmail: null,
          // Hoá đơn điện tử theo pháp nhân Hội sở (chủ dự án 13/12/2026): người mua TỰ khai địa chỉ + email cho chính tờ hoá đơn này, nên đây là «đã khai cho
          // hoá đơn» thật (`daKhaiHoaDon`), không phải sao chép sẵn. `invoiceEmail` chỉ hoá đơn đọc (`nguoiMuaChoDon` → `emailNhan`); lưới [BKO-W1] ghim
          // rằng `ensureParentAccountForOrder` không đọc nó.
          customerAddress: vao.diaChi,
          invoiceEmail: vao.email,
          centerId: noi.centerId,
          paymentMethodId: noi.paymentMethodId,
          subtotal: lap.tong,
          discountAmount: 0,
          totalAmount: lap.tong,
          internalNote: `Khoá online mua trên satarobo.vn — học viên: ${vao.tenCon}${vao.lopCon ? ` (lớp ${vao.lopCon})` : ""}`,
          items: {
            create: lap.dong.map((d) => ({
              type: "ONLINE_COURSE" as const,
              onlCourseId: d.onlCourseId,
              itemName: d.ten,
              itemDescription: `Khoá online — học viên ${vao.tenCon}`,
              quantity: 1,
              unitPrice: d.donGia,
              totalPrice: d.donGia,
              metadata: { kenh: "PUBLIC_ONLINE", slug: d.slug, tenCon: vao.tenCon, lopCon: vao.lopCon, email: vao.email } satisfies MetaDongOnline,
            })),
          },
        },
        select: { id: true, code: true, totalAmount: true, centerId: true },
      }),
    );
    const phieu = await ensureFullOrderRequest(tx, order);
    if (!phieu) throw new Error(`Đơn online ${order.code} không sinh được phiếu thu`);
    return { ok: true as const, orderId: order.id, maDon: order.code, donCu: false };
  });
}
