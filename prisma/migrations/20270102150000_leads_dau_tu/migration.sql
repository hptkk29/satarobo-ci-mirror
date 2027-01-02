-- Leads đầu tư · Funding (trang /dau-tu). Chỉ THÊM bảng mới; chạy lại được. Rollback: DROP TABLE "InvestorLeadLog", "InvestorLead"; DROP TYPE "InvestorLeadStage".
DO $$ BEGIN
  CREATE TYPE "InvestorLeadStage" AS ENUM ('MOI','DA_LIEN_HE','DA_HEN','DA_GAP','DA_KY_BAO_MAT','DANG_THAM_DINH','DA_GOP_VON','TAM_DUNG');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "InvestorLead" (
  "id" TEXT NOT NULL,
  "hoTen" TEXT NOT NULL,
  "hoTenKhongDau" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "tinhMa" TEXT NOT NULL,
  "tinhTen" TEXT NOT NULL,
  "donVi" TEXT,
  "ngayGap" DATE NOT NULL,
  "khungGio" TEXT NOT NULL,
  "hinhThuc" TEXT NOT NULL,
  "mucVon" TEXT,
  "noiDung" TEXT,
  "ngonNgu" TEXT NOT NULL DEFAULT 'vi',
  "dongYLuc" TIMESTAMPTZ(6) NOT NULL,
  "dongYPhienBan" TEXT NOT NULL,
  "nguonChiTiet" JSONB,
  "trangThai" "InvestorLeadStage" NOT NULL DEFAULT 'MOI',
  "eventId" TEXT NOT NULL,
  "daBaoCeoLuc" TIMESTAMPTZ(6),
  "daGuiThuLuc" TIMESTAMPTZ(6),
  "loiGui" TEXT,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "InvestorLead_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "InvestorLead_eventId_key" ON "InvestorLead"("eventId");
CREATE INDEX IF NOT EXISTS "InvestorLead_createdAt_idx" ON "InvestorLead"("createdAt");
CREATE INDEX IF NOT EXISTS "InvestorLead_ngayGap_idx" ON "InvestorLead"("ngayGap");
CREATE INDEX IF NOT EXISTS "InvestorLead_tinhMa_idx" ON "InvestorLead"("tinhMa");
CREATE INDEX IF NOT EXISTS "InvestorLead_phone_idx" ON "InvestorLead"("phone");
CREATE INDEX IF NOT EXISTS "InvestorLead_email_idx" ON "InvestorLead"("email");
CREATE INDEX IF NOT EXISTS "InvestorLead_hoTenKhongDau_idx" ON "InvestorLead"("hoTenKhongDau");

CREATE TABLE IF NOT EXISTS "InvestorLeadLog" (
  "id" TEXT NOT NULL,
  "leadId" TEXT NOT NULL,
  "loai" TEXT NOT NULL,
  "noiDung" TEXT,
  "actorId" TEXT,
  "actorName" TEXT,
  "duLieu" JSONB,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InvestorLeadLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "InvestorLeadLog_leadId_createdAt_idx" ON "InvestorLeadLog"("leadId", "createdAt");
DO $$ BEGIN
  ALTER TABLE "InvestorLeadLog" ADD CONSTRAINT "InvestorLeadLog_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "InvestorLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "InvestorLead" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InvestorLeadLog" ENABLE ROW LEVEL SECURITY;
