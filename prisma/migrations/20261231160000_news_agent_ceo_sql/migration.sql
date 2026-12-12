-- News — Agent-CEO ghi SQL thẳng: PHẦN DỮ LIỆU (Owner chốt 11/12/2026).
-- CHỈ THÊM: 2 cột nullable ("nguonTao", "maNgoai") + index unique chống trùng + bảng cấu hình tự đăng (RLS bật,
-- mặc định TẮT). Phần CHẶN (role, trigger, RLS policy) ở migration kế tiếp, giữ ở repo private.
-- Viết lại được ([MIG-01]): IF NOT EXISTS / ON CONFLICT DO NOTHING.

-- ── 1. Cột nguồn + khoá chống trùng ───────────────────────────────────────────────────────────
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "nguonTao" TEXT;
ALTER TABLE "News" ADD COLUMN IF NOT EXISTS "maNgoai" TEXT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'News_nguonTao_check') THEN
        ALTER TABLE "News" ADD CONSTRAINT "News_nguonTao_check"
            CHECK ("nguonTao" IS NULL OR "nguonTao" IN ('ADMIN', 'AGENT_API', 'AGENT_CEO'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'News_maNgoai_check') THEN
        ALTER TABLE "News" ADD CONSTRAINT "News_maNgoai_check"
            CHECK ("maNgoai" IS NULL OR ("maNgoai" ~ '^[A-Za-z0-9._:-]{1,120}$'));
    END IF;
END $$;

-- Chống ghi trùng bài: một mã ngoài chỉ một bài trên mỗi nguồn (NULL không đụng nhau ⇒ bài cũ/admin không ảnh hưởng).
CREATE UNIQUE INDEX IF NOT EXISTS "News_nguonTao_maNgoai_key" ON "News"("nguonTao", "maNgoai");
CREATE INDEX IF NOT EXISTS "News_nguonTao_status_idx" ON "News"("nguonTao", "status");

-- ── 2. Cấu hình tự đăng (một hàng). Agent KHÔNG có quyền gì trên bảng này. ───────────────────
CREATE TABLE IF NOT EXISTS "NewsAgentCeoCauHinh" (
    "id"               INTEGER NOT NULL DEFAULT 1,
    "tuDang"           BOOLEAN NOT NULL DEFAULT false,
    "chuyenMucChoPhep" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "capNhatBoiId"     TEXT,
    "capNhatLuc"       TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    CONSTRAINT "NewsAgentCeoCauHinh_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "NewsAgentCeoCauHinh_mot_hang_check" CHECK ("id" = 1)
);
INSERT INTO "NewsAgentCeoCauHinh" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;
ALTER TABLE "NewsAgentCeoCauHinh" ENABLE ROW LEVEL SECURITY;

