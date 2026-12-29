-- Phễu «Góc gia đình» (Owner 27/12/2026): đếm bên thứ nhất phụ huynh rơi ở chặng nào. CHỈ thêm bảng mới, không backfill.
-- Một dòng = một máy × tính năng × sự kiện × ngày. ẨN DANH: không lead, không SĐT, không tài khoản, không IP / User-Agent, chỉ NGÀY (không giờ).
-- "persistent": true = khách đồng ý cookie phân tích (mã máy trong cookie 90 ngày); false = chưa chọn (mã tạm chỉ trong bộ nhớ trang). Từ chối ⇒ không có dòng.
-- Số đếm toàn hệ, không mang dữ liệu theo cơ sở (cùng lý do "FamilyGiftUsage", "ReferralClick") ⇒ không "centerId"/"orgUnitId".
CREATE TABLE IF NOT EXISTS "FamilyFunnelEvent" (
    "id" TEXT NOT NULL,
    "deviceKey" TEXT NOT NULL,
    "persistent" BOOLEAN NOT NULL,
    "feature" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "assetId" TEXT,
    "campaign" TEXT,
    CONSTRAINT "FamilyFunnelEvent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FamilyFunnelEvent_deviceKey_feature_event_day_key" ON "FamilyFunnelEvent"("deviceKey", "feature", "event", "day");
CREATE INDEX IF NOT EXISTS "FamilyFunnelEvent_day_idx" ON "FamilyFunnelEvent"("day");
ALTER TABLE "FamilyFunnelEvent" ENABLE ROW LEVEL SECURITY;
