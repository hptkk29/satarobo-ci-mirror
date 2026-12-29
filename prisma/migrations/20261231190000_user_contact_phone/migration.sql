-- Đăng nhập bằng Google cho phụ huynh (ADR docs/tai-khoan/adr/0001, Owner duyệt 27/12/2026).
-- SĐT LIÊN HỆ ba mẹ tự khai, CHƯA xác minh: KHÔNG phải định danh đăng nhập, không unique, không index, không dùng để nối học viên.
-- Chỉ THÊM cột nullable (không backfill, không đổi dữ liệu cũ, mã cũ chạy bình thường trên schema mới).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "contactPhone" TEXT;
