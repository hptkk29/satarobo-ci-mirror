-- PS-v3 NW-1 (sửa theo kiểm toán L5 #1333, mục 1): bài PUBLISHED phải đúng PHIÊN BẢN ĐÃ DUYỆT — ở tầng DB, không chỉ ở mã.
-- Trước đây CHECK chỉ đòi `approvedVersion IS NOT NULL`: một lệnh ghi đặt status=PUBLISHED với approvedVersion cũ vẫn lọt.
-- Giữ CHECK NOT NULL cũ (so sánh với NULL cho kết quả NULL = "đạt" trong CHECK, nên cần cả hai). Chỉ THÊM; chạy lại được ([MIG-01]).

-- PREFLIGHT (dữ liệu thật): nếu ĐÃ có bài PUBLISHED mà approvedVersion ≠ currentVersion thì ADD CONSTRAINT sẽ làm `migrate deploy` dừng giữa chừng.
-- Đưa các bài đó về IN_REVIEW (gỡ khỏi công khai, GIỮ yêu cầu duyệt lại phiên bản hiện tại, giữ nguyên publishedAt = ngày đăng gốc) và ghi AuditLog
-- (module `news`, action `news.migration_ve_cho_duyet`) TRƯỚC khi thêm CHECK. Không chạm bài hợp lệ. Chạy lại không đổi gì (hết dòng lệch).
WITH lech AS (
    UPDATE "News" AS n
       SET "status" = 'IN_REVIEW',
           "isPublished" = false,
           "approvedVersion" = NULL,
           "approvedById" = NULL,
           "approvedAt" = NULL
      FROM (SELECT "id", "approvedVersion" AS av, "currentVersion" AS cv
              FROM "News"
             WHERE "status" = 'PUBLISHED'
               AND "approvedVersion" IS DISTINCT FROM "currentVersion") AS o
     WHERE n."id" = o."id"
    RETURNING n."id", o.av, o.cv
)
INSERT INTO "AuditLog" ("id", "actorName", "module", "entityType", "entityId", "action", "oldValues", "newValues", "changedFields", "reason")
SELECT 'mig_' || replace(gen_random_uuid()::text, '-', ''),
       'migration 20261231120000',
       'news',
       'News',
       l."id",
       'news.migration_ve_cho_duyet',
       jsonb_build_object('status', 'PUBLISHED', 'approvedVersion', l.av, 'currentVersion', l.cv),
       jsonb_build_object('status', 'IN_REVIEW', 'approvedVersion', NULL, 'currentVersion', l.cv),
       ARRAY['status', 'isPublished', 'approvedVersion']::text[],
       'Bài đang đăng nhưng phiên bản đã duyệt ≠ phiên bản hiện tại: gỡ khỏi công khai, đưa về hàng duyệt (CHECK DB mới)'
  FROM lech l;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'News_published_dung_phien_ban_check') THEN
        ALTER TABLE "News" ADD CONSTRAINT "News_published_dung_phien_ban_check"
            CHECK ("status" <> 'PUBLISHED' OR "approvedVersion" = "currentVersion");
    END IF;
END
$$;
