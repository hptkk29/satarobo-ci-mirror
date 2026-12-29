-- Bộ quà «Góc gia đình» thuộc về TÀI KHOẢN phụ huynh (Owner 27/12/2026): theo được sang hocvien.satarobo.vn và máy khác,
-- không phụ thuộc thẻ cookie "sr_qua" của một trình duyệt hay SĐT đã xác minh. Bảng mới, không backfill.
-- "source": FORM_CARD = gắn từ thẻ phiếu SĐT còn hiệu lực trên máy lúc đăng nhập · ACCOUNT = bấm nhận khi đang đăng nhập.
-- KHÔNG "centerId"/"orgUnitId": tài khoản phụ huynh không thuộc cơ sở nào (một nhà có thể có con ở hai cơ sở, hoặc chưa có con) và
-- chỉ chính chủ đọc được, theo "userId" của phiên. Không mang SĐT, email hay dữ liệu trẻ em; xoá "User" thì dòng đi theo (CASCADE).
CREATE TABLE IF NOT EXISTS "FamilyGiftEntitlement" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "giftSet" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "claimedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FamilyGiftEntitlement_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FamilyGiftEntitlement_userId_giftSet_key" ON "FamilyGiftEntitlement"("userId", "giftSet");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FamilyGiftEntitlement_userId_fkey') THEN
        ALTER TABLE "FamilyGiftEntitlement" ADD CONSTRAINT "FamilyGiftEntitlement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
ALTER TABLE "FamilyGiftEntitlement" ENABLE ROW LEVEL SECURITY;
