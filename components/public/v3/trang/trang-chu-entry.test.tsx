// PS-v3 — [PUB3-TE] trang chủ dựng qua ĐÚNG entry point `app/(public)/page.tsx` ở hai nhánh cờ, với nguồn dữ liệu mock ở TẦNG THẤP
// (`@/lib/db`, `@/lib/settings/service`) — KHÔNG thay loader (`home-loader`, binding) bằng bản giả: giá in ra phải đi qua loader thật.
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ goi: [] as string[] }));

vi.mock("@/lib/settings/service", () => ({ getSetting: async () => false }));
vi.mock("@/lib/db", () => ({
  db: new Proxy(
    {},
    {
      get: (_o, model: string) => ({
        findMany: async () => {
          h.goi.push(`${model}.findMany`);
          return model === "course" ? [{ slug: "sata3", price: 10_560_000, isPublished: true }] : [];
        },
        findFirst: async () => null,
      }),
    },
  ),
}));

import Trang from "@/app/(public)/page";
import { DungTrang } from "@/components/public/v3/dung-trang";
import { Hero } from "@/components/public/home/hero";
import { KhoaHocSection } from "@/components/public/home/khoa-hoc";

const tenCon = (cay: ReactElement<{ children: ReactNode[] }>) =>
  cay.props.children.filter((c): c is ReactElement => isValidElement(c)).map((c) => (typeof c.type === "string" ? c.type : (c.type as { name: string }).name));

beforeEach(() => {
  h.goi = [];
  for (const k of ["DISC_ENABLED", "TU_SACH_ENABLED", "SUC_KHOE_ENABLED"]) vi.stubEnv(k, "true");
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("[PUB3-TE-01] page.tsx: hai nhánh cờ route", () => {
  it("[PUB3-TE-01a] cờ route TẮT ⇒ thân V2 (Hero + mục khoá học…), KHÔNG DungTrang; dữ liệu V2 được nạp (khoá + phản hồi)", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "");
    const cay = (await Trang()) as ReactElement<{ children: ReactNode[] }>;
    const ten = tenCon(cay);
    expect(ten).toContain("Hero");
    expect(ten).toContain("KhoaHocSection");
    expect(ten).not.toContain("DungTrang");
    expect(h.goi).toEqual(expect.arrayContaining(["course.findMany", "testimonial.findMany"]));
  });

  it("[PUB3-TE-01b] cờ route BẬT ⇒ DungTrang thay Hero + tám mục; KHÔNG nạp phản hồi (nguồn V2 đã bỏ); giá đi qua loader THẬT và ra đúng 880.000đ", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "trang-chu");
    const cay = (await Trang()) as ReactElement<{ children: ReactNode[] }>;
    const ten = tenCon(cay);
    expect(ten).toContain("DungTrang");
    expect(ten).not.toContain("Hero");
    expect(ten).not.toContain("KhoaHocSection");
    expect(h.goi).not.toContain("testimonial.findMany");
    const dt = cay.props.children.find((c): c is ReactElement<Parameters<typeof DungTrang>[0]> => isValidElement(c) && c.type === DungTrang)!;
    const html = renderToStaticMarkup(<>{await DungTrang(dt.props)}</>);
    expect(html).toContain('data-pub3="trang-chu"');
    expect(html).toContain("880.000đ");
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(h.goi.filter((x) => x === "course.findMany").length).toBeGreaterThanOrEqual(1);
  });

  it("[PUB3-TE-01c] ĐỐI CHỨNG: hai nhánh thật sự khác nhau (Hero V2 là phần tử riêng, không lọt sang nhánh V3)", async () => {
    vi.stubEnv("PUBLIC_V3_ROUTES", "trang-chu");
    const cay = (await Trang()) as ReactElement<{ children: ReactNode[] }>;
    expect(cay.props.children.some((c) => isValidElement(c) && (c.type === Hero || c.type === KhoaHocSection))).toBe(false);
  });
});
