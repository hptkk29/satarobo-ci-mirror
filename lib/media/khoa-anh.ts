// lib/media/khoa-anh.ts — KHOÁ TƯ VẤN theo khoá ảnh: tuần tự hoá "bài tham chiếu ảnh" với "cron dọn ảnh mồ côi" và "tải lại ảnh trùng" (kiểm toán L5 #1356 mục 2).
// Cùng một khoá `news-media-ref:<khoá>` được lấy bởi: lưu bài (media-ref.ts), tải lại ảnh trùng (anh-tin.ts), dọn ảnh mồ côi (don-dep.ts). `pg_advisory_xact_lock` giữ
// tới hết giao dịch ⇒ cron KHÔNG xoá được hàng ảnh trong lúc một bài đang tham chiếu nó, và bài không thể tham chiếu ảnh vừa bị cron claim.
// Luôn lấy theo thứ tự khoá tăng dần để hai giao dịch nhiều-khoá không bế tắc nhau.
import type { Prisma } from "@prisma/client";

export async function khoaThamChieuAnh(tx: Prisma.TransactionClient, keys: readonly string[]): Promise<void> {
  for (const k of [...new Set(keys)].sort()) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`news-media-ref:${k}`}, 0))`;
  }
}
