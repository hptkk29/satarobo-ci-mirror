-- PS-v3 NW-2 — News Agent API (OD-03): danh tính agent, khoá băm, idempotency, rate limit lưu DB.
-- Chỉ THÊM bảng mới. Tay viết, chạy bằng `prisma migrate deploy` (CẤM migrate dev). Chạy lại được ([MIG-01]).

-- CreateTable
CREATE TABLE IF NOT EXISTS "NewsAgent" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "scopes" TEXT[],
    "rateLimitPerMin" INTEGER NOT NULL DEFAULT 30,
    "dailyCreateQuota" INTEGER NOT NULL DEFAULT 20,
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "disabledAt" TIMESTAMPTZ(6),

    CONSTRAINT "NewsAgent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "NewsAgentKey" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "label" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6),
    "revokedAt" TIMESTAMPTZ(6),
    "revokedById" TEXT,
    "lastUsedAt" TIMESTAMPTZ(6),

    CONSTRAINT "NewsAgentKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "NewsAgentIdempotency" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'PENDING',
    "responseStatus" INTEGER,
    "responseBody" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "NewsAgentIdempotency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "NewsAgentRateWindow" (
    "agentId" TEXT NOT NULL,
    "windowStart" TIMESTAMPTZ(6) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "NewsAgentRateWindow_pkey" PRIMARY KEY ("agentId","windowStart")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "NewsAgent_name_key" ON "NewsAgent"("name");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "NewsAgentKey_prefix_key" ON "NewsAgentKey"("prefix");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "NewsAgentKey_agentId_idx" ON "NewsAgentKey"("agentId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "NewsAgentIdempotency_agentId_key_key" ON "NewsAgentIdempotency"("agentId", "key");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "NewsAgentIdempotency_expiresAt_idx" ON "NewsAgentIdempotency"("expiresAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "NewsAgentRateWindow_windowStart_idx" ON "NewsAgentRateWindow"("windowStart");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NewsAgentKey_agentId_fkey') THEN
        ALTER TABLE "NewsAgentKey" ADD CONSTRAINT "NewsAgentKey_agentId_fkey"
            FOREIGN KEY ("agentId") REFERENCES "NewsAgent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NewsAgentIdempotency_agentId_fkey') THEN
        ALTER TABLE "NewsAgentIdempotency" ADD CONSTRAINT "NewsAgentIdempotency_agentId_fkey"
            FOREIGN KEY ("agentId") REFERENCES "NewsAgent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'NewsAgentRateWindow_agentId_fkey') THEN
        ALTER TABLE "NewsAgentRateWindow" ADD CONSTRAINT "NewsAgentRateWindow_agentId_fkey"
            FOREIGN KEY ("agentId") REFERENCES "NewsAgent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END
$$;

-- Bảng mới: bật RLS (ENABLE, không FORCE, không policy) — DB-01.
ALTER TABLE "NewsAgent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "NewsAgentKey" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "NewsAgentIdempotency" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "NewsAgentRateWindow" ENABLE ROW LEVEL SECURITY;
