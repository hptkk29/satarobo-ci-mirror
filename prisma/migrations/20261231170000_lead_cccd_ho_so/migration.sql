-- CCCD phụ huynh / con trên phiếu lead: thông tin sale nhập lúc tạo đơn được lưu lại để đăng ký tái tục khỏi nhập lại.
-- Chỉ THÊM cột nullable (không backfill, không đổi dữ liệu cũ). PII: chỉ đọc qua đường có quyền `orders:view-pii`.
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "parentNationalId" TEXT;
ALTER TABLE "LeadChild" ADD COLUMN IF NOT EXISTS "nationalId" TEXT;
