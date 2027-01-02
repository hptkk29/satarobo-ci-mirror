-- Báo cáo sức khỏe cá nhân LƯU TRONG TÀI KHOẢN phụ huynh (đặc tả #1638), sau văn bản đồng ý `suc-khoe-tai-khoan/2026-12-30`. Bảng mới, chỉ thêm, không backfill.
-- DỮ LIỆU SỨC KHỎE, gồm của trẻ em: chỉ `lib/portal/so-suc-khoe.ts` được đọc/ghi, theo "userId" của phiên (qua "FamilyHealthMember"); không màn/API nhân sự, không CRM, không báo cáo.
-- Chỉ lưu ĐẦU VÀO (mã lựa chọn). KHÔNG lưu kết quả, ghi chú, tên bệnh, thuốc, họ tên đầy đủ, liên kết "Student".
-- KHÔNG "centerId"/"orgUnitId" và KHÔNG CHECK trên cột dữ liệu: cùng lý do như `20261231230000_family_health_book`.
-- Quay lại: tắt cờ `SUC_KHOE_LUU_MAY_CHU_ENABLED` là đủ; không mã cũ nào đọc bảng này.

CREATE TABLE IF NOT EXISTS "FamilyHealthReport" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "takenOn" DATE NOT NULL,
    "ruleVersion" TEXT NOT NULL,
    "questionVersion" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "sex" TEXT,
    "askDoctor" BOOLEAN,
    "measurementId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    CONSTRAINT "FamilyHealthReport_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FamilyHealthReport_memberId_idempotencyKey_key" ON "FamilyHealthReport"("memberId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "FamilyHealthReport_measurementId_idx" ON "FamilyHealthReport"("measurementId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FamilyHealthReport_memberId_fkey') THEN
        ALTER TABLE "FamilyHealthReport" ADD CONSTRAINT "FamilyHealthReport_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "FamilyHealthMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FamilyHealthReport_measurementId_fkey') THEN
        ALTER TABLE "FamilyHealthReport" ADD CONSTRAINT "FamilyHealthReport_measurementId_fkey" FOREIGN KEY ("measurementId") REFERENCES "FamilyHealthMeasurement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

ALTER TABLE "FamilyHealthReport" ENABLE ROW LEVEL SECURITY;
