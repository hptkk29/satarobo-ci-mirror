import { withCron } from "@/lib/cron/handler";
import { db } from "@/lib/db";
import { docSoGioGiuDonCho, quetDonOnlineQuaHan } from "@/lib/online-checkout/don-cho-qua-han";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Trần số đơn huỷ một lượt; phần còn lại lượt sau nhặt. */
const GIOI_HAN_HUY = 100;

// KC-1 mục 4 · dọn đơn khoá Online CHỜ THANH TOÁN đã hết thời hạn giữ (`onlineOrder.pendingHoldHours`, 0 = tắt ⇒ không làm gì).
// CHƯA lên lịch ở môi trường nào (khai ở `KHONG_LICH_CO_CHU_DICH`): bật = đặt tham số VÀ thêm lịch, cả hai cần chủ dự án duyệt.
// Không ghi quyền học (AUTH-12). Chỉ huỷ đơn sạch tiền, bằng đường huỷ đơn của phụ huynh; không xoá đơn hay lịch sử.
export const GET = withCron("online-don-qua-han", async () => {
  const bao = await quetDonOnlineQuaHan(db, { now: new Date(), soGioGiu: await docSoGioGiuDonCho(), gioiHan: GIOI_HAN_HUY });
  console.info(`[online-don-qua-han] ${bao.bat ? "bật" : "TẮT"} · xét ${bao.xet} · đã huỷ ${bao.daHuy} · giữ lại ${JSON.stringify(bao.giuLai)}`);
  return { ok: true, data: bao };
});
