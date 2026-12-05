import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { hostLaTest } from "@/lib/routing/dich-den-404";
import { laProductionThat, type BienMoiTruong } from "@/lib/security/client-ip";

/**
 * Cổng của MỌI trang kiểm dưới `app/test-ui/pub3/**` (ADR §7.1: trang kiểm không được lộ trên satarobo.vn). Các điều kiện NỐI BẰNG AND, thiếu một là 404 (fail-closed):
 *
 *  1. Không phải production THẬT theo `laProductionThat` (`lib/security/client-ip.ts`: `VERCEL_ENV=production`, hoặc không có `VERCEL_ENV` thì `NODE_ENV=production` và không CI).
 *  2. Ngoài dev (`NODE_ENV=production`): phải có `PUB3_KIEM=1`.
 *  3. Ngoài dev: HOST CỦA REQUEST phải là host TEST (`hostLaTest`, bắt đầu `test.`). Điều 1 và 2 chỉ tin BIẾN MÔI TRƯỜNG; một container PROD cấu hình nhầm (`VERCEL_ENV=test`
 *     hoặc `CI=1`) cộng `PUB3_KIEM=1` sẽ qua. Host thì Caddy định tuyến: container PROD chỉ nhận host PROD, nên điều kiện host không phụ thuộc cấu hình env. Thiếu host ⇒ đóng.
 *
 * Dev (`NODE_ENV` khác production) mở không cần host (không thể là production). Máy chạy `next start` thuần (localhost) KHÔNG qua: kiểm tay bằng `next dev`.
 * Không biến env mới. Trang kiểm vốn `force-dynamic` nên đọc `headers()` là hợp lệ.
 */
export function kiemDuocMo(env: BienMoiTruong = process.env, host?: string | null): boolean {
  if (laProductionThat(env)) return false;
  if (env.NODE_ENV !== "production") return true;
  return env.PUB3_KIEM === "1" && hostLaTest(host);
}

/** Gọi (có `await`) ở ĐẦU thân mỗi trang kiểm: ngoài tập được mở ⇒ 404. */
export async function chanKiem(): Promise<void> {
  const host = (await headers()).get("host");
  if (!kiemDuocMo(process.env, host)) notFound();
}
