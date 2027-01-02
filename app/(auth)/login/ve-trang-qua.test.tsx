// @vitest-environment jsdom
/** [VTQ-*] Huỷ / lỗi ở Google ⇒ `/login?error=…` đưa về ĐÚNG trang quà vừa đứng; mọi lượt vào /login khác giữ nguyên. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BaoChuaDangNhap } from "@/components/public/goc-gia-dinh/bao-chua-dang-nhap";
import { CHU_CHUA_DANG_NHAP_XONG, danhDauDuongVe, duongVeHopLe, layDuongVe } from "@/lib/goc-gia-dinh/vao-cong";
import { VeTrangQua } from "./ve-trang-qua";

let sang: ReturnType<typeof vi.fn>;
const dung = (pathname: string, search = "") => Object.defineProperty(window, "location", { configurable: true, value: { pathname, search, replace: sang } });

beforeEach(() => {
  sang = vi.fn();
  window.sessionStorage.clear();
  dung("/login", "?error=OAuthCallbackError"); // không để `replace` của ca trước còn nằm lại
});
afterEach(cleanup);

describe("[VTQ-01] về đúng trang", () => {
  it.each([["/disc/bat-dau", ""], ["/suc-khoe", ""], ["/tu-sach", "?vao=cong&sach=12"], ["/goc-gia-dinh/qua/tu-sach", ""]])("%s%s ⇒ quay về đó một lần, trang quà hiện một dòng rồi thôi", (p, q) => {
    dung(p, q);
    danhDauDuongVe();
    dung("/login", "?error=OAuthCallbackError");
    render(<VeTrangQua />);
    expect(sang.mock.calls).toEqual([[p + q]]);
    cleanup();
    render(<VeTrangQua />);
    expect(sang).toHaveBeenCalledTimes(1);

    dung(p, q);
    render(<BaoChuaDangNhap daVao={false} />);
    expect(screen.getByRole("status").textContent).toBe(CHU_CHUA_DANG_NHAP_XONG);
    cleanup();
    render(<BaoChuaDangNhap daVao={false} />);
    expect(screen.queryByRole("status")).toBeNull();
  });
  it("React chạy effect hai lần vẫn chỉ chuyển một lần và vẫn hiện dòng báo", () => {
    dung("/disc");
    danhDauDuongVe();
    render(<StrictMode><VeTrangQua /></StrictMode>);
    expect(sang).toHaveBeenCalledTimes(1);
    dung("/disc");
    render(<StrictMode><BaoChuaDangNhap daVao={false} /></StrictMode>);
    expect(screen.getByRole("status")).toBeTruthy();
  });
});

describe("[VTQ-02] không có dấu / dấu hỏng ⇒ ở lại /login như cũ", () => {
  it("vào thẳng /login; trang ngoài danh sách không để dấu; quá 30 phút thì bỏ", () => {
    dung("/login");
    render(<VeTrangQua />);
    dung("/portal/hoc-phi");
    danhDauDuongVe();
    render(<VeTrangQua />);
    expect(sang).not.toHaveBeenCalled();
    dung("/disc");
    danhDauDuongVe(1_000);
    expect(layDuongVe(1_000 + 31 * 60_000)).toBeNull();
    render(<BaoChuaDangNhap daVao={false} />);
    expect(screen.queryByRole("status")).toBeNull();
  });
  it.each(["//la.vn/disc", "https://la.vn/disc", "/disc/../admin", "/disc/%2e%2e/admin", "/discx", "/disc\\@la.vn", "/admin", "javascript:alert(1)", "", null])("đường «%s» bị từ chối, kể cả khi ai đó sửa bộ nhớ của tab", (duong) => {
    expect(duongVeHopLe(duong)).toBe(false);
    window.sessionStorage.setItem("sata.duong-ve.v1", JSON.stringify({ t: Date.now(), d: duong, ls: {} }));
    render(<VeTrangQua />);
    expect(sang).not.toHaveBeenCalled();
  });
  it("dòng báo chỉ hiện ở đúng trang đã rời", () => {
    dung("/disc");
    danhDauDuongVe();
    layDuongVe();
    dung("/tu-sach");
    render(<BaoChuaDangNhap daVao={false} />);
    expect(screen.queryByRole("status")).toBeNull();
  });
  it("đã đăng nhập thì mở trang quà xoá dấu cũ: lượt lỗi về sau không bị kéo lại đây", () => {
    dung("/tu-sach");
    danhDauDuongVe();
    render(<BaoChuaDangNhap daVao />);
    expect(layDuongVe()).toBeNull();
  });
});

describe("[VTQ-03] dây nối /login", () => {
  it("chỉ dựng khi MÁY CHỦ thấy lỗi của Google (không phải sai mật khẩu), ở cả hai bản giao diện; không thêm gì vào HTML, trang không đọc useSearchParams", () => {
    const ma = readFileSync(resolve(process.cwd(), "app/(auth)/login/page.tsx"), "utf8");
    expect(ma.match(/\{googleHong && <VeTrangQua \/>\}/g)).toHaveLength(2);
    expect(ma).toMatch(/const googleHong = google !== null && typeof q\.error === "string" && q\.error !== "CredentialsSignin";/);
    expect(renderToString(<VeTrangQua />)).toBe("");
    expect(renderToString(<BaoChuaDangNhap daVao={false} />)).toBe("");
    expect(readFileSync(resolve(process.cwd(), "app/(auth)/login/ve-trang-qua.tsx"), "utf8")).not.toMatch(/useSearchParams/);
  });
});
