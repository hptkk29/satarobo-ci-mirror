// lib/media/hoan-tat-staging.ts — chuyển ảnh staging → kho DƯỚI CÙNG khoá tư vấn theo khoá ảnh (`news-media-ref:<khoá>`) với lưu bài / tải lại ảnh trùng / cron claim
// (kiểm toán L5 #1356 vòng 5 mục 3). Mọi đường «promote» (việc sau commit của luuAnhTin, cron đối soát, phát lại Idempotency-Key) đi qua ĐÂY:
//  · giữ khoá ⇒ không đua với cron claim đang xoá hàng/tệp của chính khoá đó, và không đua với một lượt tải lại đang ghi staging cho khoá đó (khoá giữ tới hết giao dịch tải lại);
//  · KIỂM HÀNG DB dưới khoá: không còn hàng (vừa bị claim/xoá) ⇒ KHÔNG promote (không dựng lại tệp mồ côi trong kho);
//  · `commitStaged` là rename nguyên tử ⇒ người đọc không bao giờ thấy tệp dở (staging cũng được ghi qua tệp tạm + rename, xem local-disk-store.ts).
import { db } from "@/lib/db";
import { khoaThamChieuAnh } from "./khoa-anh";
import type { MediaStore } from "./store";

export type KetQuaHoanTat = "xong" | "khong-hang";

export async function hoanTatStaging(key: string, store: MediaStore): Promise<KetQuaHoanTat> {
  return db.$transaction(
    async (tx) => {
      await khoaThamChieuAnh(tx, [key]);
      const hang = await tx.newsMedia.findUnique({ where: { key }, select: { id: true } });
      if (!hang) return "khong-hang";
      await store.commitStaged(key);
      return "xong";
    },
    { timeout: 15_000, maxWait: 10_000 },
  );
}
