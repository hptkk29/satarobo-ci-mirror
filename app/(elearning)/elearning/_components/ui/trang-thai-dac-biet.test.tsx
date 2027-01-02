/**
 * [TTD-*] Trạng thái đặc biệt theo Figma 311:4661: mỗi kiểu có ô biểu tượng màu + NHÃN LOẠI chữ + tiêu đề + mô tả; cấp tiêu đề chọn được;
 * và các chỗ gặp thật (cửa vào · lỗi tải · chưa được giao · cần xác nhận · bài chưa có đề) đều vẽ bằng thẻ này.
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { KHUON_TRANG_THAI, TrangThaiDacBiet, type KieuTrangThai } from "./trang-thai-dac-biet";

afterEach(cleanup);
const TAT_CA = Object.keys(KHUON_TRANG_THAI) as KieuTrangThai[];

describe("[TTD-01] nhãn loại + màu", () => {
  it.each(TAT_CA)("%s: nhãn loại bằng chữ hiện trên thẻ (màu không đứng một mình)", (kieu) => {
    const { container } = render(<TrangThaiDacBiet kieu={kieu} />);
    // đúng phần tử nhãn (đoạn đầu tiên) — có kiểu nhãn trùng tiêu đề (vd «Chưa có dữ liệu»)
    expect(container.querySelector("section > p")?.textContent).toBe(KHUON_TRANG_THAI[kieu].nhan);
    expect(KHUON_TRANG_THAI[kieu].nhan.length).toBeGreaterThan(3);
    expect(container.querySelector("svg")).toBeTruthy();
  });
  it("nhãn của 6 kiểu trong Figma đúng nguyên văn", () => {
    const nhan = (k: KieuTrangThai) => KHUON_TRANG_THAI[k].nhan;
    expect([nhan("chan-cua-vao"), nhan("can-xac-nhan"), nhan("chua-duoc-giao"), nhan("loi-tai"), nhan("chua-san-sang"), nhan("qua-han")]).toEqual([
      "Chặn ở cửa vào",
      "Trước bài đầu tiên",
      "Chưa được giao",
      "Lỗi tải",
      "Bài chưa sẵn sàng",
      "Khoá quá hạn",
    ]);
  });
});

describe("[TTD-02] cấp tiêu đề", () => {
  it("mặc định h2; cap=1 ⇒ h1 (trang chỉ có thẻ này)", () => {
    render(<TrangThaiDacBiet kieu="qua-han" />);
    expect(screen.getByRole("heading", { level: 2 })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    cleanup();
    render(<TrangThaiDacBiet kieu="qua-han" cap={1} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Khoá đã quá hạn");
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
  });
});

describe("[TTD-W] dây nối: chỗ gặp thật dùng thẻ này", () => {
  const doc = (f: string) =>
    readFileSync(join(process.cwd(), f), "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
  const E = "app/(elearning)/elearning/";
  const dem = (s: string, t: string) => s.split(t).length - 1;
  it.each([
    [`${E}layout.tsx`, 'kieu="chan-cua-vao"'],
    [`${E}error.tsx`, 'kieu="loi-tai"'],
    [`${E}page.tsx`, 'kieu="chua-duoc-giao"'],
    [`${E}khoa-cua-toi/page.tsx`, 'kieu="chua-duoc-giao"'],
    [`${E}hoc/[enrollmentId]/[lessonId]/page.tsx`, 'kieu="can-xac-nhan"'],
    [`${E}hoc/[enrollmentId]/[lessonId]/page.tsx`, 'kieu="chua-san-sang"'],
  ])("%s dựng %s đúng một lần", (f, t) => {
    expect(dem(doc(f), t)).toBe(1);
  });
});
