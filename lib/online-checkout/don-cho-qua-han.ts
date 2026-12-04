import type { Prisma, PrismaClient } from "@prisma/client";

import { khoaDonTrongTx } from "@/lib/finance/ghi-tien-don";
import { getSetting } from "@/lib/settings/service";

import { docDonChanTuNhan, type DonChanTuNhan } from "./don-cho-chan-tu-nhan";
import { huyDonOnlineSachTrongTx } from "./phu-huynh";

/**
 * KC-1 mục 4 (Owner 29/11/2026) — THỜI HẠN GIỮ của đơn khoá Online CHỜ THANH TOÁN: đơn bỏ dở không được chặn học viên nhận khoá miễn phí vô thời hạn.
 *
 *  · Cấu hình `onlineOrder.pendingHoldHours` (giờ, tính từ lúc ĐẶT ĐƠN). **0 = TẮT (mặc định)**: hệ thống không tự huỷ đơn nào; chỗ giữ vẫn gỡ được vì phụ huynh tự huỷ đơn chưa trả tiền.
 *    72 giờ là giá trị ĐỀ XUẤT. Owner 30/11/2026: CHƯA bật tự huỷ khi chưa có quy trình đối soát tiền đến muộn an toàn (`docs/mobile-integration/DOI-SOAT-TIEN-MUON-MOB26.md`).
 *    ⚠️ Tiền chuyển khoản SAI NỘI DUNG (không mang mã đơn) KHÔNG được `lyDoKhongTuHuy` nhìn thấy ⇒ đơn vẫn bị tự huỷ khi đã bật.
 *  · Huỷ bằng ĐÚNG đường huỷ của phụ huynh (`huyDonOnlineSachTrongTx`: đơn → CANCELLED, phiếu thu → VOID, trả lượt mã, nhả giữ kho, lịch sử + nhật ký). KHÔNG xoá đơn, dòng đơn, phiếu, lịch sử.
 *  · CHỈ đơn CÓ DÒNG KHOÁ chưa cấp (thứ đang giữ chỗ cặp học viên × khoá). Đơn chỉ có học cụ không thuộc mục này — không tự huỷ.
 *  · CHỈ huỷ đơn SẠCH TIỀN, xét lại DƯỚI KHOÁ ĐƠN (cùng khoá với tiền vào). Có bất kỳ dấu hiệu nào ở `LyDoKhongTuHuy` ⇒ để nguyên cho người xử lý.
 *  · Tiền về SAU khi huỷ đi đường có sẵn (`tien-ve-don-het-nhan.ts`): giao dịch ở nguyên hàng chờ đối soát kèm ghi chú, không phân bổ, không cấp quyền, không tự hoàn.
 *  · Hai chỗ gọi: lúc tự nhận miễn phí (gỡ ngay chỗ giữ đã quá hạn, KHÔNG phụ thuộc cron) và cron `online-don-qua-han` (dọn đơn bỏ dở; chưa được lên lịch ở môi trường nào).
 */

type Db = PrismaClient;
type Cli = PrismaClient | Prisma.TransactionClient;

/** Giá trị ĐỀ XUẤT khi được phép bật — KHÔNG phải giá trị đang chạy (mặc định của tham số vẫn là 0 = TẮT; lưới `[KC1-B-*]`). */
export const DE_XUAT_GIO_GIU_DON_CHO = 72;

export async function docSoGioGiuDonCho(): Promise<number> {
  return getSetting("onlineOrder.pendingHoldHours");
}

/** THUẦN. `soGio <= 0` ⇒ tắt: không đơn nào được coi là quá hạn. */
export const daHetThoiHanGiu = (taoLuc: Date, now: Date, soGio: number): boolean => soGio > 0 && now.getTime() - taoLuc.getTime() >= soGio * 3_600_000;

export type LyDoKhongTuHuy =
  | "DA_CAP_QUYEN"
  | "CO_THAM_CHIEU_CHUYEN_KHOAN"
  | "CO_KHOAN_THU"
  | "CO_PHAN_BO_TIEN"
  | "PHIEU_THU_DA_NHAN_TIEN"
  | "CO_PHIEU_GOP"
  | "CO_GIAO_DICH_NGAN_HANG";

