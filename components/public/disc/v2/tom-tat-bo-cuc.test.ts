// [HF4b-F1] Màn TÓM TẮT DISC không được thừa hưởng lệch 560px của hồ sơ đầy đủ: «Câu hỏi tối nay» và lời rào bị bóp còn ≈0–60px ở desktop (W6 đo 02/12).
// Đây là kiểm cấp mã nguồn CSS (jsdom không bố cục); cảnh đo thật ở trình duyệt do W6 làm sau khi deploy.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/disc-v2.css"), "utf8");
const LUAT_CU_PADDING = ".page .dv2-hanh .dv2-kq:not(.dv2-them)>:is(section:not(.dv2-kq-ban-do),p[data-testid]){padding-left:calc(var(--kq-le) + 560px)}";
const LUAT_CU_MARGIN = ".page .dv2-hanh .dv2-kq:not(.dv2-them)>.dv2-viec{margin-left:calc(var(--kq-le) + 560px);margin-bottom:56px}";

describe("[HF4b-F1] bố cục màn tóm tắt DISC ≥861px", () => {
  it("hai luật 560px của hồ sơ đầy đủ vẫn còn (không phá hồ sơ đầy đủ)", () => {
    expect(css).toContain(LUAT_CU_PADDING);
    expect(css).toContain(LUAT_CU_MARGIN);
  });
  it("`.dv2-tom-tat` có luật riêng, đặt SAU hai luật cũ, thẳng cột chữ khối Robot (520px), không cộng 560px", () => {
    const luatPadding = ".page .dv2-hanh .dv2-tom-tat .dv2-kq:not(.dv2-them)>:is(section:not(.dv2-kq-ban-do),p[data-testid]){padding-left:calc(var(--kq-le) + 520px)";
    const luatMargin = ".page .dv2-hanh .dv2-tom-tat .dv2-kq:not(.dv2-them)>section.dv2-viec{margin-left:calc(var(--kq-le) + 520px)";
    for (const luat of [luatPadding, luatMargin]) {
      expect(css, luat).toContain(luat);
      expect(css.indexOf(luat), luat).toBeGreaterThan(css.indexOf(LUAT_CU_MARGIN));
    }
    const khoiMoi = css.slice(css.indexOf(luatPadding));
    expect(khoiMoi.split("\n").slice(0, 2).join("\n")).not.toContain("560px");
  });
  it("luật mới nằm trong @media (min-width:861px) cùng luật cũ", () => {
    const dauKhoi = css.lastIndexOf("@media (min-width:861px){", css.indexOf(LUAT_CU_MARGIN));
    const cuoiKhoi = css.indexOf("\n}\n", css.indexOf(LUAT_CU_MARGIN));
    const trong = css.slice(dauKhoi, cuoiKhoi);
    expect(trong).toContain(".dv2-tom-tat .dv2-kq:not(.dv2-them)>section.dv2-viec{margin-left:calc(var(--kq-le) + 520px)");
  });
});
