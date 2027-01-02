-- Sổ sức khỏe gia đình LƯU TRONG TÀI KHOẢN phụ huynh (Owner 27/12/2026), chỉ khi phụ huynh bật và đồng ý riêng. Bảng mới, không backfill.
-- Mặc định sổ vẫn chỉ nằm trên máy người dùng. DỮ LIỆU SỨC KHỎE, gồm của trẻ em: chỉ `lib/portal/so-suc-khoe.ts` được đọc/ghi, theo "userId" của phiên;
-- không màn/API nhân sự, không CRM, không báo cáo (lưới `lib/portal/so-suc-khoe.pham-vi.test.ts`).
-- KHÔNG "centerId"/"orgUnitId": tài khoản phụ huynh không thuộc cơ sở nào (một nhà có thể có con ở hai cơ sở, hoặc chưa có con), và
-- không cơ sở nào được xem dữ liệu này. KHÔNG nối "Student", không SĐT, không ô ghi chú tự do.
-- KHÔNG đặt CHECK trên cột số đo: Postgres in nguyên dòng vi phạm ("Failing row contains …") vào nhật ký. Kiểm giá trị bằng Zod ở máy chủ.

-- Mỗi lần đồng ý một dòng, giữ lại sau khi rút để chứng minh (chỉ phiên bản văn bản + hai mốc giờ, không có dữ liệu sức khỏe).
CREATE TABLE IF NOT EXISTS "FamilyHealthConsent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "consentedAt" TIMESTAMPTZ(6) NOT NULL,
    "withdrawnAt" TIMESTAMPTZ(6),
    CONSTRAINT "FamilyHealthConsent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "FamilyHealthConsent_userId_idx" ON "FamilyHealthConsent"("userId");
-- Mỗi tài khoản tối đa một lần đồng ý còn hiệu lực.
CREATE UNIQUE INDEX IF NOT EXISTS "FamilyHealthConsent_userId_active_key" ON "FamilyHealthConsent"("userId") WHERE "withdrawnAt" IS NULL;

-- Thành viên: tên gọi ngắn tự đặt + tháng sinh (yyyy-mm). Không lưu ngày sinh đủ, giới tính, thai kỳ, bệnh nền.
CREATE TABLE IF NOT EXISTS "FamilyHealthMember" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "birthMonth" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FamilyHealthMember_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FamilyHealthMember_userId_idempotencyKey_key" ON "FamilyHealthMember"("userId", "idempotencyKey");

CREATE TABLE IF NOT EXISTS "FamilyHealthMeasurement" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "measuredOn" DATE NOT NULL,
    "heightCm" DECIMAL(4,1) NOT NULL,
    "weightKg" DECIMAL(4,1) NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    CONSTRAINT "FamilyHealthMeasurement_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FamilyHealthMeasurement_memberId_idempotencyKey_key" ON "FamilyHealthMeasurement"("memberId", "idempotencyKey");

-- "answers": { số thứ tự câu: chỉ số lựa chọn | [chỉ số] } trong bộ "bank" (tre | lon) của ngân hàng "bankVersion".
CREATE TABLE IF NOT EXISTS "FamilyHealthSurvey" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "takenOn" DATE NOT NULL,
    "bank" TEXT NOT NULL,
    "bankVersion" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    CONSTRAINT "FamilyHealthSurvey_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FamilyHealthSurvey_memberId_idempotencyKey_key" ON "FamilyHealthSurvey"("memberId", "idempotencyKey");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FamilyHealthConsent_userId_fkey') THEN
        ALTER TABLE "FamilyHealthConsent" ADD CONSTRAINT "FamilyHealthConsent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FamilyHealthMember_userId_fkey') THEN
        ALTER TABLE "FamilyHealthMember" ADD CONSTRAINT "FamilyHealthMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FamilyHealthMeasurement_memberId_fkey') THEN
        ALTER TABLE "FamilyHealthMeasurement" ADD CONSTRAINT "FamilyHealthMeasurement_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "FamilyHealthMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FamilyHealthSurvey_memberId_fkey') THEN
        ALTER TABLE "FamilyHealthSurvey" ADD CONSTRAINT "FamilyHealthSurvey_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "FamilyHealthMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
ALTER TABLE "FamilyHealthConsent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FamilyHealthMember" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FamilyHealthMeasurement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FamilyHealthSurvey" ENABLE ROW LEVEL SECURITY;
