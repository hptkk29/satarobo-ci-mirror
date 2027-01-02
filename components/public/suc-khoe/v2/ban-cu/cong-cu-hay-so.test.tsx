/**
 * [SK-CHS-01] `/suc-khoe?mo=so-gia-dinh` mở Sổ gia đình, còn lại mở trang công cụ — cùng `boQua` (chọn màn ở trình duyệt, 18/12/2026).
 */
import { isValidElement, type ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ ts: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => h.ts }));

import { CongCuHaySo } from "./cong-cu-hay-so";
import { SoGiaDinh } from "../so-gia-dinh";
import { TrangCongCu } from "./trang-cong-cu";

const bo = { nguon: "suc-khoe", mon: [] } as never;

describe("[SK-CHS-01] chọn màn theo ?mo", () => {
  it.each([
    ["mo=so-gia-dinh", SoGiaDinh],
    ["", TrangCongCu],
    ["mo=khac", TrangCongCu],
  ])("?%s", (qs, man) => {
    h.ts = new URLSearchParams(qs);
    // Trang công cụ nằm trong chặng chuyển tiếp `?vao=cong`.
    const ngoai = CongCuHaySo({ boQua: bo }) as ReactElement<{ boQua: unknown; children?: ReactElement<{ boQua: unknown }> }>;
    const el = ngoai.props.children ?? ngoai;
    expect(isValidElement(el)).toBe(true);
    expect(el.type).toBe(man);
    expect(el.props.boQua).toBe(bo);
  });
});
