// @vitest-environment jsdom
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Hero, type HeroProps } from "./index";
import { heroTrangChuProps } from "./dinh-nghia";

vi.mock("@/components/public/pub-design/pub-anh", () => ({
  PubAnh: ({ vt, alt, priority, loading }: { vt?: string; alt: string; priority?: boolean; loading?: string }) => (
    <span role="img" aria-label={alt} data-vt={vt} data-priority={String(priority === true)} data-loading={loading ?? "auto"} />
  ),
}));
vi.mock("../../../ui/nut", () => ({
  Nut: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

const MOT_ANH: HeroProps = {
  nhan: "Lớp Robotics tại Đà Nẵng",
  tieuDe: ["SATA ROBO", "CÙNG CON HỌC ROBOTICS"],
  moTa: "Con tự lắp và lập trình robot.",
  anh: { loai: "thiet-ke", id: "4e64fe8d1416507464a6f0265d287e76", vt: "trang-chu/hero/anh-chinh" },
  anhAlt: "Học viên tại vòng chung kết Robotics",
  chuThichAnh: "Vòng chung kết Robotics",
  hanhDongChinh: { nhan: "Đăng ký học thử", href: "/lien-he?free-trial=true" },
  hanhDongPhu: { nhan: "Xem các khoá học", href: "/khoa-hoc" },
};
const ANH_THEM: NonNullable<HeroProps["anhThem"]> = [
  {
    anh: { loai: "thiet-ke", id: "3baf3bfe1445c597a9ac1cf30f4ef9b3", vt: "trang-chu/hero/trao-giai" },
    anhAlt: "Học viên tại lễ trao giải Robotics",
    chuThichAnh: "Lễ trao giải Robotics",
  },
  {
    anh: { loai: "thiet-ke", id: "85fbe2407f3b02e50e40d7e94d1c1bb3", vt: "trang-chu/hero/lop-hoc" },
    anhAlt: "Giáo viên hướng dẫn học viên lập trình",
    chuThichAnh: "Giáo viên hướng dẫn học viên",
  },
];
const BA_ANH: HeroProps = { ...MOT_ANH, anhThem: ANH_THEM };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("[PUB3-HERO] bộ ảnh trang chủ", () => {
  it("[PUB3-HERO-01] cấu hình một ảnh cũ vẫn hợp lệ, giữ vị trí và không có nút chuyển ảnh thừa", () => {
    expect(heroTrangChuProps.safeParse(MOT_ANH).success).toBe(true);
    render(<Hero props={MOT_ANH} />);
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img").getAttribute("data-vt")).toBe("trang-chu/hero/anh-chinh");
    expect(screen.queryByRole("button", { name: "Ảnh tiếp theo" })).toBeNull();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("[PUB3-HERO-02] cả ba vị trí có trong HTML đầu; chỉ ảnh đầu hiện và được ưu tiên tải", () => {
    const html = renderToStaticMarkup(<Hero props={BA_ANH} />);
    const cay = document.createElement("div");
    cay.innerHTML = html;
    const slide = [...cay.querySelectorAll<HTMLElement>(".pub-hero-slide")];
    expect(slide).toHaveLength(3);
    expect(slide.map((s) => s.hidden)).toEqual([false, true, true]);
    const anh = [...cay.querySelectorAll("[data-vt]")];
    expect(anh.map((a) => a.getAttribute("data-vt"))).toEqual([
      "trang-chu/hero/anh-chinh",
      "trang-chu/hero/trao-giai",
      "trang-chu/hero/lop-hoc",
    ]);
    expect(anh.map((a) => a.getAttribute("data-priority"))).toEqual(["true", "false", "false"]);
    expect(anh.map((a) => a.getAttribute("data-loading"))).toEqual(["auto", "lazy", "lazy"]);
  });

  it("[PUB3-HERO-03] nút trước/sau đổi ảnh và chú thích, đi vòng hai đầu, không thay H1/CTA hay lấy mất focus", () => {
    render(<Hero props={BA_ANH} />);
    const truoc = screen.getByRole("button", { name: "Ảnh trước" });
    const sau = screen.getByRole("button", { name: "Ảnh tiếp theo" });
    sau.focus();
    fireEvent.click(sau);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(ANH_THEM[0]!.anhAlt);
    expect(screen.getByText("2/3 · Lễ trao giải Robotics").getAttribute("aria-live")).toBe("polite");
    expect(document.activeElement).toBe(sau);
    fireEvent.click(truoc);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(MOT_ANH.anhAlt);
    fireEvent.click(truoc);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(ANH_THEM[1]!.anhAlt);
    fireEvent.click(sau);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(MOT_ANH.anhAlt);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Đăng ký học thử" }).getAttribute("href")).toBe(MOT_ANH.hanhDongChinh.href);
    expect(screen.getByRole("link", { name: "Xem các khoá học" }).getAttribute("href")).toBe(MOT_ANH.hanhDongPhu.href);
  });

  it("[PUB3-HERO-04] ba nút số có tên, trạng thái chọn và đích aria-controls khớp ảnh được chọn", () => {
    render(<Hero props={BA_ANH} />);
    const nut = screen.getAllByRole("button", { name: /^Xem ảnh / });
    expect(nut).toHaveLength(3);
    fireEvent.click(nut[2]!);
    expect(nut.map((n) => n.getAttribute("aria-pressed"))).toEqual(["false", "false", "true"]);
    const slide = document.getElementById(nut[2]!.getAttribute("aria-controls")!);
    expect(slide?.hidden).toBe(false);
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(ANH_THEM[1]!.anhAlt);
  });

  it("[PUB3-HERO-05] không tự chuyển ảnh khi người xem chưa thao tác", () => {
    vi.useFakeTimers();
    render(<Hero props={BA_ANH} />);
    vi.advanceTimersByTime(60_000);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(MOT_ANH.anhAlt);
    expect(screen.getByRole("button", { name: /^Xem ảnh 1:/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("[PUB3-HERO-06] schema nhận tối đa hai ảnh thêm và từ chối ảnh thiếu alt", () => {
    expect(heroTrangChuProps.safeParse(BA_ANH).success).toBe(true);
    expect(heroTrangChuProps.safeParse({ ...BA_ANH, anhThem: [...ANH_THEM, ANH_THEM[0]] }).success).toBe(false);
    expect(heroTrangChuProps.safeParse({ ...BA_ANH, anhThem: [{ ...ANH_THEM[0], anhAlt: "" }] }).success).toBe(false);
  });
});
