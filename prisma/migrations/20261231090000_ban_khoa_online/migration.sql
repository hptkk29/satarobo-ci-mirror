-- Bán khoá E-learning ONLINE trên site công khai (Owner 13/12/2026) — CHỈ THÊM, không đổi/bỏ cột nào.
-- Giá trị enum mới KHÔNG được dùng trong cùng migration (Postgres cấm dùng giá trị vừa ADD VALUE trong cùng giao dịch).
ALTER TYPE "OrderType" ADD VALUE IF NOT EXISTS 'ONLINE_COURSE';
ALTER TYPE "OrderItemType" ADD VALUE IF NOT EXISTS 'ONLINE_COURSE';

ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "onlCourseId" TEXT;
CREATE INDEX IF NOT EXISTS "OrderItem_onlCourseId_idx" ON "OrderItem"("onlCourseId");
-- CỐ Ý không khoá ngoại tới "OnlCourse" (xem chú thích ở schema.prisma, model OrderItem).
