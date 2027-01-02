/**
 * [FKH-01..04] Form tạo/sửa khoá Online — Figma 324:14452: các ô gom vào THẺ có tiêu đề (Thông tin chính · Phân loại · SEO · Giá và thời hạn).
 * CHỈ bố cục: tên ô, thứ tự gửi và dữ liệu gửi đi không đổi.
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { FormKhoa, type KhoaSua } from "./form-khoa";

const tao = vi.hoisted(() =>
  vi.fn(async (_: unknown) => ({
    ok: true as const,
    data: { courseId: "c1" },
  })),
);
const sua = vi.hoisted(() =>
  vi.fn(async (_: unknown) => ({ ok: true as const, data: {} })),
);
vi.mock("../_actions", () => ({ taoKhoaAction: tao, suaKhoaAction: sua }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

afterEach(() => {
  cleanup();
  tao.mockClear();
  sua.mockClear();
});

const DM = [
  { id: "d1", name: "Lập trình", parentId: null },
  { id: "d2", name: "Lập trình robot ảo", parentId: "d1" },
];
const KHOA: KhoaSua = {
  id: "k1",
  code: "ONL-RS2",
  slug: "rs2",
  name: "RoboSim 2",
  shortDescription: "Mô tả ngắn",
  fullDescription: null,
  categoryId: "d2",
  level: "INTERMEDIATE",
  gradeFrom: 4,
  gradeTo: 5,
  listPrice: 890000,
  salePrice: 890000,
  validityMonths: 12,
  renewalEnabled: false,
  renewalPrice: null,
  seoTitle: null,
  seoDescription: null,
};
const tieuDeThe = (c: HTMLElement) =>
  [...c.querySelectorAll("fieldset > legend")].map((e) => e.textContent);

describe("Form khoá Online — thẻ nhóm ô", () => {
  it("🔴 [FKH-01] «tat-ca»: bốn thẻ đúng thứ tự Thông tin chính → Phân loại → SEO → Giá và thời hạn, mỗi thẻ là khung có viền", () => {
    const { container } = render(
      <FormKhoa cheDo="sua" khoa={KHOA} danhMuc={DM} />,
    );
    expect(tieuDeThe(container)).toEqual([
      "Thông tin chính",
      "Phân loại",
      "SEO",
      "Giá và thời hạn",
    ]);
    for (const f of container.querySelectorAll("fieldset")) {
      expect(f.className).toContain("rounded-xl");
      expect(f.className).toContain("bg-card");
    }
  });

  it("🔴 [FKH-02] ô nằm đúng thẻ: Tên/Mã/Mô tả trong «Thông tin chính», Danh mục/Cấp độ/Lớp trong «Phân loại», giá trong «Giá và thời hạn»", () => {
    const { container } = render(
      <FormKhoa cheDo="sua" khoa={KHOA} danhMuc={DM} />,
    );
    const the = (ten: string) =>
      within(
        [...container.querySelectorAll("fieldset")].find(
          (f) => f.querySelector("legend")?.textContent === ten,
        ) as HTMLElement,
      );
    for (const nhan of [
      /^Tên khoá/,
      /^Mã khoá/,
      /^Mô tả ngắn/,
      /^Giới thiệu đầy đủ/,
    ])
      expect(the("Thông tin chính").getByLabelText(nhan)).toBeTruthy();
    for (const nhan of ["Danh mục", "Cấp độ", "Dành cho lớp từ", "Đến lớp"])
      expect(the("Phân loại").getByLabelText(nhan)).toBeTruthy();
    for (const nhan of [/^Tiêu đề SEO/, /^Mô tả SEO/])
      expect(the("SEO").getByLabelText(nhan)).toBeTruthy();
    for (const nhan of [/^Giá niêm yết/, /^Giá bán/, /^Thời hạn học/])
      expect(the("Giá và thời hạn").getByLabelText(nhan)).toBeTruthy();
  });

  it("[FKH-03] phan=«thong-tin» bỏ thẻ giá; phan=«gia» chỉ còn thẻ giá (đối chứng hai chiều)", () => {
    const a = render(
      <FormKhoa cheDo="sua" khoa={KHOA} danhMuc={DM} phan="thong-tin" />,
    );
    expect(tieuDeThe(a.container)).toEqual([
      "Thông tin chính",
      "Phân loại",
      "SEO",
    ]);
    a.unmount();
    const b = render(
      <FormKhoa cheDo="sua" khoa={KHOA} danhMuc={DM} phan="gia" />,
    );
    expect(tieuDeThe(b.container)).toEqual(["Giá và thời hạn"]);
  });

  it("🔴 [FKH-05] dangThe=false (trang đã bọc form trong thẻ) ⇒ không nhóm nào tự vẽ khung — tránh thẻ-trong-thẻ", () => {
    const { container } = render(<FormKhoa cheDo="sua" khoa={KHOA} danhMuc={DM} dangThe={false} />);
    expect(tieuDeThe(container)).toEqual(["Thông tin chính", "Phân loại", "SEO", "Giá và thời hạn"]);
    for (const f of container.querySelectorAll("fieldset")) {
      expect(f.className).not.toContain("bg-card");
      expect(f.className).not.toContain("border");
    }
  });

  it("[FKH-04] dữ liệu gửi đi không đổi: sửa tên rồi Lưu ⇒ suaKhoaAction nhận đủ trường như cũ", async () => {
    render(<FormKhoa cheDo="sua" khoa={KHOA} danhMuc={DM} />);
    fireEvent.change(screen.getByLabelText(/^Tên khoá/), {
      target: { value: "RoboSim 2 mới" },
    });
    fireEvent.submit(screen.getByLabelText(/^Tên khoá/).closest("form")!);
    await waitFor(() => expect(sua).toHaveBeenCalledTimes(1));
    expect(sua.mock.calls[0]![0]).toMatchObject({
      courseId: "k1",
      name: "RoboSim 2 mới",
      categoryId: "d2",
      level: "INTERMEDIATE",
      gradeFrom: 4,
      gradeTo: 5,
      listPrice: 890000,
      salePrice: 890000,
      validityMonths: 12,
    });
  });
});
