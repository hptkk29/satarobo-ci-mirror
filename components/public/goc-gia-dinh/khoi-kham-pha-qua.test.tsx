// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://test.satarobo.vn/suc-khoe"}
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { KhoiKhamPhaQua } from "./khoi-kham-pha-qua";
import { KhoiTaiKhoanGiaDinh } from "./khoi-tai-khoan-gia-dinh";
import type { BoKhac } from "./niem-vui-tiep-theo";

afterEach(cleanup);

const DS: BoKhac[] = [
  { nguon: "disc", ten: "Robot tính cách", soMon: 4, anh: { src: "/ggd-xem-truoc/disc-cam-nang.webp", rong: 300, cao: 400 } },
  { nguon: "suc-khoe", ten: "Bộ quà sức khỏe", soMon: 5, anh: { src: "/ggd-xem-truoc/suc-khoe-lich-30-ngay.webp", rong: 300, cao: 400 } },
  { nguon: "tu-sach", ten: "Tủ sách gia đình", soMon: 4, anh: null },
];

// Host TEST (một host, cổng ở /portal/*): CTA vào quyền lợi trong Cổng PH qua đăng nhập — HF5 §3. Ca dev/host lạ: khoi-kham-pha-qua.dev.test.tsx.
const QUA_TEST = "https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang";

describe("KhoiKhamPhaQua — [ĐẢO HF5 §3, Owner 19/12/2026] thẻ bộ quà → trang công cụ, nút «Xem các bộ quà khác» → /goc-gia-dinh (không vào Cổng PH)", () => {
  it("bien dai: có hình + danh sách bộ quà KHÁC (mỗi thẻ là link tới trang công cụ), loại bộ của chính công cụ, nút về /goc-gia-dinh, KHÔNG link sang Cổng PH", () => {
    const { container } = render(<KhoiKhamPhaQua nguon="suc-khoe" bien="dai" dsKhac={DS} />);
    expect(container.querySelector('[data-bien="dai"]')).toBeTruthy();
    expect(screen.getByRole("link", { name: /Xem các bộ quà khác/ }).getAttribute("href")).toBe("/goc-gia-dinh");
    expect(screen.queryByRole("link", { name: /Khám phá bộ quà tặng/ })).toBeNull();
    expect(container.querySelector(`a[href="${QUA_TEST}"]`)).toBeNull();
    expect(Array.from(container.querySelectorAll("a")).every((a) => a.getAttribute("href")!.startsWith("/"))).toBe(true); // mọi link cùng host ⇒ giữ cookie giới thiệu
    expect(screen.getByTestId("the-bo-qua-disc").getAttribute("href")).toBe("/disc");
    expect(screen.getByTestId("the-bo-qua-tu-sach").getAttribute("href")).toBe("/tu-sach");
    expect(screen.queryByTestId("the-bo-qua-suc-khoe")).toBeNull();
    expect(screen.getByText("Robot tính cách")).toBeTruthy();
    expect(screen.getAllByText("Tủ sách gia đình").length).toBeGreaterThan(0);
    expect(screen.queryByText("Bộ quà sức khỏe")).toBeNull(); // không tự quảng bá bộ của chính nó
    // Ảnh xem trước có kích thước khai sẵn (không nhảy bố cục).
    const anh = container.querySelector<HTMLImageElement>('img[src="/ggd-xem-truoc/disc-cam-nang.webp"]');
    expect(anh?.getAttribute("width")).toBe("300");
    expect(anh?.getAttribute("height")).toBe("400");
    // Mọi hình đều có thuộc tính alt.
    expect(Array.from(container.querySelectorAll("img")).every((i) => i.hasAttribute("alt"))).toBe(true);
  });

  it("bien dai nhưng KHÔNG có bộ quà nào khác đang bật ⇒ lùi về bản gọn: chỉ chữ + nút, không hứa quà chưa có", () => {
    const { container } = render(<KhoiKhamPhaQua nguon="tu-sach" bien="dai" dsKhac={[]} />);
    expect(container.querySelector('[data-bien="gon"]')).toBeTruthy();
    expect(container.querySelectorAll("img").length).toBe(0);
    expect(screen.queryByText("Niềm vui chưa dừng lại ở đây!")).toBeNull();
    expect(screen.getByRole("link", { name: /Xem các bộ quà khác/ }).getAttribute("href")).toBe("/goc-gia-dinh");
  });

  it("danh sách chỉ có chính bộ của công cụ ⇒ cũng lùi về bản gọn", () => {
    const { container } = render(<KhoiKhamPhaQua nguon="disc" bien="dai" dsKhac={[DS[0]!]} />);
    expect(container.querySelector('[data-bien="gon"]')).toBeTruthy();
  });

  it("bien gon: một nút, không hình, kể cả khi có danh sách", () => {
    const { container } = render(<KhoiKhamPhaQua nguon="disc" bien="gon" dsKhac={DS} />);
    expect(container.querySelectorAll("img").length).toBe(0);
    expect(screen.getAllByRole("link").length).toBe(1);
    expect(container.textContent).not.toMatch(/tài khoản/i);
  });

  it("mặc định là bản dai; gốc mang lớp token ggd2 (không phụ thuộc trang quanh nó)", () => {
    const { container } = render(<KhoiKhamPhaQua nguon="disc" dsKhac={DS} />);
    expect(container.querySelector('[data-bien="dai"]')).toBeTruthy();
    expect(container.querySelector("section.ggd-nv.ggd2")).toBeTruthy();
  });
});

describe("KhoiTaiKhoanGiaDinh — lời mời nhẹ", () => {
  it("thông điệp trung tính (không «chỉ dành cho PH có con»), không form, không hứa thứ chưa có", () => {
    const { container } = render(<KhoiTaiKhoanGiaDinh />);
    expect(screen.getByRole("heading", { name: /Tài khoản gia đình/ })).toBeTruthy();
    expect(container.textContent).toContain("Tài khoản gia đình Sata Robo giúp ba mẹ giữ quà và hồ sơ của gia đình ở một nơi.");
    expect(container.textContent).toMatch(/chưa có tài khoản vẫn nhận quà và hồ sơ qua Góc gia đình và email/);
    expect(container.textContent).not.toMatch(/chỉ dành cho|Nếu con đang học tại Sata Robo, ba mẹ có thể kích hoạt/);
    expect(container.querySelectorAll("input, button, form").length).toBe(0);
    expect(container.textContent).not.toMatch(/đồng bộ|miễn phí trọn đời|tự đăng ký|tự về/i);
  });

  it("host TEST ⇒ hai liên kết tới đích đã đo trên TEST (quà qua /login?callbackUrl=/portal/qua-tang, kích hoạt /kich-hoat) — dev/host lạ xem .dev.test", () => {
    render(<KhoiTaiKhoanGiaDinh />);
    expect(screen.getByRole("link", { name: "Mở quà trong tài khoản" }).getAttribute("href")).toBe(QUA_TEST);
    expect(screen.getByRole("link", { name: "Kích hoạt tài khoản" }).getAttribute("href")).toBe("https://test.satarobo.vn/kich-hoat");
  });
});
