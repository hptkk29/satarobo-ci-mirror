import type { Prisma, PrismaClient } from "@prisma/client";

import { db } from "@/lib/db";
import { collectMatchKeyCandidates } from "@/lib/payments/ung-vien-ma-khop";

import { chuanHoaMemo } from "./cau-hinh-thanh-toan";
import { MANH_MA_DON_ONLINE } from "./tien-ve-don-het-nhan";

/**
 * M8 D2/D4 (Owner 28/11/2026) — «GIAO DỊCH NGÂN HÀNG NÀY CÓ PHẢI TIỀN CỦA MỘT ĐƠN ONLINE KHÔNG».
 *
 * `BankTransaction` không có cột đơn gốc và thuộc `NULL_IS_GLOBAL` ⇒ mọi kế toán cơ sở đều thấy tiền Online đang giữ. Trước bản vá, một Kế toán cơ sở có đúng một vai «Bỏ qua»
 * được nó, hoặc rót nó vào đơn offline cơ sở mình (review vòng 3 · F1, đo). Tiền thực nhận của đơn Online: không bỏ qua, không chuyển sang đơn khác bằng đường Offline.
 *
 * Nhận diện theo thứ tự rẻ → đắt, trúng MỘT là đủ:
 *  1. đã có phân bổ vào phiếu của đơn Online (`UNMATCHED` có thể đã gắn một phần — FIN-11);
 *  2. nội dung / tham chiếu mang mảnh mã đơn Online, sau khi bỏ dấu · khoảng trắng · gạch nối · phân biệt hoa thường;
 *  3. một ứng viên khớp (cùng phép tách của đường tiền vào) trùng `matchKey` của phiếu đơn Online.
 *
 * ⚠️ Đây là phép tra ĐỂ CHẶN: phải nhận client KHÔNG scope (bài học FIN-09 — tra qua `scopedDb` thì đúng thứ cần chặn bị lọc mất ⇒ cổng mở toang).
 * ⚠️ GIỚI HẠN: ngân hàng làm hỏng nội dung tới mức không còn mảnh mã nào, giao dịch chưa có phân bổ ⇒ không nhận ra (không suy từ số tài khoản nhận: tài khoản Online là một
 * `PaymentMethod` dùng chung, suy từ đó có thể khoá nhầm tiền Offline).
 */
export const CAU_CHAN_TIEN_ONLINE = "Giao dịch này là tiền của đơn Online — không bỏ qua hay chuyển sang đơn khác bằng màn đối soát Offline";

type Cli = PrismaClient | Prisma.TransactionClient;

export async function laTienCuaDonOnline(cli: Cli, bankTransactionId: string): Promise<boolean> {
  const gd = await cli.bankTransaction.findUnique({
    where: { id: bankTransactionId },
    select: { content: true, referenceCode: true, allocations: { select: { paymentRequest: { select: { order: { select: { type: true } } } } } } },
  });
  if (!gd) return false;
  if (gd.allocations.some((a) => a.paymentRequest.order.type === "ONLINE")) return true;
  if ([gd.content, gd.referenceCode].some((chuoi) => chuoi !== null && chuanHoaMemo(chuoi).includes(MANH_MA_DON_ONLINE))) return true;
  const ungVien = collectMatchKeyCandidates({ reference: gd.referenceCode ?? undefined, description: gd.content ?? undefined });
  if (ungVien.length === 0) return false;
  return (await cli.paymentRequest.findFirst({ where: { matchKey: { in: ungVien }, order: { type: "ONLINE" } }, select: { id: true } })) !== null;
}

/** CỔNG của Server Action: câu từ chối, hoặc `null` = giao dịch được xử lý như cũ. Gọi NGAY SAU phép đọc giao dịch, trước mọi phép ghi. Tự đọc `db` KHÔNG scope. */
export async function loiChanTienOnline(bankTransactionId: string): Promise<string | null> {
  return (await laTienCuaDonOnline(db, bankTransactionId)) ? CAU_CHAN_TIEN_ONLINE : null;
}
