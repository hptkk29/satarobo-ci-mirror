// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/components/public/goc-gia-dinh/v2/phong", () => ({ LOP_GGD2: "ggd2" }));
vi.mock("@/lib/goc-gia-dinh/su-kien", () => ({ ghiSuKien: vi.fn() }));
import { minhHoaDisc } from "@/lib/disc/hieu-nhau/minh-hoa";
import { LandingNha } from "./landing";

afterEach(() => (cleanup(), window.sessionStorage.clear()));

describe("[DISC-V3-LD] trang giới thiệu", () => {
  it("báo cáo đứng dưới nhãn minh họa, tên trung tính, không ép đăng nhập, không nêu nhóm D/I/S/C", () => {
    const { container } = render(<LandingNha moBai mau={minhHoaDisc()} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Mỗi đứa trẻ cần một cách thấu hiểu khác nhau.");
    expect(screen.getByText("Báo cáo minh họa")).toBeTruthy();
    const chu = container.textContent!;
    expect(chu).not.toMatch(/\bLan\b|\bMinh\b|\bQA\b|TEST|undefined|NaN|\d+\s?%|[Đđ]ăng nhập bằng/);
    expect(chu).not.toMatch(/nhóm [DISC]\b/);
    expect(container.querySelectorAll("input")).toHaveLength(0);
  });
  it("đổi hồ sơ mẫu và đổi câu nói đều đổi nội dung", () => {
    const { container } = render(<LandingNha moBai mau={minhHoaDisc()} />);
    const nua = () => container.querySelector(".dn-nua")!.textContent;
    const a = nua();
    fireEvent.click(screen.getByRole("button", { name: "Thử nói" }));
    const b = nua();
    fireEvent.click(screen.getByRole("button", { name: "Hồ sơ mẫu 2" }));
    expect(new Set([a, b, nua()]).size).toBe(3);
  });
  it("hai lối vào mang lựa chọn bằng neo của liên kết, không cần JavaScript; không có tham số truy vấn", () => {
    render(<LandingNha moBai mau={minhHoaDisc()} />);
    expect(screen.getByRole("link", { name: /^Con/ }).getAttribute("href")).toBe("/disc/bat-dau#con");
    expect(screen.getByRole("link", { name: /^Ba mẹ/ }).getAttribute("href")).toBe("/disc/bat-dau#ba-me");
  });
});
