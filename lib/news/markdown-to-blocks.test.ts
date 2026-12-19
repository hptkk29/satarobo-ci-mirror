import { describe, expect, it } from "vitest";
import { markdownToBlocks } from "./markdown-to-blocks";
import { blocksToMarkdown } from "./blocks-to-text";
import { parseNewsContent } from "./content-schema";

const types = (md: string) => markdownToBlocks(md).blocks.map((b) => b.type);

describe("markdownToBlocks", () => {
  it("chuyển cấu trúc hiểu chắc: tiêu đề, đoạn, danh sách, trích dẫn, ảnh", () => {
    const md = [
      "## Giới thiệu",
      "",
      "Robot **rất** hay, xem [trang này](https://satarobo.vn/x) và `code`.",
      "",
      "- một",
      "- hai",
      "",
      "1. a",
      "2. b",
      "",
      "> Trích dẫn hay",
      "",
      "![Robot trong lớp](https://cdn.satarobo.vn/a.webp)",
    ].join("\n");
    expect(types(md)).toEqual(["heading", "paragraph", "list", "list", "quote", "image"]);
    // không cần legacy ⇒ hợp lệ cả với schema của agent
    expect(parseNewsContent(markdownToBlocks(md), "agent").ok).toBe(true);
  });
  it("KHÔNG MẤT dữ liệu: bảng/HTML/code/URL trần/H1/danh sách lồng → legacy_markdown nguyên văn", () => {
    const cases = [
      "| a | b |\n|---|---|\n| 1 | 2 |",
      '<div class="x">html</div>',
      "```js\nconst a = 1;\n```",
      "Xem https://satarobo.vn tại đây",
      "# Tiêu đề H1",
      "- a\n  - lồng",
      "Dòng một  \nxuống dòng cứng",
      "![ảnh ngoài](https://evil.example/a.png)",
      "![](https://cdn.satarobo.vn/a.png)",
      "Nghĩa &amp; thật",
      "**đậm *và* nghiêng**",
    ];
    for (const md of cases) {
      const c = markdownToBlocks(md);
      expect(
        c.blocks.map((b) => b.type),
        md,
      ).toEqual(["legacy_markdown"]);
      const b = c.blocks[0]!;
      expect(b.type === "legacy_markdown" && b.markdown, md).toBe(md);
    }
  });
  it("chuyển rồi chiếu lại ra cùng văn bản khi bài chỉ gồm cấu trúc đơn giản", () => {
    const md = "## A\n\nĐoạn **đậm** và *nghiêng*.\n\n- x\n- y";
    expect(blocksToMarkdown(markdownToBlocks(md))).toBe(md);
  });
  it("kết quả luôn hợp lệ với schema admin; đoạn không ánh xạ được vẫn giữ", () => {
    const md = "```\na\n```\n\n| x |\n|---|\n\nĐoạn thường";
    const c = markdownToBlocks(md);
    expect(c.blocks.map((b) => b.type)).toEqual(["legacy_markdown", "paragraph"]);
    expect(parseNewsContent(c, "admin").ok).toBe(true);
  });
  it("còn dấu _ trong từ ⇒ giữ nguyên văn (an toàn); rỗng ⇒ không khối", () => {
    expect(types("tên_biến_dài là gì")).toEqual(["legacy_markdown"]);
    expect(markdownToBlocks("").blocks).toEqual([]);
  });
});
