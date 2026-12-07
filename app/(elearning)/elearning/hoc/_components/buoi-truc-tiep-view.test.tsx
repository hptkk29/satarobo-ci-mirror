/**
 * [BTV-*] Màn buổi trực tiếp theo Figma 309:5418 / 309:5772 — chỉ vẽ thứ dữ liệu có; không có nút nào.
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { BuoiTrucTiepView } from "./buoi-truc-tiep-view";
import type { BuoiTrucTiep } from "@/lib/elearning/buoi-truc-tiep";

afterEach(cleanup);
const NGAY = new Date("2026-11-16T00:00:00.000Z");
const chua: BuoiTrucTiep = { daDiemDanh: false, ngayBuoi: NGAY, luc: null, nguoiGhi: null };
const roi: BuoiTrucTiep = { daDiemDanh: true, ngayBuoi: NGAY, luc: new Date("2026-11-16T10:05:00.000Z"), nguoiGhi: "Huỳnh Gia Phát" };

describe("[BTV-01] chưa điểm danh", () => {
  it("banner «Hoàn thành khi người phụ trách ghi bạn có mặt», thẻ «Điểm danh» + nhãn «Chưa điểm danh»; KHÔNG nút nào; KHÔNG bảng «Người ghi»", () => {
    render(<BuoiTrucTiepView buoi={chua} />);
    expect(screen.getByText("Hoàn thành khi người phụ trách ghi bạn có mặt")).toBeTruthy();
    expect(screen.getByText("Chưa điểm danh")).toBeTruthy();
    expect(screen.getByText(/Buổi học ngày 16\/11\/2026/)).toBeTruthy();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryByText(/tự mở/)).toBeNull(); // không hứa quy tắc khoá bài chưa xác minh
    expect(screen.queryByText("Người ghi")).toBeNull(); // đối chứng ÂM
    expect(screen.queryByText("Bạn đã được ghi có mặt")).toBeNull();
  });
  it("không có ngày buổi ⇒ không in «undefined»/«null»", () => {
    const { container } = render(<BuoiTrucTiepView buoi={{ ...chua, ngayBuoi: null }} />);
    expect(container.textContent).not.toMatch(/undefined|null/);
    expect(screen.queryByText(/Buổi học ngày/)).toBeNull();
  });
});

describe("[BTV-02] đã điểm danh", () => {
  it("banner xanh + bảng Trạng thái / Người ghi / Thời điểm (giờ VN 17:05) / Buổi học ngày; KHÔNG hàng «Địa điểm» (không có cột dữ liệu)", () => {
    const { container } = render(<BuoiTrucTiepView buoi={roi} />);
    expect(screen.getByText("Bạn đã được ghi có mặt")).toBeTruthy();
    const bang = within(container.querySelector("dl") as HTMLElement);
    expect(bang.getByText("Có mặt")).toBeTruthy();
    expect(bang.getByText("Huỳnh Gia Phát")).toBeTruthy();
    expect(bang.getByText("16/11, 17:05")).toBeTruthy(); // 10:05Z = 17:05 giờ VN
    expect(bang.getByText("16/11/2026")).toBeTruthy();
    expect(screen.queryByText("Địa điểm")).toBeNull();
    expect(screen.queryByText("Chưa điểm danh")).toBeNull(); // đối chứng ÂM
  });
  it("không đọc được tên người ghi ⇒ bỏ hàng «Người ghi», không in null", () => {
    const { container } = render(<BuoiTrucTiepView buoi={{ ...roi, nguoiGhi: null }} />);
    expect(screen.queryByText("Người ghi")).toBeNull();
    expect(container.textContent).not.toMatch(/null/);
  });
});
