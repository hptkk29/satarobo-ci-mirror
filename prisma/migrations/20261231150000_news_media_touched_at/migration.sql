-- PS-v3 NW-3 (sửa theo kiểm toán L5 #1356, mục 2): `touchedAt` = lần cuối ảnh được TẢI LÊN hoặc được TẢI LẠI (trùng sha256) — dùng cho cron dọn ảnh mồ côi.
-- `createdAt` giữ nguyên nghĩa "lần đầu" (hạn mức ảnh/24 giờ của agent đếm theo nó). Chỉ THÊM; chạy lại được ([MIG-01]).
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'NewsMedia' AND column_name = 'touchedAt') THEN
        ALTER TABLE "NewsMedia" ADD COLUMN IF NOT EXISTS "touchedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
        -- Hàng đã có: lần cuối = lần đầu (đừng để mặc định "bây giờ" làm ảnh mồ côi cũ sống thêm 7 ngày).
        UPDATE "NewsMedia" SET "touchedAt" = "createdAt";
    END IF;
END
$$;

CREATE INDEX IF NOT EXISTS "NewsMedia_touchedAt_idx" ON "NewsMedia"("touchedAt");
