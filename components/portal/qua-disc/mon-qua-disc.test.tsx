// @vitest-environment jsdom
/** [HF6-W1-MON] Adapter 5 món DISC trong Cổng PH: dựng được từng món bằng props, không cookie; món lạ ⇒ null. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("./tai-anh", () => ({ veRaPng: vi.fn(), taiVe: vi.fn(), taiTepTuRoute: vi.fn() }));

import { BO_QUA_DISC } from "@/lib/goc-gia-dinh/qua/disc";
import { hoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import { DUONG_DAN_HO_SO_TRONG_CONG, MON_DISC_TRONG_CONG, MonQuaDiscCong } from "./mon-qua-disc";

afterEach(cleanup);

describe("[HF6-W1-MON-01] đủ 5 món của bộ quà DISC", () => {
  it("danh sách món của adapter = catalog (không thêm, không thiếu quà)", () => {
    expect([...MON_DISC_TRONG_CONG]).toEqual(BO_QUA_DISC.mon.map((m) => m.id));
  });
  it.each(BO_QUA_DISC.mon.map((m) => m.id))("món %s dựng được, nằm trong khung Cổng", (id) => {
    render(<>{MonQuaDiscCong({ monId: id })}</>);
    expect(screen.getByTestId("disc-khung-cong").className).toContain("page");
  });
  it("món lạ / của nguồn khác ⇒ null (nơi gọi trả 404)", () => {
    expect(MonQuaDiscCong({ monId: "khong-co" })).toBeNull();
    expect(MonQuaDiscCong({ monId: "ebook-1" })).toBeNull();
  });
});

describe("[HF6-W1-MON-02] nội dung từng món", () => {
  it("thẻ + hình nền có nút tải; cẩm nang + 14 thử thách là tài liệu giữ nguyên (không nút tải)", () => {
    render(<>{MonQuaDiscCong({ monId: "the-suu-tam", duongTaiGoc: "/api/portal/qua-tang/tai/disc/the-suu-tam" })}</>);
    expect(screen.getByTestId("disc-the-suu-tam").querySelectorAll("button")).toHaveLength(4);
    cleanup();
    render(<>{MonQuaDiscCong({ monId: "hinh-nen", duongTaiGoc: "/api/portal/qua-tang/tai/disc/hinh-nen" })}</>);
    expect(screen.getByTestId("disc-hinh-nen").querySelectorAll("button")).toHaveLength(16);
    cleanup();
    render(<>{MonQuaDiscCong({ monId: "cam-nang" })}</>);
    expect(document.querySelectorAll(".dq-trang")).toHaveLength(1 + hoSoRobotChung().length * 2);
    expect(document.querySelectorAll("[data-testid=disc-cam-nang-o]")).toHaveLength(24);
    cleanup();
    render(<>{MonQuaDiscCong({ monId: "14-thu-thach" })}</>);
    expect(document.querySelectorAll("[data-testid=disc-thu-thach]")).toHaveLength(14);
  });
  it("hồ sơ Robot: lối vào hồ sơ riêng trong Khám phá DISC; bản chung đọc được; KHÔNG nói «gửi qua email» của Public", () => {
    render(<>{MonQuaDiscCong({ monId: "ho-so-robot" })}</>);
    expect(screen.getByTestId("disc-ho-so-cong-lk").getAttribute("href")).toBe(DUONG_DAN_HO_SO_TRONG_CONG);
    const khung = screen.getByTestId("disc-ho-so-qua-email");
    expect(khung.textContent).not.toMatch(/gửi qua liên kết bảo mật trong email|\/disc\/bat-dau/);
    expect(khung.querySelector("a[href='/disc/bat-dau']")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: hoSoRobotChung()[0]!.nhanVat }));
    expect(screen.getByTestId("disc-ho-so-chung")).toBeTruthy();
    expect(document.querySelector(".dv2-bieu")).toBeNull();
  });
});
