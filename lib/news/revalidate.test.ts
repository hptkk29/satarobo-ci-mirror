import { describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));

import { duongDanCongKhaiCanLamMoi, lamMoiTinTuc } from "./revalidate";

describe("revalidate tin tức (vá S-4: slug cũ + slug rỗng)", () => {
  it("đổi slug ⇒ làm mới CẢ đường cũ lẫn mới", () => {
    expect(duongDanCongKhaiCanLamMoi("moi", "cu")).toEqual([
      "/tin-tuc", "/sitemap.xml", "/tin-tuc/moi", "/tin-tuc/moi/og", "/tin-tuc/cu", "/tin-tuc/cu/og",
    ]);
  });
  it("slug rỗng/không hợp lệ KHÔNG sinh đường '/tin-tuc/' hay đường lạ", () => {
    expect(duongDanCongKhaiCanLamMoi("", null)).toEqual(["/tin-tuc", "/sitemap.xml"]);
    expect(duongDanCongKhaiCanLamMoi(undefined, "../admin")).toEqual(["/tin-tuc", "/sitemap.xml"]);
  });
  it("gọi revalidatePath cho đường chi tiết, danh sách, sitemap, chuyên mục và tag", () => {
    revalidatePath.mockClear();
    lamMoiTinTuc("a", "b");
    const goi = revalidatePath.mock.calls.map((c) => c[0]);
    expect(goi).toEqual(expect.arrayContaining(["/tin-tuc/a", "/tin-tuc/a/og", "/tin-tuc/b", "/tin-tuc/b/og", "/tin-tuc", "/sitemap.xml", "/tin-tuc/category/[slug]", "/tin-tuc/tag/[slug]"]));
  });
  it("ảnh OG của bài (cache 3600) nằm trong danh sách làm mới — gỡ/đổi/xoá bài không để OG cũ sống", () => {
    revalidatePath.mockClear();
    lamMoiTinTuc("bai-bi-go", null);
    expect(revalidatePath.mock.calls.map((c) => c[0])).toContain("/tin-tuc/bai-bi-go/og");
    expect(duongDanCongKhaiCanLamMoi("", null).some((p) => p.endsWith("/og"))).toBe(false);
  });
});
