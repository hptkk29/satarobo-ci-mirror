// @vitest-environment jsdom
/** [GGD-SK-CONG-05] HF6 W2: 5 món Sức khỏe đã cắm vào registry kho quà Cổng PH theo hợp đồng W5 (màn riêng của cổng, không rơi về renderer công khai). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

vi.mock("server-only", () => ({}));

import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { manMonKho } from "@/components/portal/kho-qua/registry";
import { KHO_QUA_SUC_KHOE } from "@/components/portal/kho-qua/bo/suc-khoe";
import { TAI_SUC_KHOE } from "@/lib/portal/kho-qua/tai/suc-khoe";

afterEach(cleanup);
const MON = boQuaDangBat("suc-khoe")!.mon;

describe("[GGD-SK-CONG-05] kho quà ↔ gói Sức khỏe", () => {
  it("đúng 5 món của catalog, không thừa, không thiếu", () => {
    expect(MON).toHaveLength(5);
    expect(Object.keys(KHO_QUA_SUC_KHOE).sort()).toEqual(MON.map((m) => m.id).sort());
  });
  it.each(MON.map((m) => [m.id, m] as const))("%s: kho dùng màn Cổng PH (không rơi về renderer công khai) và dựng được trang A4", (id, mon) => {
    const man = manMonKho("suc-khoe", id);
    expect(man?.loai).toBe("cong");
    if (man?.loai !== "cong") throw new Error(`${id}: không phải màn cổng`);
    const R = man.R as (typeof KHO_QUA_SUC_KHOE)[string];
    const { container } = render(<R nguon="suc-khoe" mon={mon} quyen={{ xem: true, tai: false, duongTaiGoc: null }} />);
    expect(container.querySelector(".skq-cong .ggd-trang-in")).not.toBeNull();
    expect(container.textContent).not.toMatch(/lorem|sắp có|TODO/i);
  });
  it("món in bằng mã: không có nguồn tải riêng (tải = in trên trang chi tiết), nên không mở route tải thừa", () => {
    expect(Object.keys(TAI_SUC_KHOE)).toEqual([]);
  });
});
