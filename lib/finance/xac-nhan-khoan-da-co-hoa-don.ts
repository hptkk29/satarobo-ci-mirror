// lib/finance/xac-nhan-khoan-da-co-hoa-don.ts — KHOẢN ĐÃ NẰM TRONG HOÁ ĐƠN ĐÃ XÁC NHẬN THÌ LÀ ĐÃ XÁC NHẬN (chủ dự án, 09/12/2026).
//
// ── VÌ SAO CÓ ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Quy tắc của chủ dự án: kế toán đã tải hoá đơn điện tử lên hệ thống là đã xác nhận — không có bước nào nữa. Bước chốt hoá đơn (`chotHoaDon`) làm đúng điều đó
// NẾU lúc chốt khoản đã có ghi danh. Đo prod 09/12: cả 3 khoản còn chờ từ 01/11 đều rơi vào ca ngược lại — hoá đơn chốt trước (07/11 · 09/11 · 18/11), ghi danh sinh ra và tự gắn
// vào khoản SAU 1–23 ngày (`gan-sau-convert`), và không có gì xác nhận lại ⇒ hoá đơn `DA_XAC_NHAN` mà khoản mãi `PENDING`, không phiếu thu, hoa hồng ghi «chờ kế toán».
//
// ── CÁCH LÀM — BỘ QUÉT NHÌN KẾT QUẢ (cùng nếp `tu-xac-nhan-ngan-hang.ts`) ──────────────────────────────────────────────────────────────────
// Khoản `PENDING` + nằm trong ≥1 hoá đơn `DA_XAC_NHAN` CÒN HIỆU LỰC (`HoaDonKhoan.hieuLuc`) ⇒ xác nhận. KHÔNG phụ thuộc công tắc `payment.tuXacNhanNganHang` và KHÔNG đòi
// «bằng chứng ngân hàng»: hoá đơn đã chốt chính là xác nhận của kế toán. Vì nhìn kết quả nên nó vừa dọn số đang kẹt, vừa bắt mọi khoản về sau — không cần ai nhớ gọi.
//
// Trước khi xác nhận, khoản CHƯA có ghi danh được thử gắn bằng ĐÚNG hàm gắn có sẵn (`ganGhiDanhChoKhoanCuaDon`, `BO_QUA`): chỉ gắn khi chắc chắn (học viên + khoá khớp đúng
// MỘT ghi danh), không đường lùi. Không gắn được ⇒ khoản giữ nguyên và được ĐẾM (`THIEU_GHI_DANH`), không đoán.
//
// ── KHÔNG VIẾT LÕI XÁC NHẬN THỨ HAI ────────────────────────────────────────────────────────────────────────────────────────────────────────
// Xác nhận đi qua `xacNhanKhoanTrongTx` (`payment.ts`): MỘT chỗ cấp phiếu RCP, MỘT chỗ phát `payment.confirmed`. Mọi cổng của nó giữ nguyên (tiền ròng > 0, chưa bị từ chối,
// chưa có yêu cầu hoàn…) — khoản không qua cổng thì bị ĐẾM theo mã, không bị ép.
import { db } from "@/lib/db";
import { writeAudit, type AuditActor } from "@/lib/audit/audit-log";
import { thieuGhiDanh } from "@/lib/finance/can-ghi-danh";
import { NGUOI_XAC_NHAN_TU_DONG } from "@/lib/finance/tu-xac-nhan-ngan-hang";
import { LoiXacNhanKhoan, ganGhiDanhChoKhoanCuaDon, xacNhanKhoanTrongTx } from "@/lib/finance/payment";

const ACTOR: AuditActor = { id: null, name: "Hệ thống (khoản đã có hoá đơn đã xác nhận)" };

/** Số khoản tối đa MỘT lượt xử lý — chặn lượt quá dài; phần còn lại là việc của lượt sau (cũ nhất trước). */
export const TOI_DA_MOT_LUOT_THEO_HOA_DON = 100;
const NAP_UNG_VIEN = 500;

