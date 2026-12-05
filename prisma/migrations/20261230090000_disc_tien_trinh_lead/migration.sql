-- DISC «Progressive Lead Capture» (Owner 01/12/2026) — HOÀN TOÀN ADDITIVE, không backfill, không đổi/bỏ cột nào.
--
-- 1) DiscSubject: bỏ năm sinh + họ tên của con khỏi luồng DISC mới ⇒ hai cột thành NULLABLE.
--    DROP NOT NULL chỉ nới ràng buộc; mọi dòng cũ giữ nguyên giá trị. Không đoán năm sinh/tên cho dòng mới (NULL = không khai).
-- 2) Lead: ba cột của tiến trình thu thập từng bước — vai trò người làm khảo sát (KHÔNG phải họ tên), trạng thái hành trình,
--    mốc «đã yêu cầu hồ sơ». Lead cũ giữ NULL = không đến từ luồng DISC mới. KHÔNG chứa câu trả lời / điểm DISC.
--    Lead đã nằm trong SCOPED_MODELS: thêm cột thường không đổi RLS / getModelPrefixes / BACKFILL_SPECS.
ALTER TABLE "DiscSubject" ALTER COLUMN "fullName" DROP NOT NULL;
ALTER TABLE "DiscSubject" ALTER COLUMN "birthYear" DROP NOT NULL;

ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "familyRole" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "familyJourney" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "familyProfileRequestedAt" TIMESTAMPTZ(6);
