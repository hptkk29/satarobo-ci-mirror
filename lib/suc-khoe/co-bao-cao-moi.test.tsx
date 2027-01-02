// @vitest-environment node
/**
 * [SK-CO-BC] Cờ `SUC_KHOE_BAO_CAO_MOI_ENABLED` phát hành và lùi ĐỘC LẬP: tắt ⇒ cả trang công khai lẫn trong Cổng dựng nguyên bộ màn cũ (`ban-cu`), không ghi
 * báo cáo mới; không kéo theo cờ lưu trong tài khoản, và ngược lại.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactNode } from "react";

const m = vi.hoisted(() => ({ so: { dongY: null, nguoi: [] } as unknown, tamDung: "KHONG_DUOC" as unknown, xuLy: vi.fn(async (_u: string, _yc: { viec: string }) => ({ ok: true, so: { dongY: null, nguoi: [] } })) }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/settings/service", () => ({ getSetting: async () => ({}) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }));
vi.mock("@/lib/security/cung-nguon", () => ({ chanYeuCauNgoaiTrang: () => null }));
vi.mock("@/lib/portal/nguoi-nha-may-chu", () => ({ docNguoiNhaChoSucKhoe: async () => null }));
vi.mock("@/lib/portal/phien-mien-phi", () => ({ yeuCauPhienMienPhi: async () => ({ userId: "u" }), docPhienMienPhi: async () => ({ ok: true, userId: "u" }) }));
vi.mock("@/lib/portal/so-suc-khoe", () => ({ docSoSucKhoe: async () => m.so, docSoKhiTamDung: async () => m.tamDung, duocDungSoSucKhoe: async () => true, coSoTrongTaiKhoan: async () => true, xuLySoSucKhoe: m.xuLy }));

import TrangCongKhai, { generateMetadata } from "@/app/(public)/suc-khoe/page";
import TrangCong from "@/app/(portal)/portal/suc-khoe/page";
import { POST } from "@/app/api/portal/suc-khoe/so/route";
import { CongCuHaySo } from "@/components/public/suc-khoe/v2/cong-cu-hay-so";
import { CongCuHaySo as CongCuHaySoCu } from "@/components/public/suc-khoe/v2/ban-cu/cong-cu-hay-so";
import { SucKhoeCong } from "@/components/portal/suc-khoe/suc-khoe-cong";
import { SucKhoeCongV2 } from "@/components/portal/suc-khoe/suc-khoe-cong-v2";
import { SucKhoeCong as SucKhoeCongCu } from "@/components/portal/suc-khoe/ban-cu/suc-khoe-cong";
import { SucKhoeCongV2 as SucKhoeCongV2Cu } from "@/components/portal/suc-khoe/ban-cu/suc-khoe-cong-v2";

const co = (baoCao: string, luu: string, them: Record<string, string> = {}) => {
  for (const [k, v] of Object.entries({ SUC_KHOE_ENABLED: "true", GOC_GIA_DINH_V2_ENABLED: "true", PUBLIC_V3_ROUTES: "", SUC_KHOE_BAO_CAO_MOI_ENABLED: baoCao, SUC_KHOE_LUU_MAY_CHU_ENABLED: luu, ...them })) vi.stubEnv(k, v);
};
const kieu = (n: ReactNode): unknown[] => (Array.isArray(n) ? n.flatMap(kieu) : isValidElement<{ children?: ReactNode }>(n) ? [n.type, ...kieu(n.props.children)] : []);
const gui = (viec: object) => POST(new Request("http://localhost/api/portal/suc-khoe/so", { method: "POST", body: JSON.stringify(viec) }));

beforeEach(() => m.xuLy.mockClear());
afterEach(() => vi.unstubAllEnvs());

describe("[SK-CO-BC]", () => {
  it.each([["true", true], ["", false], ["1", false], ["false", false]] as const)("trang công khai, cờ = %j ⇒ bản mới: %s, dù cờ lưu bật hay tắt", async (v, moi) => {
    for (const luu of ["true", ""]) {
      co(v, luu);
      const t = kieu(await TrangCongKhai());
      expect([t.includes(CongCuHaySo), t.includes(CongCuHaySoCu)]).toEqual([moi, !moi]);
      expect(String(generateMetadata().title)).toBe(moi ? "Báo cáo sức khỏe riêng cho từng người trong nhà" : "Sức khỏe cả nhà: công cụ giấc ngủ, vận động, dinh dưỡng");
    }
  });
  it.each([
    ["true", "true", SucKhoeCongV2],
    ["true", "", SucKhoeCong],
    ["", "true", SucKhoeCongV2Cu],
    ["", "", SucKhoeCongCu],
  ] as const)("trong Cổng: báo cáo mới = %j, lưu tài khoản = %j ⇒ đúng một màn", async (bc, luu, man) => {
    co(bc, luu);
    const e = await TrangCong();
    expect(e.type).toBe(man);
  });
  it("cờ báo cáo mới cần cả cờ Sức khỏe và Góc gia đình V2", async () => {
    co("true", "", { GOC_GIA_DINH_V2_ENABLED: "" });
    expect((await TrangCong()).type).toBe(SucKhoeCongCu);
  });
  it("API: tắt ⇒ «them-bao-cao» trả 404 và không ghi; xoá báo cáo đã lưu vẫn được", async () => {
    co("", "true");
    const baoCao = { khoa: "11111111-1111-4111-8111-111111111111" };
    const r = await gui({ viec: "them-bao-cao", nguoiId: "x", baoCao });
    expect(r.status).not.toBe(200);
    expect(m.xuLy).not.toHaveBeenCalled();
    expect((await gui({ viec: "xoa-bao-cao", id: "b1" })).status).toBe(200);
    expect(m.xuLy).toHaveBeenCalledWith("u", expect.objectContaining({ viec: "xoa-bao-cao" }));
  });
});
