/**
 * [SK-CHS-01] `/suc-khoe?mo=so-gia-dinh` mở Sổ gia đình, còn lại mở trang công cụ — cùng `boQua` (chọn màn ở trình duyệt, 18/12/2026).
 */
import { isValidElement, type ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ ts: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => h.ts }));

import { CauVaoCong } from "@/components/public/goc-gia-dinh/cau-vao-cong";
import { CongCuHaySo } from "./cong-cu-hay-so";
import { SoGiaDinh } from "./so-gia-dinh";
import { TrangCongCu } from "./trang-cong-cu";

const bo = { nguon: "suc-khoe", mon: [] } as never;

describe("[SK-CHS-01] chọn màn theo ?mo", () => {
  it.each([
    ["mo=so-gia-dinh", SoGiaDinh],
    ["", TrangCongCu],
    ["mo=khac", TrangCongCu],
  ])("?%s", (qs, man) => {
    h.ts = new URLSearchParams(qs);
    const el = CongCuHaySo({ boQua: bo }) as ReactElement<{ boQua: unknown }>;
    expect(isValidElement(el)).toBe(true);
    // Trang công cụ nằm trong chặng chuyển tiếp vào Cổng (`?vao=cong`, 29/12/2026); Sổ gia đình thì không.
    const trong = el.type === CauVaoCong ? ((el.props as unknown as { children: typeof el }).children) : el;
    expect(trong === el).toBe(man === SoGiaDinh);
    expect(trong.type).toBe(man);
    expect(trong.props.boQua).toBe(bo);
  });
});
