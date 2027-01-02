// @vitest-environment jsdom
// [GGD-HUB-DO] Trang tổng: một lượt xem; bấm liên kết trong thẻ mới đếm, bấm chỗ khác thì không.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const ghi = vi.hoisted(() => vi.fn());
vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: ghi }));
import { DoHub } from "./do-hub";

beforeEach(() => ghi.mockClear());
afterEach(cleanup);

it("[HD-01] xem hub + bấm thẻ", () => {
  render(
    <>
      <DoHub />
      <ul>
        <li data-diem="disc"><p>mô tả</p><a href="#x"><span>Mở DISC</span></a></li>
        <li data-diem="la"><a href="#y">lạ</a></li>
      </ul>
      <a href="#z">ngoài thẻ</a>
      <a href="#t" data-ggd-the="tu-sach">Bắt đầu</a>
      <span data-ggd-auth=""><a href="#k">Tạo tài khoản</a></span>
    </>,
  );
  expect(ghi.mock.calls).toEqual([["gift_hub_view", { tinhNang: "chung" }]]);
  for (const t of ["mô tả", "lạ", "ngoài thẻ"]) fireEvent.click(screen.getByText(t));
  expect(ghi).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("Mở DISC"));
  expect(ghi.mock.calls[1]).toEqual(["gift_card_click", { tinhNang: "disc" }]);
  fireEvent.click(screen.getByText("Bắt đầu"));
  expect(ghi.mock.calls[2]).toEqual(["gift_card_click", { tinhNang: "tu-sach" }]);
  fireEvent.click(screen.getByText("Tạo tài khoản"));
  expect(ghi.mock.calls[3]).toEqual(["auth_start", { tinhNang: "chung" }]);
});
