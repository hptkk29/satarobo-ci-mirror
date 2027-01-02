import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  bat: true,
  phien: null as null | { user: { id: string; role: string } },
  loiPhien: false,
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: () => h.notFound() }));
vi.mock("next/link", () => ({ default: (p: { href: string; children?: ReactNode }) => ({ type: "a", props: { href: p.href, children: p.children } }) }));
vi.mock("@/lib/flags", () => ({ isPhTuDangKyEnabled: () => h.bat }));
vi.mock("@/lib/auth", () => ({ auth: async () => (h.loiPhien ? Promise.reject(new Error("x")) : h.phien) }));
vi.mock("@/components/public/goc-gia-dinh/v2/form-tao-tai-khoan", () => ({ FormTaoTaiKhoanGiaDinh: function FormTaoTaiKhoanGiaDinh() { return null; } }));

import Page, { metadata } from "./page";

beforeEach(() => {
  h.bat = true;
  h.phien = null;
  h.loiPhien = false;
  h.notFound.mockClear();
});

/** Duyệt cây phần tử (không cần DOM) và gom tên kiểu + thuộc tính. */
function duyet(n: ReactNode, ra: { ten: string; props: Record<string, unknown> }[] = []) {
  if (n === null || n === undefined || typeof n === "boolean" || typeof n === "string" || typeof n === "number") return ra;
  if (Array.isArray(n)) {
    n.forEach((x) => duyet(x, ra));
    return ra;
  }
  const e = n as ReactElement<{ children?: ReactNode } & Record<string, unknown>>;
  const ten = typeof e.type === "string" ? e.type : (e.type as { name?: string }).name ?? "?";
  ra.push({ ten, props: e.props as Record<string, unknown> });
  duyet(e.props?.children, ra);
  return ra;
}
const chu = (n: ReactNode): string => JSON.stringify(n);

describe("[FA2-TRANG] /goc-gia-dinh/tao-tai-khoan", () => {
  it("[FA2-TRANG-01] cờ V2 tắt ⇒ 404", async () => {
    h.bat = false;
    await expect(Page()).rejects.toThrow("NEXT_NOT_FOUND");
  });
  it("[FA2-TRANG-02] chưa đăng nhập ⇒ có form, KHÔNG có khối «đã có tài khoản»", async () => {
    const cay = duyet(await Page());
    expect(cay.some((x) => x.ten === "FormTaoTaiKhoanGiaDinh")).toBe(true);
    expect(cay.some((x) => x.props["data-testid"] === "tao-tk-da-co")).toBe(false);
  });
  it("[FA2-TRANG-03] ĐÃ đăng nhập (PH) ⇒ KHÔNG form; hiện «đã có tài khoản» + lối vào kho quà", async () => {
    h.phien = { user: { id: "u1", role: "PARENT" } };
    const kq = await Page();
    const cay = duyet(kq);
    expect(cay.some((x) => x.ten === "FormTaoTaiKhoanGiaDinh")).toBe(false);
    expect(cay.some((x) => x.props["data-testid"] === "tao-tk-da-co")).toBe(true);
    expect(chu(kq)).toContain("/portal/qua-tang");
  });
  it("[FA2-TRANG-04] đã đăng nhập vai khác ⇒ KHÔNG form, KHÔNG lối vào kho quà của PH", async () => {
    h.phien = { user: { id: "u2", role: "ADMIN" } };
    const kq = await Page();
    expect(duyet(kq).some((x) => x.ten === "FormTaoTaiKhoanGiaDinh")).toBe(false);
    expect(chu(kq)).not.toContain("/portal/qua-tang");
  });
  it("[FA2-TRANG-05] lỗi đọc phiên ⇒ coi như chưa đăng nhập (hiện form), không ném", async () => {
    h.loiPhien = true;
    expect(duyet(await Page()).some((x) => x.ten === "FormTaoTaiKhoanGiaDinh")).toBe(true);
  });
  it("[FA2-TRANG-06] noindex", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
