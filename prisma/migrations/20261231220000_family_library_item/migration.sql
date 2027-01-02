-- Kệ sách của TÀI KHOẢN phụ huynh trong «Tủ sách gia đình» ở cổng (Owner 27/12/2026): yêu thích, đã mở gần đây, trang ebook đang đọc.
-- Một dòng = một tài khoản × một cuốn. Bảng mới, không backfill.
-- "itemKind": ebook (đọc trong cổng) · sgk (liên kết sang trang NXB Giáo dục; "lastOpenedAt" chỉ là lúc BẤM mở, không biết đã đọc hay chưa).
-- "itemKey": số ebook hoặc id SGK trong danh mục của mã nguồn (lib/tu-sach), máy chủ kiểm trước khi ghi. "lastPage" chỉ có ở ebook.
-- KHÔNG "centerId"/"orgUnitId": tài khoản phụ huynh không thuộc cơ sở nào (một nhà có thể có con ở hai cơ sở, hoặc chưa có con) và
-- chỉ chính chủ đọc được, theo "userId" của phiên. Không SĐT, không dữ liệu trẻ em; xoá "User" thì dòng đi theo (CASCADE).
CREATE TABLE IF NOT EXISTS "FamilyLibraryItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "itemKind" TEXT NOT NULL,
    "itemKey" TEXT NOT NULL,
    "favoritedAt" TIMESTAMPTZ(6),
    "lastOpenedAt" TIMESTAMPTZ(6),
    "lastPage" INTEGER,
    CONSTRAINT "FamilyLibraryItem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FamilyLibraryItem_userId_itemKind_itemKey_key" ON "FamilyLibraryItem"("userId", "itemKind", "itemKey");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FamilyLibraryItem_userId_fkey') THEN
        ALTER TABLE "FamilyLibraryItem" ADD CONSTRAINT "FamilyLibraryItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
ALTER TABLE "FamilyLibraryItem" ENABLE ROW LEVEL SECURITY;
