-- Hồ sơ chi tiết chỉ gửi tới email ĐÃ ĐƯỢC MỜI (không theo email hiện tại của hồ sơ). Chạy lại được. Rollback: DROP COLUMN "emailMoi".
ALTER TABLE "InvestorNda" ADD COLUMN IF NOT EXISTS "emailMoi" TEXT NOT NULL DEFAULT '';
