// [HF4-QKDB] Email chỉ nêu bộ quà THẬT đang bật ở tính năng khác (Owner 02/12: «Không quảng bá quà không tồn tại»).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ boQua: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaDeMoiVaCapMoi: m.boQua }));

import { tenQuaKhacDangBat } from "./qua-khac-dang-bat";

const bo = (ten: string, soMon: number) => ({ ten, mon: Array.from({ length: soMon }, (_, i) => ({ id: `m${i}` })) });

beforeEach(() => {
  for (const k of ["GOC_GIA_DINH_V2_ENABLED", "DISC_ENABLED", "SUC_KHOE_ENABLED", "TU_SACH_ENABLED"]) vi.stubEnv(k, "true");
  m.boQua.mockReset().mockImplementation(async (n: string) => ({ disc: bo("Thế giới riêng của con", 5), "suc-khoe": bo("Con lớn lên mỗi ngày", 5), "tu-sach": bo("Nhà phát minh nhí", 5) })[n]);
});
afterEach(() => vi.unstubAllEnvs());

describe("[HF4-QKDB] tenQuaKhacDangBat", () => {
  it("bỏ bộ của chính tính năng; nêu đủ bộ khác đang bật", async () => {
    expect(await tenQuaKhacDangBat("disc")).toEqual(["Con lớn lên mỗi ngày", "Nhà phát minh nhí"]);
    expect(await tenQuaKhacDangBat("tu-sach")).toEqual(["Thế giới riêng của con", "Con lớn lên mỗi ngày"]);
  });
  it("tính năng tắt / lời mời tắt / hết món / lỗi cấu hình ⇒ không nêu bộ đó", async () => {
    vi.stubEnv("SUC_KHOE_ENABLED", "false");
    m.boQua.mockImplementation(async (n: string) => {
      if (n === "tu-sach") throw new Error("db");
      return n === "disc" ? bo("Thế giới riêng của con", 0) : bo("x", 1);
    });
    expect(await tenQuaKhacDangBat("suc-khoe")).toEqual([]);
    expect(await tenQuaKhacDangBat("disc")).toEqual([]);
  });
  it("cờ Góc gia đình V2 tắt ⇒ rỗng, không đọc cấu hình", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    expect(await tenQuaKhacDangBat("disc")).toEqual([]);
    expect(m.boQua).not.toHaveBeenCalled();
  });
});
