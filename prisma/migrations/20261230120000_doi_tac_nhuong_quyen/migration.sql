-- ĐỐI TÁC NHƯỢNG QUYỀN (Owner 10/12/2026 «Hoàn thiện Public Site V3» mục C).
--
-- HOÀN TOÀN ADDITIVE: một enum + ba bảng MỚI. Không đụng bảng nào đang có dữ liệu PROD (Lead giữ nguyên;
-- các Lead `source='nhuong-quyen'` cũ KHÔNG được chuyển sang đây). Rollback = ngừng ghi; bảng nằm im.
--
-- Hồ sơ TOÀN CỤC của Hội sở (Owner chốt): KHÔNG centerId/orgUnitId ⇒ không thuộc SCOPED_MODELS, rào = quyền `franchise:*`.
-- Không FK tới "User" (như LeadStatusHistory): xoá nhân sự không cascade mất lịch sử; tên người được chụp lại.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'FranchiseStage') THEN
    CREATE TYPE "FranchiseStage" AS ENUM ('MOI', 'XAC_MINH', 'DANH_GIA', 'TRAO_DOI', 'DAM_PHAN', 'DA_KY', 'TU_CHOI');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "FranchiseProspect" (
  "id"             TEXT NOT NULL,
  "hoTen"          TEXT NOT NULL,
  "phone"          TEXT NOT NULL,
  "tinh"           TEXT,
  "ghiChu"         TEXT,
  "nguon"          TEXT NOT NULL,
  "stage"          "FranchiseStage" NOT NULL DEFAULT 'MOI',
  "stageChangedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lyDoTuChoi"     TEXT,
  "assignedToId"   TEXT,
  "assignedToName" TEXT,
  "nguonChiTiet"   JSONB,
  "dongYLuc"       TIMESTAMPTZ(6),
  "dongYPhienBan"  TEXT,
  "eventId"        TEXT,
  "soLanGui"       INTEGER NOT NULL DEFAULT 1,
  "lanGuiCuoi"     TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt"      TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMPTZ(6) NOT NULL,
  "deletedAt"      TIMESTAMPTZ(6),
  CONSTRAINT "FranchiseProspect_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FranchiseProspect_eventId_key" ON "FranchiseProspect"("eventId");
CREATE INDEX IF NOT EXISTS "FranchiseProspect_phone_idx" ON "FranchiseProspect"("phone");
CREATE INDEX IF NOT EXISTS "FranchiseProspect_stage_updatedAt_idx" ON "FranchiseProspect"("stage", "updatedAt");
CREATE INDEX IF NOT EXISTS "FranchiseProspect_assignedToId_idx" ON "FranchiseProspect"("assignedToId");

CREATE TABLE IF NOT EXISTS "FranchiseProspectLog" (
  "id"          TEXT NOT NULL,
  "prospectId"  TEXT NOT NULL,
  "loai"        TEXT NOT NULL,
  "noiDung"     TEXT,
  "tuGiaiDoan"  "FranchiseStage",
  "denGiaiDoan" "FranchiseStage",
  "actorId"     TEXT,
  "actorName"   TEXT,
  "duLieu"      JSONB,
  "createdAt"   TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FranchiseProspectLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "FranchiseProspectLog_prospectId_createdAt_idx" ON "FranchiseProspectLog"("prospectId", "createdAt");

CREATE TABLE IF NOT EXISTS "FranchiseDocument" (
  "id"             TEXT NOT NULL,
  "prospectId"     TEXT NOT NULL,
  "khoaTep"        TEXT NOT NULL,
  "tenTep"         TEXT NOT NULL,
  "mime"           TEXT NOT NULL,
  "kichThuoc"      INTEGER NOT NULL,
  "uploadedById"   TEXT,
  "uploadedByName" TEXT,
  "createdAt"      TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt"      TIMESTAMPTZ(6),
  CONSTRAINT "FranchiseDocument_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FranchiseDocument_khoaTep_key" ON "FranchiseDocument"("khoaTep");
CREATE INDEX IF NOT EXISTS "FranchiseDocument_prospectId_idx" ON "FranchiseDocument"("prospectId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FranchiseProspectLog_prospectId_fkey') THEN
    ALTER TABLE "FranchiseProspectLog"
      ADD CONSTRAINT "FranchiseProspectLog_prospectId_fkey"
      FOREIGN KEY ("prospectId") REFERENCES "FranchiseProspect"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FranchiseDocument_prospectId_fkey') THEN
    ALTER TABLE "FranchiseDocument"
      ADD CONSTRAINT "FranchiseDocument_prospectId_fkey"
      FOREIGN KEY ("prospectId") REFERENCES "FranchiseProspect"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- RLS: bảng MỚI ra đời với RLS TẮT ⇒ bật (ENABLE, không FORCE, không policy) — khuôn 20260825120000_lead_status_history.
ALTER TABLE "FranchiseProspect" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FranchiseProspectLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FranchiseDocument" ENABLE ROW LEVEL SECURITY;
