// PS-v3 N-2 — đường dẫn public phải làm mới khi bài tin đổi.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { duongDanTinTuc, lamMoiTinTuc } from "./revalidate";

const h = vi.hoisted(() => ({ revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: h.revalidatePath }));

beforeEach(() => h.revalidatePath.mockClear());

describe("[PUB3-RV-01] duongDanTinTuc", () => {
  it("[PUB3-RV-01a] đổi slug: làm mới cả đường mới lẫn đường cũ", () => {
    expect(duongDanTinTuc({ slug: "moi", slugCu: "cu" })).toEqual(["/tin-tuc", "/sitemap.xml", "/tin-tuc/moi", "/tin-tuc/cu"]);
  });

  it("[PUB3-RV-01b] slug cũ trùng slug mới: không lặp", () => {
    expect(duongDanTinTuc({ slug: "a", slugCu: "a" })).toEqual(["/tin-tuc", "/sitemap.xml", "/tin-tuc/a"]);
  });

  it.each([{}, { slug: "" }, { slug: "  ", slugCu: null }])("[PUB3-RV-01c] slug rỗng %o: không sinh «/tin-tuc/»", (bai) => {
    expect(duongDanTinTuc(bai)).toEqual(["/tin-tuc", "/sitemap.xml"]);
  });

  it("[PUB3-RV-01d] lamMoiTinTuc gọi revalidatePath đúng từng đường, một lần", () => {
    lamMoiTinTuc({ slug: "bai-1" });
    expect(h.revalidatePath.mock.calls).toEqual([["/tin-tuc"], ["/sitemap.xml"], ["/tin-tuc/bai-1"]]);
  });
});
