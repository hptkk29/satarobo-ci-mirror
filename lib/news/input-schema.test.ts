import { describe, expect, it } from "vitest";
import { newsInputAdminSchema, newsInputAgentSchema } from "./input-schema";

const content = { version: 1, blocks: [{ type: "paragraph", children: [{ type: "text", text: "x" }] }] };
const base = { title: "T", excerpt: "E", content };

describe("đầu vào tạo/sửa bài (strict)", () => {
  it("nhận đầu vào hợp lệ; chuỗi rỗng → null", () => {
    const r = newsInputAdminSchema.parse({ ...base, category: "", coverImage: "", tags: ["a", "a", "b"] });
    expect([r.category, r.coverImage, r.tags]).toEqual([null, null, ["a", "b"]]);
  });
  it("[CẤY-ĐỎ 3] khoá trạng thái/đăng bị TỪ CHỐI (không lờ đi) ở cả admin lẫn agent", () => {
    for (const k of ["status", "isPublished", "publishedAt", "approvedVersion", "approvedById", "currentVersion", "createdById", "deletedAt"]) {
      expect(newsInputAdminSchema.safeParse({ ...base, [k]: "x" }).success, `admin:${k}`).toBe(false);
      expect(newsInputAgentSchema.safeParse({ ...base, [k]: "x" }).success, `agent:${k}`).toBe(false);
    }
  });
  it("agent không có isFeatured/displayOrder; ảnh bìa chỉ host cho phép", () => {
    expect(newsInputAgentSchema.safeParse({ ...base, isFeatured: true }).success).toBe(false);
    expect(newsInputAgentSchema.safeParse({ ...base, displayOrder: 1 }).success).toBe(false);
    expect(newsInputAgentSchema.safeParse({ ...base, coverImage: "https://evil.com/a.png" }).success).toBe(false);
    expect(newsInputAgentSchema.safeParse({ ...base, coverImage: "https://cdn.satarobo.vn/a.png" }).success).toBe(true);
  });
  it("slug sai định dạng bị từ chối; slug rỗng không thành 'slug rỗng' hợp lệ", () => {
    for (const s of ["Có Dấu", "a_b", "-a", "a--b", ""]) {
      expect(newsInputAdminSchema.safeParse({ ...base, slug: s }).success, s).toBe(false);
    }
  });
});
