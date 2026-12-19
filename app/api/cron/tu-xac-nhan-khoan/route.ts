import { withCron } from "@/lib/cron/handler";
import { chayTuXacNhanKhoanNganHang } from "@/lib/finance/tu-xac-nhan-ngan-hang";
import { chayXacNhanKhoanDaCoHoaDon } from "@/lib/finance/xac-nhan-khoan-da-co-hoa-don";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Tự xác nhận khoản thu ĐÃ VỀ NGÂN HÀNG (chủ dự án 08/11/2026) — chạy `*/5 * * * *` (`deploy/crontab.example`; `vercel.json` cùng lịch).
// Công tắc `payment.tuXacNhanNganHang` TẮT mặc định (bật được từng cơ sở): tắt ⇒ lượt chạy chỉ ĐẾM, không xác nhận khoản nào. Luật ở `lib/finance/tu-xac-nhan-ngan-hang.ts`.
// withCron = verifyCronAuth (CRON_SECRET, sai/thiếu → 401 trước mọi việc) + try/catch JSON có cấu trúc.
//
// [09/12/2026] Cùng lượt thêm bộ quét thứ hai: khoản nằm trong hoá đơn ĐÃ XÁC NHẬN thì là đã xác nhận (kế toán tải hoá đơn lên = xác nhận), KHÔNG phụ thuộc công tắc ở trên.
// Hai bộ quét độc lập: một bộ hỏng không chặn bộ kia (lỗi bộ thứ hai được báo trong `theoHoaDon.loi`).
export const GET = withCron("tu-xac-nhan-khoan", async () => {
  const now = new Date();
  const kq = await chayTuXacNhanKhoanNganHang({ now });
  const theoHoaDon = await chayXacNhanKhoanDaCoHoaDon({ now }).catch((e: unknown) => ({
    loi: [e instanceof Error ? e.message : String(e)],
  }));
  return { ok: true, data: { ...kq, theoHoaDon } };
});
