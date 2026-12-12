import { describe, expect, it } from "vitest";
import { parseNewsContent, laNguonAnhHopLe, laLinkHopLe } from "./content-schema";

const p = (text: string) => ({ type: "paragraph", children: [{ type: "text", text }] });
const doc = (...blocks: unknown[]) => ({ version: 1, blocks });

describe("Content Schema v1", () => {
  it("nhận tài liệu hợp lệ đủ các loại khối", () => {
    const r = parseNewsContent(
      doc(
        p("Xin chào"),
        { type: "heading", level: 2, text: "Mục 1" },
        { type: "image", src: "media:news/ab/abc/800.webp", alt: "Robot" },
        { type: "quote", children: [{ type: "text", text: "Hay" }], cite: "A" },
        { type: "list", ordered: false, items: [[{ type: "text", text: "a" }]] },
        { type: "embed", provider: "youtube", videoId: "dQw4w9WgXcQ", title: "Video" },
      ),
      "agent",
    );
    expect(r.ok).toBe(true);
  });
  it("ảnh PHẢI có alt", () => {
    const r = parseNewsContent(doc({ type: "image", src: "media:a/b.webp", alt: "  " }), "admin");
    expect(r.ok).toBe(false);
  });
  it("từ chối nguồn ảnh nguy hiểm", () => {
    for (const src of [
      "javascript:alert(1)",
      "data:image/png;base64,AA",
      "//evil.com/a.png",
      "http://cdn.satarobo.vn/a.png",
      "https://evil.com/a.png",
      "https://cdn.satarobo.vn:444/a.png",
      "https://u:p@cdn.satarobo.vn/a.png",
      "media:../x",
      "media:/x",
    ]) {
      expect(laNguonAnhHopLe(src), src).toBe(false);
    }
    expect(laNguonAnhHopLe("https://cdn.satarobo.vn/a.png")).toBe(true);
  });
  it("từ chối link javascript:/data: và '//host'", () => {
    for (const h of ["javascript:alert(1)", "data:text/html,x", "//evil.com", "/\\evil.com", "vbscript:x"]) {
      expect(laLinkHopLe(h), h).toBe(false);
    }
    for (const h of ["https://a.vn/x", "/tin-tuc/x", "mailto:a@b.vn", "tel:0900"]) expect(laLinkHopLe(h), h).toBe(true);
  });
  it("khoá lạ / HTML thô không có chỗ đứng (strict)", () => {
    expect(parseNewsContent(doc({ type: "html", html: "<script>" }), "admin").ok).toBe(false);
    expect(parseNewsContent(doc({ ...p("x"), html: "<b>" }), "admin").ok).toBe(false);
    expect(parseNewsContent({ ...doc(p("x")), status: "PUBLISHED" }, "admin").ok).toBe(false);
  });
  it("agent KHÔNG được dùng legacy_markdown, admin được", () => {
    const d = doc({ type: "legacy_markdown", markdown: "| a |\n|---|" });
    expect(parseNewsContent(d, "agent").ok).toBe(false);
    expect(parseNewsContent(d, "admin").ok).toBe(true);
  });
  it("version lạ bị từ chối; H1 không có; tài liệu rỗng bị từ chối", () => {
    expect(parseNewsContent({ version: 2, blocks: [p("x")] }, "admin").ok).toBe(false);
    expect(parseNewsContent(doc({ type: "heading", level: 1, text: "x" }), "admin").ok).toBe(false);
    expect(parseNewsContent(doc(), "admin").ok).toBe(false);
    expect(parseNewsContent(null, "admin").ok).toBe(false);
  });
  it("embed chỉ nhận videoId 11 ký tự (không URL)", () => {
    expect(parseNewsContent(doc({ type: "embed", provider: "youtube", videoId: "https://youtu.be/x", title: "t" }), "agent").ok).toBe(false);
    expect(parseNewsContent(doc({ type: "embed", provider: "vimeo", videoId: "dQw4w9WgXcQ", title: "t" }), "agent").ok).toBe(false);
  });
});
