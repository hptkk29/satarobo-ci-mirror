-- PS-v3 NW-2 (sửa theo kiểm toán L5 #1340, mục 4): ngân sách dò khoá sai theo nguồn, LƯU DB (dùng chung nhiều container), giữ chỗ trước khi tra khoá.
-- Chỉ THÊM. Chạy lại được ([MIG-01]).

-- CreateTable
CREATE TABLE IF NOT EXISTS "NewsAgentAuthBudget" (
    "ipKey" TEXT NOT NULL,
    "at" TIMESTAMPTZ(6) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "NewsAgentAuthBudget_pkey" PRIMARY KEY ("ipKey","at")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "NewsAgentAuthBudget_at_idx" ON "NewsAgentAuthBudget"("at");

-- Bảng mới: bật RLS (ENABLE, không FORCE, không policy) — DB-01.
ALTER TABLE "NewsAgentAuthBudget" ENABLE ROW LEVEL SECURITY;
