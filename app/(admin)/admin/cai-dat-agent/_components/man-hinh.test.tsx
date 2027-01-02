// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../_actions", () => ({ luuHopThu: vi.fn(), luuZalo: vi.fn(), guiThu: vi.fn(), guiZalo: vi.fn(), xemNick: vi.fn(), timHoiThoai: vi.fn() }));

import { CAU_HINH_MAC_DINH, cheBiMat } from "@/lib/agent-caidat/cau-hinh";
import { HopThuForm } from "./hop-thu";
import { SoanThu } from "./soan-thu";
import { ZaloForm } from "./zalo";

const c = cheBiMat(CAU_HINH_MAC_DINH);
afterEach(cleanup);

describe("màn Cài đặt Agent", () => {
  it("hộp nhà đầu tư điền sẵn ir@ và báo chưa đặt mật khẩu", () => {
    render(<HopThuForm loai="nhaDauTu" hop={c.hop.nhaDauTu} duocSua />);
    expect(screen.getByDisplayValue("ir@satarobo.vn")).toBeTruthy();
    expect(screen.getByText(/chưa đặt/)).toBeTruthy();
  });

  it("chế độ chỉ xem: không có nút lưu hay gửi", () => {
    render(
      <>
        <HopThuForm loai="chung" hop={c.hop.chung} duocSua={false} />
        <ZaloForm zalo={c.zalo} duocSua={false} />
      </>,
    );
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("có form soạn thư và cảnh báo công tắc chung", () => {
    render(
      <>
        <SoanThu />
        <ZaloForm zalo={c.zalo} duocSua />
      </>,
    );
    expect(screen.getByRole("button", { name: "Gửi thư" })).toBeTruthy();
    expect(screen.getByText(/dùng CHUNG/)).toBeTruthy();
  });
});
