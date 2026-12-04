-- M8 bổ sung (Owner 28/11/2026) — màn PL-Onl-Chi-tiet: «kết quả đầu ra» và «chuẩn bị học» của khoá Online, do Admin nhập
-- (quyền `onl:course:manage`). Trailer dùng lại cột `trailerKey` đã có.
--
-- THUẦN CỘNG THÊM trên bảng đã có: hai cột mảng, NOT NULL với mặc định rỗng ⇒ mọi dòng cũ hợp lệ, mã cũ không đọc/ghi hai cột này vẫn chạy.
-- KHÔNG có bảng mới (RLS của "OnlCourse" giữ nguyên). KHÔNG seed nội dung minh hoạ.
ALTER TABLE "OnlCourse" ADD COLUMN IF NOT EXISTS "learningOutcomes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "OnlCourse" ADD COLUMN IF NOT EXISTS "preparationItems" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
