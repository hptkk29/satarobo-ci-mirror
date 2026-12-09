-- Góc gia đình V2: ghi trạng thái đồng ý + bộ quà đã cấp ngay trên Lead.
-- CỘNG THÊM, không đổi/bỏ cột nào, không backfill: lead cũ giữ NULL / mảng rỗng = "không đến từ phiếu quà",
-- nên mọi đường chia lead và SLA đang chạy không đổi hành vi với dữ liệu cũ.
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "familyConsentStage" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "familyConsultConsentAt" TIMESTAMPTZ(6);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "familyGifts" TEXT[] DEFAULT ARRAY[]::TEXT[];