/** Vì sao đơn này KHÔNG được tự huỷ (null = sạch). CHẶT hơn cổng huỷ của phụ huynh: mọi dấu vết tiền / chuyển khoản / chờ đối soát, ở bất kỳ trạng thái nào. */
export async function lyDoKhongTuHuy(cli: Cli, orderId: string): Promise<LyDoKhongTuHuy | null> {
  const don = await cli.order.findUnique({ where: { id: orderId }, select: { bankReference: true, gatewayTxnId: true, paidAt: true, paymentRequests: { select: { id: true, matchKey: true, status: true } } } });
  if (!don) return null;
  if ((await cli.orderOnlineGrant.count({ where: { orderId, status: "GRANTED" } })) > 0) return "DA_CAP_QUYEN";
  if (don.bankReference || don.gatewayTxnId || don.paidAt) return "CO_THAM_CHIEU_CHUYEN_KHOAN";
  if ((await cli.payment.count({ where: { orderId } })) > 0) return "CO_KHOAN_THU";
  const idPhieu = don.paymentRequests.map((p) => p.id);
  if (idPhieu.length > 0 && (await cli.paymentAllocation.count({ where: { paymentRequestId: { in: idPhieu } } })) > 0) return "CO_PHAN_BO_TIEN";
  if (don.paymentRequests.some((p) => p.status === "PAID" || p.status === "PARTIAL")) return "PHIEU_THU_DA_NHAN_TIEN";
  if ((await cli.paymentBill.count({ where: { orderId } })) > 0) return "CO_PHIEU_GOP";
  // Tiền đã về mà chưa rót được (chuyển sai số, đang chờ đối soát, kế toán đã bỏ qua…): nội dung/tham chiếu mang mã khớp của đơn. So CHỨA — rộng hơn phép khớp của đường tiền vào.
  const maKhop = don.paymentRequests.map((p) => p.matchKey).filter((x): x is string => !!x);
  if (maKhop.length > 0) {
    const co = await cli.bankTransaction.findFirst({
      where: { OR: maKhop.flatMap((m) => [{ content: { contains: m, mode: "insensitive" as const } }, { referenceCode: { contains: m, mode: "insensitive" as const } }]) },
      select: { id: true },
    });
    if (co) return "CO_GIAO_DICH_NGAN_HANG";
  }
  return null;
}

export type KetQuaHuyQuaHan =
  | { ok: true; orderId: string }
  | { ok: false; ma: "CHUA_CAU_HINH" | "KHONG_TIM_THAY" | "SAI_TRANG_THAI" | "KHONG_CO_DONG_KHOA" | "CHUA_HET_HAN" | LyDoKhongTuHuy };

/** Đơn «giữ chỗ khoá»: còn ít nhất một dòng khoá Online CHƯA cấp quyền. MỘT vị từ cho cả lượt quét lẫn lượt huỷ. */
const CO_DONG_KHOA_CHUA_CAP = { onlineGrant: { is: { status: { not: "GRANTED" as const } } } };

/** Huỷ MỘT đơn đã hết thời hạn giữ. Mọi cổng xét dưới khoá đơn, trước phép ghi đầu tiên. `now`, `soGioGiu` BẮT BUỘC (không mặc định cho một phép huỷ). */
export async function huyDonOnlineQuaHan(db: Db, input: { orderId: string; now: Date; soGioGiu: number }): Promise<KetQuaHuyQuaHan> {
  if (!(input.soGioGiu > 0)) return { ok: false, ma: "CHUA_CAU_HINH" };
  return db.$transaction(async (tx): Promise<KetQuaHuyQuaHan> => {
    await khoaDonTrongTx(tx, input.orderId); // câu ĐẦU: cùng khoá với tiền vào, hoàn tiền, đổi trạng thái đơn
    const don = await tx.order.findFirst({ where: { id: input.orderId, type: "ONLINE", deletedAt: null }, select: { id: true, code: true, status: true, createdAt: true } });
    if (!don) return { ok: false, ma: "KHONG_TIM_THAY" };
    if (don.status !== "PENDING_PAYMENT") return { ok: false, ma: "SAI_TRANG_THAI" };
    if ((await tx.orderItem.count({ where: { orderId: don.id, ...CO_DONG_KHOA_CHUA_CAP } })) === 0) return { ok: false, ma: "KHONG_CO_DONG_KHOA" };
    if (!daHetThoiHanGiu(don.createdAt, input.now, input.soGioGiu)) return { ok: false, ma: "CHUA_HET_HAN" };
    const lyDo = await lyDoKhongTuHuy(tx, don.id);
    if (lyDo) return { ok: false, ma: lyDo };
    const r = await huyDonOnlineSachTrongTx(tx, don, { userId: null, ten: "Hệ thống (hết thời hạn giữ đơn)", lyDo: `Đơn khoá online chưa thanh toán quá ${input.soGioGiu} giờ — hết thời hạn giữ`, lyDoNhaKho: "Hết thời hạn giữ đơn" }, input.now);
    if (!r.ok) return { ok: false, ma: r.ma === "DA_CAP_QUYEN" ? "DA_CAP_QUYEN" : r.ma === "DA_CO_TIEN" ? "CO_KHOAN_THU" : "SAI_TRANG_THAI" };
    return { ok: true, orderId: don.id };
  });
}

