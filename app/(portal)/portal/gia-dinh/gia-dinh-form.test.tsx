// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ push: vi.fn(), props: null as null | { khiXong: () => void; boQuaHref: string } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: h.push }) }));
vi.mock("./_actions", () => ({ luuHoSoGiaDinhAction: vi.fn() }));
vi.mock("@/components/portal/onboarding/ho-so-gia-dinh", () => ({
  HoSoGiaDinh: (p: { khiXong: () => void; boQuaHref: string }) => {
    h.props = p;
    return null;
  },
}));

import { DICH_SAU_KHI_LUU, GiaDinhForm } from "./gia-dinh-form";

const khoiTao = { hoTen: "", diaChi: "", vaiTro: null, daXacMinhSdt: false, daXacMinhEmail: true, con: [] } as never;

describe("[FA-GD-FORM-01] sau khi lưu luôn về kho quà (Owner 03/12)", () => {
  it("«Lưu và tiếp tục» ⇒ /portal/qua-tang dù `dich` của trang là đích khác; «Để sau» vẫn theo `dich`", () => {
    render(<GiaDinhForm khoiTao={khoiTao} dich="/portal" />);
    h.props!.khiXong();
    expect(h.push).toHaveBeenCalledWith("/portal/qua-tang");
    expect(DICH_SAU_KHI_LUU).toBe("/portal/qua-tang");
    expect(h.props!.boQuaHref).toBe("/portal");
  });
});
