// @vitest-environment node
// [DISC-CO-PH] Ma trận cờ của bản phát hành: cờ «Hiểu nhau» tắt ⇒ đúng luồng `DISC_MOI_ENABLED` đang chạy trên PROD; bật ⇒ màn mới, không phụ thuộc cờ kia.
import { afterEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactNode } from "react";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/settings/service", () => ({ getSetting: async () => ({}) }));
import TrangDisc from "./page";
import TrangBatDau from "./bat-dau/page";

const PROD: Record<string, string> = { DISC_ENABLED: "true", DISC_MOI_ENABLED: "true", DISC_BO_DE_16_ENABLED: "true", GOC_GIA_DINH_V2_ENABLED: "true", TU_SACH_ENABLED: "true", SUC_KHOE_ENABLED: "true", PUBLIC_V3_ROUTES: "disc,tu-sach,suc-khoe", DISC_GIA_DINH_V3_ENABLED: "", DISC_NGAN_HANG_ENABLED: "" };
const co = (them: Record<string, string> = {}) => Object.entries({ ...PROD, ...them }).forEach(([k, v]) => vi.stubEnv(k, v));
const ten = (n: ReactNode): string[] => (Array.isArray(n) ? n.flatMap(ten) : isValidElement<{ children?: ReactNode }>(n) ? [typeof n.type === "function" ? n.type.name : String(n.type), ...ten(n.props.children)] : []);
const landing = () => ten(TrangDisc() as ReactNode).filter((t) => /Landing|GioiThieu/.test(t));
const batDau = () => ten(TrangBatDau() as ReactNode).filter((t) => /^Trang|^HanhTrinh/.test(t));

afterEach(() => vi.unstubAllEnvs());

describe("[DISC-CO-PH]", () => {
  it("bộ cờ PROD hiện nay: landing V3 và hành trình V2 như `main`", () => {
    co();
    expect([landing(), batDau()]).toEqual([["LandingDiscV3"], ["TrangV2"]]);
  });
  it("PROD chưa mở V3 cho disc, hoặc tắt Góc gia đình V2 ⇒ landing V2; tắt DISC mới ⇒ về bản đầu", () => {
    co({ PUBLIC_V3_ROUTES: "" });
    expect(landing()).toEqual(["LandingDiscV2"]);
    co({ GOC_GIA_DINH_V2_ENABLED: "" });
    expect([landing(), batDau()]).toEqual([["LandingDiscV2"], ["TrangV2"]]);
    co({ DISC_MOI_ENABLED: "" });
    expect(landing()).toEqual(["GioiThieuDisc"]);
    expect(batDau()).not.toContain("TrangV2");
  });
  it.each(["true", ""])("bật «Hiểu nhau» (DISC mới = %j) ⇒ cả hai trang sang màn mới", (moi) => {
    co({ DISC_GIA_DINH_V3_ENABLED: "true", DISC_MOI_ENABLED: moi });
    expect([landing(), batDau()]).toEqual([["LandingNha"], ["TrangNha"]]);
  });
});
