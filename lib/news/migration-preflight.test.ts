/**
 * [NEWS-MIG] Migration 20261231120000 phải DỌN dữ liệu thật TRƯỚC khi thêm CHECK "PUBLISHED ⇒ approvedVersion = currentVersion"
 * (kiểm toán L5 #1333): nếu PROD đã có bài PUBLISHED lệch phiên bản, ADD CONSTRAINT trần sẽ làm `migrate deploy` dừng giữa chừng.
 * Kiểm bằng văn bản SQL (thứ tự + nội dung); hành vi thật đã đối chứng trên Postgres cục bộ (ghi trong PR).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(resolve(process.cwd(), "prisma/migrations/20261231120000_news_published_dung_phien_ban/migration.sql"), "utf8")
  .split(String.fromCharCode(13, 10))
  .join(String.fromCharCode(10))
  .split("\n")
  .filter((d) => !/^\s*--/.test(d))
  .join("\n");

describe("[NEWS-MIG] preflight trước CHECK phiên bản đã duyệt", () => {
  it("UPDATE đưa bài PUBLISHED lệch phiên bản về IN_REVIEW đứng TRƯỚC ADD CONSTRAINT", () => {
    const iUpdate = sql.indexOf('UPDATE "News"');
    const iCheck = sql.indexOf('ADD CONSTRAINT "News_published_dung_phien_ban_check"');
    expect(iUpdate).toBeGreaterThan(-1);
    expect(iCheck).toBeGreaterThan(iUpdate);
    expect(sql).toMatch(/"status" = 'IN_REVIEW'/);
    expect(sql).toMatch(/"isPublished" = false/);
    expect(sql).toMatch(/"approvedVersion" IS DISTINCT FROM "currentVersion"/); // bắt cả approvedVersion NULL
  });
  it("giữ yêu cầu duyệt lại: không xoá bài, không đụng publishedAt, chỉ sửa đúng hàng lệch", () => {
    expect(sql).not.toMatch(/DELETE\s+FROM\s+"News"/i);
    expect(sql).not.toMatch(/"publishedAt"\s*=/);
    expect(sql).toMatch(/WHERE "status" = 'PUBLISHED'/);
  });
  it("ghi AuditLog cho từng bài bị chuyển", () => {
    expect(sql).toMatch(/INSERT INTO "AuditLog"/);
    expect(sql).toContain("news.migration_ve_cho_duyet");
  });
  it("chạy lại được: CHECK bọc trong kiểm pg_constraint", () => {
    expect(sql).toMatch(/IF NOT EXISTS \(SELECT 1 FROM pg_constraint WHERE conname = 'News_published_dung_phien_ban_check'\)/);
  });
});
