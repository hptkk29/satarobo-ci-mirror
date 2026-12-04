-- KC-1 «B2 mở rộng» (Owner 29/11/2026) — quản lý RIÊNG quyền học MIỄN PHÍ và quyền học TRẢ PHÍ.
--
-- Vẫn MỘT dòng `OnlEntitlement` cho mỗi (học viên × khoá) — khoá duy nhất, 6 bảng con trỏ `entitlementId` (tiến độ, lượt thi, chứng nhận, gián đoạn, bồi hoàn, sự kiện)
-- giữ nguyên. Trong dòng đó có HAI KỲ độc lập: `paid*` (mua) và `free*` (tự nhận / quản trị tặng).
--
-- Cột cũ `status` / `source` / `startsAt` / `expiresAt` / `anchorDay` KHÔNG đổi nghĩa đối với đường ĐỌC: chúng là giá trị HIỆU LỰC (học được khi MỘT trong hai kỳ còn),
-- do `lib/elearning-online/hai-ky.ts` tính lại ở mỗi lần ghi. Nhờ vậy cổng học, vé media, lượt thi, chứng nhận không đổi.
--
-- Đọc: `*StartsAt` có giá trị ⇔ kỳ đó tồn tại; `*ExpiresAt` NULL (khi kỳ tồn tại) = TRỌN ĐỜI; `*RevokedAt` có giá trị = kỳ đã bị thu hồi.
-- Dòng đời cũ (8 cột NULL) — và dòng có cột hiệu lực KHÔNG khớp hai kỳ (vd. mã cũ ghi sau khi lùi bản) — đọc như MỘT kỳ theo cột cũ. KHÔNG backfill.
--
-- CHỈ CỘNG: 8 cột nullable, không giá trị mặc định, không bắt buộc, không chỉ mục, không đổi kiểu/enum, không câu ghi dữ liệu nào. Bảng đã bật RLS từ migration
-- `20261203150000_onl_loi_khoa_quyen_hoc`. Không có `centerId` ⇒ AUTH-15 không áp.
-- CHẠY LẠI ĐƯỢC (`[MIG-01]`): cột thêm có điều kiện; ràng buộc chỉ thêm khi chưa có.

ALTER TABLE "OnlEntitlement" ADD COLUMN IF NOT EXISTS "paidStartsAt" TIMESTAMPTZ(6);
ALTER TABLE "OnlEntitlement" ADD COLUMN IF NOT EXISTS "paidExpiresAt" TIMESTAMPTZ(6);
ALTER TABLE "OnlEntitlement" ADD COLUMN IF NOT EXISTS "paidAnchorDay" INTEGER;
ALTER TABLE "OnlEntitlement" ADD COLUMN IF NOT EXISTS "paidRevokedAt" TIMESTAMPTZ(6);
ALTER TABLE "OnlEntitlement" ADD COLUMN IF NOT EXISTS "freeStartsAt" TIMESTAMPTZ(6);
ALTER TABLE "OnlEntitlement" ADD COLUMN IF NOT EXISTS "freeExpiresAt" TIMESTAMPTZ(6);
ALTER TABLE "OnlEntitlement" ADD COLUMN IF NOT EXISTS "freeAnchorDay" INTEGER;
ALTER TABLE "OnlEntitlement" ADD COLUMN IF NOT EXISTS "freeRevokedAt" TIMESTAMPTZ(6);

-- Một kỳ tồn tại thì phải có đủ mốc bắt đầu + ngày neo (1–31); không tồn tại thì không được mang hạn / mốc thu hồi lẻ.
-- Dòng cũ (cả 8 cột NULL) thoả cả hai ràng buộc, nên phép thêm không thể hỏng vì dữ liệu có sẵn.
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OnlEntitlement_ky_tra_phi_check') THEN ALTER TABLE "OnlEntitlement" ADD CONSTRAINT "OnlEntitlement_ky_tra_phi_check" CHECK (
  ("paidStartsAt" IS NULL AND "paidAnchorDay" IS NULL AND "paidExpiresAt" IS NULL AND "paidRevokedAt" IS NULL)
  OR ("paidStartsAt" IS NOT NULL AND "paidAnchorDay" IS NOT NULL AND "paidAnchorDay" BETWEEN 1 AND 31)
); END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OnlEntitlement_ky_mien_phi_check') THEN ALTER TABLE "OnlEntitlement" ADD CONSTRAINT "OnlEntitlement_ky_mien_phi_check" CHECK (
  ("freeStartsAt" IS NULL AND "freeAnchorDay" IS NULL AND "freeExpiresAt" IS NULL AND "freeRevokedAt" IS NULL)
  OR ("freeStartsAt" IS NOT NULL AND "freeAnchorDay" IS NOT NULL AND "freeAnchorDay" BETWEEN 1 AND 31)
); END IF; END $$;
