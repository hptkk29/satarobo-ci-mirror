-- Đếm mức dùng từng món quà «Góc gia đình» (Owner 24/12/2026: chỉ cần thông số lưu lượng, KHÔNG lấy thông tin khách).
-- Một dòng = một máy × một món. ẨN DANH: không lead, không SĐT, không IP / User-Agent, chỉ NGÀY (không giờ). Bảng mới, không backfill.
-- Số đếm toàn hệ, không mang dữ liệu theo cơ sở (cùng lý do "ReferralClick") ⇒ không "centerId"/"orgUnitId".
CREATE TABLE IF NOT EXISTS "FamilyGiftUsage" (
    "id" TEXT NOT NULL,
    "deviceKey" TEXT NOT NULL,
    "giftSet" TEXT NOT NULL,
    "giftId" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "opens" INTEGER NOT NULL DEFAULT 1,
    "assetId" TEXT,
    "firstDay" DATE NOT NULL,
    "lastDay" DATE NOT NULL,
    CONSTRAINT "FamilyGiftUsage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FamilyGiftUsage_deviceKey_giftSet_giftId_key" ON "FamilyGiftUsage"("deviceKey", "giftSet", "giftId");
CREATE INDEX IF NOT EXISTS "FamilyGiftUsage_firstDay_idx" ON "FamilyGiftUsage"("firstDay");
ALTER TABLE "FamilyGiftUsage" ENABLE ROW LEVEL SECURITY;
