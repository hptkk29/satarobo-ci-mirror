-- DISC «Hiểu nhau trong nhà» (Owner duyệt thiết kế 30/12/2026). Hai bảng MỚI, chỉ thêm, không backfill, không đổi bảng cũ.
-- Dữ liệu theo GIA ĐÌNH, không theo cơ sở (không "centerId"/"orgUnitId"), như mọi bảng Disc* của sổ gia đình. Quyền = sở hữu sổ.
-- KHÔNG đặt CHECK trên câu trả lời: Postgres in nguyên dòng vi phạm vào nhật ký. Kiểm bằng Zod ở máy chủ.

-- Câu trả lời làm căn cứ (tối đa 10 câu mỗi bài). Chỉ ghi khi phụ huynh đồng ý riêng; xoá bài là xoá theo.
CREATE TABLE IF NOT EXISTS "DiscCanCu" (
    "baiLamId" TEXT NOT NULL,
    "cau" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DiscCanCu_pkey" PRIMARY KEY ("baiLamId"),
    CONSTRAINT "DiscCanCu_baiLamId_fkey" FOREIGN KEY ("baiLamId") REFERENCES "DiscBaiLam"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Dấu vết dùng: cặp đã xem, gợi ý đã ẩn, cặp trong kế hoạch tuần, việc đã thử, phản hồi. Khoá là mã nội bộ, không có tên người.
CREATE TABLE IF NOT EXISTS "DiscDauVet" (
    "id" TEXT NOT NULL,
    "giaDinhId" TEXT NOT NULL,
    "loai" TEXT NOT NULL,
    "khoa" TEXT NOT NULL,
    "giaTri" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DiscDauVet_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DiscDauVet_giaDinhId_fkey" FOREIGN KEY ("giaDinhId") REFERENCES "DiscGiaDinh"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "DiscDauVet_giaDinhId_loai_khoa_key" ON "DiscDauVet"("giaDinhId", "loai", "khoa");

ALTER TABLE "DiscCanCu" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DiscDauVet" ENABLE ROW LEVEL SECURITY;