/**
 * Đơn đang giữ chỗ cặp (học viên × khoá): `chan` = đơn CÒN giữ (chưa hết hạn / có dấu tiền / đã thu mà chưa cấp xong); `goDuoc` = đơn đã hết hạn và sạch, hệ thống được huỷ.
 * CHỈ ĐỌC — cờ hiển thị và cổng tự nhận cùng hỏi hàm này. Cổng GHI thật vẫn là `docDonChanTuNhan` dưới khoá cặp (trong `capQuyenHoc`).
 */
export async function xetDonGiuCho(db: Db, input: { studentId: string; courseId: string; now: Date; soGioGiu: number }): Promise<{ chan: DonChanTuNhan | null; goDuoc: DonChanTuNhan[] }> {
  const goDuoc: DonChanTuNhan[] = [];
  for (const d of await docDonChanTuNhan(db, input)) {
    const duoc = d.trangThaiDon === "PENDING_PAYMENT" && daHetThoiHanGiu(d.taoLuc, input.now, input.soGioGiu) && (await lyDoKhongTuHuy(db, d.orderId)) === null;
    if (!duoc) return { chan: d, goDuoc: [] };
    goDuoc.push(d);
  }
  return { chan: null, goDuoc };
}

/** Gỡ các chỗ giữ ĐÃ HẾT HẠN của một cặp, ngay trước khi cấp quyền miễn phí. Còn một đơn không gỡ được ⇒ không huỷ đơn nào (huỷ cũng không nhận được). */
export async function goDonGiuChoDaHetHan(db: Db, input: { studentId: string; courseId: string; now: Date; soGioGiu: number }): Promise<{ daHuy: string[]; chan: DonChanTuNhan | null }> {
  const x = await xetDonGiuCho(db, input);
  if (x.chan) return { daHuy: [], chan: x.chan };
  const daHuy: string[] = [];
  for (const d of x.goDuoc) {
    const r = await huyDonOnlineQuaHan(db, { orderId: d.orderId, now: input.now, soGioGiu: input.soGioGiu });
    if (r.ok) daHuy.push(r.orderId);
  }
  return { daHuy, chan: null };
}

export type BaoCaoQuetDonQuaHan = { bat: boolean; xet: number; daHuy: number; giuLai: Partial<Record<string, number>> };

const CO_LO = 100;
const TRAN_XET_MOI_LUOT = 2000;

/** Quét đơn bỏ dở đã quá hạn. Idempotent. Đi theo con trỏ để đơn «giữ lại vì có dấu tiền» ở đầu hàng không bịt mất đơn phía sau. */
export async function quetDonOnlineQuaHan(db: Db, input: { now: Date; soGioGiu: number; gioiHan: number }): Promise<BaoCaoQuetDonQuaHan> {
  const kq: BaoCaoQuetDonQuaHan = { bat: input.soGioGiu > 0, xet: 0, daHuy: 0, giuLai: {} };
  if (!kq.bat) return kq;
  const truoc = new Date(input.now.getTime() - input.soGioGiu * 3_600_000);
  let sau: string | undefined;
  while (kq.daHuy < input.gioiHan && kq.xet < TRAN_XET_MOI_LUOT) {
    const lo: { id: string }[] = await db.order.findMany({
      where: { type: "ONLINE", status: "PENDING_PAYMENT", deletedAt: null, createdAt: { lte: truoc }, items: { some: CO_DONG_KHOA_CHUA_CAP } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      ...(sau ? { cursor: { id: sau }, skip: 1 } : {}),
      take: CO_LO,
      select: { id: true },
    });
    if (lo.length === 0) break;
    // Con trỏ phải trỏ một dòng CÒN trong tập lọc: đơn vừa huỷ rời tập, nên neo vào đơn cuối cùng được GIỮ LẠI.
    let neoMoi = sau;
    for (const d of lo) {
      if (kq.daHuy >= input.gioiHan) break;
      kq.xet++;
      // Một đơn ném (lỗi hạ tầng / dữ liệu lạ) KHÔNG được làm hỏng cả lượt quét: lượt sau sẽ lại vấp đúng đơn đó ở đầu hàng.
      const r = await huyDonOnlineQuaHan(db, { orderId: d.id, now: input.now, soGioGiu: input.soGioGiu }).catch((e: unknown) => {
        console.error(`[online-don-qua-han] đơn ${d.id}: lỗi khi huỷ`, e);
        return { ok: false as const, ma: "LOI_HA_TANG" as const };
      });
      if (r.ok) kq.daHuy++;
      else {
        kq.giuLai[r.ma] = (kq.giuLai[r.ma] ?? 0) + 1;
        neoMoi = d.id;
      }
    }
    if (lo.length < CO_LO) break;
    sau = neoMoi;
  }
  return kq;
}