export type KetQuaXacNhanTheoHoaDon = {
  ungVien: number;
  daXacNhan: number;
  /** Đã được người/lượt khác xác nhận đúng lúc (không sinh phiếu thứ hai). */
  daCoNguoiXacNhan: number;
  /** Số khoản vừa được TỰ GẮN ghi danh trong lượt này. */
  daGanGhiDanh: number;
  boQua: Record<string, number>;
  loi: string[];
};

const cong = (m: Record<string, number>, k: string) => {
  m[k] = (m[k] ?? 0) + 1;
};

/**
 * Chạy MỘT lượt. `now` BẮT BUỘC (luật 19). `donIds` thu hẹp vào khoản của một số đơn (để gọi ngay sau khi gắn ghi danh); bỏ trống = quét toàn hệ thống.
 */
export async function chayXacNhanKhoanDaCoHoaDon(input: { now: Date; toiDa?: number; donIds?: readonly string[] }): Promise<KetQuaXacNhanTheoHoaDon> {
  const kq: KetQuaXacNhanTheoHoaDon = { ungVien: 0, daXacNhan: 0, daCoNguoiXacNhan: 0, daGanGhiDanh: 0, boQua: {}, loi: [] };
  const ungVien = await db.payment.findMany({
    where: {
      deletedAt: null,
      accountantStatus: "PENDING",
      paymentType: "PAYMENT",
      hoaDonKhoan: { some: { hieuLuc: true, hoaDon: { trangThai: "DA_XAC_NHAN" } } },
      ...(input.donIds ? { orderId: { in: [...input.donIds] } } : {}),
    },
    select: { id: true, orderId: true, enrollmentId: true, order: { select: { type: true } } },
    orderBy: { createdAt: "asc" },
    take: NAP_UNG_VIEN,
  });
  kq.ungVien = ungVien.length;
  if (ungVien.length === 0) return kq;

  // 1 — Đơn nào có khoản CHƯA ghi danh thì thử gắn MỘT LẦN cho cả đơn (đơn KIT/THI không cần ghi danh — lõi xác nhận như khoản thường).
  const donCanGan = [...new Set(ungVien.filter((u) => thieuGhiDanh(u, u.order?.type ?? null)).map((u) => u.orderId))];
  for (const orderId of donCanGan) {
    try {
      const r = await db.$transaction((tx) => ganGhiDanhChoKhoanCuaDon(tx, { orderId, actor: ACTOR, khoanDaXacNhan: "BO_QUA" }));
      kq.daGanGhiDanh += r.linked;
    } catch (e) {
      kq.loi.push(`gan:${orderId}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 2 — Xác nhận từng khoản (mỗi khoản một transaction: một khoản hỏng không kéo cả lượt).
  const toiDa = input.toiDa ?? TOI_DA_MOT_LUOT_THEO_HOA_DON;
  for (const u of ungVien) {
    if (kq.daXacNhan + kq.daCoNguoiXacNhan >= toiDa) break;
    try {
      const r = await db.$transaction(async (tx) => {
        const x = await xacNhanKhoanTrongTx(tx, {
          paymentId: u.id,
          confirmedById: NGUOI_XAC_NHAN_TU_DONG,
          actor: ACTOR,
          now: input.now,
          // Không nới cổng ghi danh: khoản vẫn thiếu ghi danh sau bước gắn ⇒ lõi từ chối `THIEU_GHI_DANH` và khoản được ĐẾM, không bị ép.
          choPhepTruocGhiDanh: false,
        });
        if (!x.raced) {
          await writeAudit({
            actor: ACTOR,
            module: "finance",
            entityType: "Payment",
            entityId: u.id,
            action: "TU_XAC_NHAN_THEO_HOA_DON",
            newValues: { receiptCode: x.receiptCode ?? null, nguon: "bo-quet-khoan-da-co-hoa-don" },
            tx,
          });
        }
        return x;
      });
      if (r.raced) kq.daCoNguoiXacNhan++;
      else kq.daXacNhan++;
    } catch (e) {
      if (e instanceof LoiXacNhanKhoan) cong(kq.boQua, e.ma);
      else kq.loi.push(`${u.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return kq;
}
