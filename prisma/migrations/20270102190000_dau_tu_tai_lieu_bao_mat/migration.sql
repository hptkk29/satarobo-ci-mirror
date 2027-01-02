-- Đầu tư: tài liệu gửi nhà đầu tư, xác nhận bảo mật, ngày hẹn cho nhượng quyền. Chạy lại được.
-- Rollback: DROP TABLE "InvestorNda", "InvestorDocument"; ALTER TABLE "InvestorLead" RENAME COLUMN "huongDongHanh" TO "mucVon";
--           ALTER TABLE "FranchiseProspect" DROP COLUMN "ngayGap", DROP COLUMN "khungGio";
DO $$ BEGIN
  ALTER TABLE "InvestorLead" RENAME COLUMN "mucVon" TO "huongDongHanh";
EXCEPTION WHEN undefined_column THEN NULL; END $$;

ALTER TABLE "FranchiseProspect" ADD COLUMN IF NOT EXISTS "ngayGap" DATE;
ALTER TABLE "FranchiseProspect" ADD COLUMN IF NOT EXISTS "khungGio" TEXT;

CREATE TABLE IF NOT EXISTS "InvestorDocument" (
  "id" TEXT NOT NULL,
  "loai" TEXT NOT NULL,
  "phienBan" TEXT NOT NULL,
  "tenTep" TEXT NOT NULL,
  "sha256" TEXT NOT NULL,
  "kichThuoc" INTEGER NOT NULL,
  "noiDung" BYTEA NOT NULL,
  "dangDung" BOOLEAN NOT NULL DEFAULT false,
  "uploadedById" TEXT,
  "uploadedByName" TEXT,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InvestorDocument_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "InvestorDocument_loai_dangDung_idx" ON "InvestorDocument"("loai", "dangDung");

CREATE TABLE IF NOT EXISTS "InvestorNda" (
  "id" TEXT NOT NULL,
  "leadId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "hetHan" TIMESTAMPTZ(6) NOT NULL,
  "ndaPhienBan" TEXT NOT NULL,
  "ndaHash" TEXT NOT NULL,
  "dongYLuc" TIMESTAMPTZ(6),
  "hoTenKy" TEXT,
  "ip" TEXT,
  "userAgent" TEXT,
  "documentId" TEXT,
  "guiHoSoLuc" TIMESTAMPTZ(6),
  "loiGui" TEXT,
  "createdById" TEXT,
  "createdByName" TEXT,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InvestorNda_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "InvestorNda_tokenHash_key" ON "InvestorNda"("tokenHash");
CREATE INDEX IF NOT EXISTS "InvestorNda_leadId_createdAt_idx" ON "InvestorNda"("leadId", "createdAt");
DO $$ BEGIN
  ALTER TABLE "InvestorNda" ADD CONSTRAINT "InvestorNda_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "InvestorLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "InvestorDocument" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InvestorNda" ENABLE ROW LEVEL SECURITY;
