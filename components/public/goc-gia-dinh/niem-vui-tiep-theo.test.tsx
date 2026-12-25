// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://satarobo.vn/goc-gia-dinh/qua/disc"}
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NiemVuiTiepTheo, type BoKhac } from "./niem-vui-tiep-theo";

afterEach(cleanup);

const DS: BoKhac[] = [
  { nguon: "suc-khoe", ten: "Bộ quà sức khỏe", soMon: 5, anh: { src: "/ggd-xem-truoc/suc-khoe-lich-30-ngay.webp", rong: 480, cao: 360 } },
  { nguon: "tu-sach", ten: "Tủ sách gia đình", soMon: 4, anh: null },
];

describe("«Niềm vui chưa dừng lại ở đây!» (Owner 01/12)", () => {
  it("đúng tiêu đề, mô tả, [ĐẢO 19/12/2026] thẻ bộ quà → trang công cụ, nút «Xem các bộ quà khác» → /goc-gia-dinh (không sang Cổng PH); chỉ nêu bộ thật được truyền vào", () => {
    const { container } = render(<NiemVuiTiepTheo dsKhac={DS} />);
    expect(screen.getByRole("heading", { name: "Niềm vui chưa dừng lại ở đây!" })).toBeTruthy();
    expect(screen.getByText("Rất nhiều món quà khác đang đợi gia đình mình tại Sata Robo.")).toBeTruthy();
    const nut = screen.getByRole("link", { name: /Xem các bộ quà khác/ });
    expect(nut.getAttribute("href")).toBe("/goc-gia-dinh");
    expect(screen.getByRole("link", { name: /Bộ quà sức khỏe/ }).getAttribute("href")).toBe("/suc-khoe");
    expect(screen.getByRole("link", { name: /Tủ sách gia đình/ }).getAttribute("href")).toBe("/tu-sach");
    expect(container.innerHTML).not.toContain("hocvien.satarobo.vn");
    expect(screen.getByText("Bộ quà sức khỏe")).toBeTruthy();
    expect(screen.getAllByText("Tủ sách gia đình").length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(/tài khoản gia đình/i);
    // Ba hình trang trí (sticker) không có lời; ảnh xem trước món là ảnh thật ⇒ có lời tiếng Việt và kích thước khai sẵn.
    const anhXemTruoc = container.querySelector<HTMLImageElement>('img[src^="/ggd-xem-truoc/"]');
    expect(anhXemTruoc?.getAttribute("alt")).toBe("Ảnh xem trước: Bộ quà sức khỏe");
    expect(anhXemTruoc?.getAttribute("width")).toBe("480");
    expect(anhXemTruoc?.getAttribute("height")).toBe("360");
    const sticker = Array.from(container.querySelectorAll("img")).filter((i) => i.getAttribute("src")?.startsWith("/portal/sticker/"));
    expect(sticker.length).toBe(3);
    expect(sticker.every((i) => i.getAttribute("alt") === "")).toBe(true);
  });

  it("không có bộ quà nào khác đang bật ⇒ không vẽ gì (không hứa quà chưa có)", () => {
    const { container } = render(<NiemVuiTiepTheo dsKhac={[]} />);
    expect(container.innerHTML).toBe("");
  });
});
