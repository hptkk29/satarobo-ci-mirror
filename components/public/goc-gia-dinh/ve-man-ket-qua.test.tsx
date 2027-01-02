// @vitest-environment jsdom
/** [VTQ-04] Đang xem kết quả Sức khỏe, bấm Google rồi huỷ ⇒ quay về vẫn ở ĐÚNG màn kết quả (chạy trang Sức khỏe thật), trong hạn 15 phút của trang đó. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { danhDauDuongVe, layDuongVe } from "@/lib/goc-gia-dinh/vao-cong";
import { datHomNay } from "@/lib/suc-khoe/dong-co-goc";
import { NOI_DUNG } from "../suc-khoe/v2/noi-dung";
import { TrangCongCu } from "../suc-khoe/v2/trang-cong-cu";
import { CungCapTaiKhoan } from "./tai-khoan-context";

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => null }));
vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: vi.fn() }));
vi.mock("../suc-khoe/suc-khoe-trang", () => ({ SucKhoeTrang: () => null }));

const BO = boQuaDangBat("suc-khoe")!;
beforeAll(() => (datHomNay as (s: string | null) => void)("2026-11-30"));
afterAll(() => (datHomNay as (s: string | null) => void)(null));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.UTC(2026, 11, 1, 2, 0, 0));
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/suc-khoe");
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const ve = () =>
  render(
    <CungCapTaiKhoan giaTri={{ kieu: "khach", google: { kieu: "gui" }, email: true }}>
      <TrangCongCu boQua={BO} coWho />
    </CungCapTaiKhoan>,
  );
const man = () => document.querySelector(".skv-cc")?.getAttribute("data-man") ?? "danh-sach";
function xemKetQua() {
  ve();
  fireEvent.click(screen.getByRole("button", { name: new RegExp(NOI_DUNG["giac-ngu"].cauHoi.replace("?", "\\?")) }));
  fireEvent.change(screen.getByRole("textbox", { name: /bao nhiêu tuổi/i }), { target: { value: "8" } });
  for (let v = 0; v < 6; v++)
    for (const cau of document.querySelectorAll<HTMLElement>("[data-cau]")) {
      const o = within(cau).queryAllByRole("radio") as HTMLInputElement[];
      if (o.length && !o.some((x) => x.checked)) fireEvent.click(o[0]!);
    }
  fireEvent.click(screen.getByRole("button", { name: "Xem kết quả" }));
  expect(man()).toBe("ket-qua");
}
/** Bấm Google ⇒ rời trang ⇒ `/login?error` đưa về bằng mục lịch sử MỚI. */
function huyRoiVe(sauPhut: number) {
  danhDauDuongVe();
  window.history.replaceState(null, "", "/suc-khoe"); // cây cũ bị bỏ đi không tự lùi lịch sử
  cleanup();
  vi.setSystemTime(Date.now() + sauPhut * 60_000);
  window.history.pushState(null, "", "/login?error=OAuthCallbackError");
  const duong = layDuongVe();
  expect(duong).toBe("/suc-khoe");
  window.history.replaceState(null, "", duong);
  ve();
}

describe("[VTQ-04]", () => {
  it("huỷ rồi về ⇒ vẫn ở màn kết quả, có dòng báo", () => {
    xemKetQua();
    huyRoiVe(3);
    expect(man()).toBe("ket-qua");
    expect(screen.getByTestId("chua-dang-nhap-xong")).toBeTruthy();
  });
  it("quá hạn 15 phút của trang Sức khỏe ⇒ luật riêng tư của trang đó vẫn thắng: không tự bày kết quả cũ", () => {
    xemKetQua();
    huyRoiVe(16);
    expect(man()).toBe("danh-sach");
  });
});
