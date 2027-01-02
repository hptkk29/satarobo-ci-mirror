// @vitest-environment jsdom
/** [GGD-SK-MC] HF6 W2: món thước ở Public chỉ xem + khối «Mở trong Cổng PH» (cùng đích với DISC; không đích ⇒ không link giả; chữ không hứa điều chưa có). */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ url: null as string | null, goi: [] as Array<[unknown, unknown]> }));
vi.mock("@/lib/email/mau-goc-gia-dinh/duong-dan-cong", () => ({
  urlCongPhuHuynh: (host: unknown, duong: unknown) => {
    h.goi.push([host, duong]);
    return h.url;
  },
}));

import { CHU_THUOC_IN_O_CONG, KhoiMoTrongCongSucKhoe } from "./mo-trong-cong-suc-khoe";
import { ThuocDo } from "./mon";

afterEach(() => {
  cleanup();
  h.url = null;
  h.goi = [];
});

describe("[GGD-SK-MC-01] khối «Mở trong Cổng PH» của món thước", () => {
  it("chữ đúng ý Owner và không hứa thêm (không «tải», không «in 100%»)", () => {
    expect(CHU_THUOC_IN_O_CONG).toBe("Tờ thước đo chiều cao in ở Cổng phụ huynh.");
    expect(CHU_THUOC_IN_O_CONG).not.toMatch(/tải|100%|miễn phí|tặng/i);
  });
  it("không có đích (dev/host lạ) ⇒ chỉ lời nói thật, KHÔNG link giả", () => {
    render(<KhoiMoTrongCongSucKhoe />);
    expect(screen.getByTestId("suc-khoe-mo-trong-cong").textContent).toContain(CHU_THUOC_IN_O_CONG);
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("có đích ⇒ một link đúng đích; đích hỏi theo «/qua-tang» (cùng nguồn với DISC)", () => {
    h.url = "https://hocvien.satarobo.vn/qua-tang";
    render(<KhoiMoTrongCongSucKhoe />);
    expect(screen.getByTestId("suc-khoe-mo-trong-cong-lk").getAttribute("href")).toBe(h.url);
    expect(h.goi.at(-1)![1]).toBe("/qua-tang");
  });
  it("món thước ở Public có khối này ngay trên các tờ thước (vẫn xem được trên màn hình)", () => {
    h.url = "https://hocvien.satarobo.vn/qua-tang";
    const { container } = render(<ThuocDo />);
    expect(container.firstElementChild?.getAttribute("data-testid")).toBe("suc-khoe-mo-trong-cong");
    expect(container.querySelectorAll(".skq-trang-thuoc").length).toBeGreaterThan(0);
  });
  it("CSS Public có luật cho khối, không phụ thuộc disc-v2.css", () => {
    const css = readFileSync(resolve(process.cwd(), "app/(public)/pub-design/suc-khoe-qua.css"), "utf8").replace(/\r/g, "");
    expect(css).toContain(":where(.page) .skq-mo-cong{display:grid;");
  });
});
