// [GGD-ROBOT-CU] Ba món Robot cũ không nằm trong luồng ba món quà khi DISC V3 bật; tắt cờ thì nguyên như trước; không đụng bộ khác.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/settings/service", () => ({ getSetting: async () => ({}) }));
import { boQuaBayChoNguoiDaNhan, boQuaChoNguoiDaNhan, boQuaDeMoiVaCapMoi, timMonChoNguoiDaNhan } from "../cau-hinh";
import { dungKhoQua } from "@/lib/portal/kho-qua/danh-sach";
import { boQuaDangBat } from "./catalog";

afterEach(() => vi.unstubAllEnvs());
const co = (v3: boolean) => {
  vi.stubEnv("DISC_ENABLED", "true");
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
  vi.stubEnv("DISC_GIA_DINH_V3_ENABLED", String(v3));
};
const kho = async () => {
  const ds = await dungKhoQua({ bo: { disc: boQuaDangBat("disc")!, "tu-sach": boQuaDangBat("tu-sach")! }, quyen: { duocCap: ["disc", "tu-sach"], daXacMinhSdt: false } as never, host: null });
  return Object.fromEntries(ds.map((b) => [b.nguon, b.mon]));
};

describe("[GGD-ROBOT-CU]", () => {
  it("V3 bật: lời mời và kho không còn món Robot, không còn chữ «qua email»; gia đình đã nhận vẫn mở được đường dẫn cũ", async () => {
    co(true);
    const moi = await boQuaDeMoiVaCapMoi("disc");
    expect(moi!.mon.map((m) => m.id)).toEqual(["cam-nang", "14-thu-thach"]);
    const k = await kho();
    expect(k.disc!.map((m) => m.id)).toEqual(["cam-nang", "14-thu-thach"]);
    expect(JSON.stringify([moi, k.disc])).not.toMatch(/Robot|email/i);
    expect((await boQuaChoNguoiDaNhan("disc"))!.mon.map((m) => m.id)).toContain("ho-so-robot");
  });
  it("V3 tắt: đủ năm món như trước", async () => {
    co(false);
    expect((await boQuaDeMoiVaCapMoi("disc"))!.mon).toHaveLength(5);
    expect((await kho()).disc).toHaveLength(5);
  });
  it.each([true, false])("Tủ sách (cờ DISC V3 = %s): «Màn Robot nâng cao» ra khỏi mọi chỗ mời và bày; Robot giấy đứng cuối, là STEM bổ sung; đường dẫn cũ vẫn mở", async (v3) => {
    co(v3);
    vi.stubEnv("TU_SACH_ENABLED", "true");
    const mong = ["30-thu-thach", "21-stem", "khong-may-tinh", "robot-giay"];
    const moi = (await boQuaDeMoiVaCapMoi("tu-sach"))!;
    for (const ds of [moi.mon, (await kho())["tu-sach"]!, (await boQuaBayChoNguoiDaNhan("tu-sach"))!.mon]) expect(ds.map((m) => m.id)).toEqual(mong);
    expect(moi.moTa).not.toMatch(/Robot/);
    expect(moi.mon.at(-1)!.moTa).toMatch(/^Tài liệu STEM bổ sung/);
    expect((await timMonChoNguoiDaNhan("tu-sach", "tro-choi-mo-rong"))?.id).toBe("tro-choi-mo-rong");
  });
});
