// [GGD-CH] Cấu hình quản trị của bộ quà: CHỈ TẮT được; hai phép đọc cho hai đối tượng. Catalog thật đang rỗng nên ba tệp bộ quà được thay bằng bộ giả có cả món
// `bat: true` lẫn `bat: false`; `boQuaDangBat` chạy THẬT.
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  getSetting: vi.fn(async (_key: string): Promise<unknown> => ({})),
  mon: (id: string, bat: boolean) => ({ id, ten: `Món ${id}`, moTa: "mô tả", loai: "xem" as const, quyMo: "1 trang", bat }),
}));

vi.mock("@/lib/settings/service", () => ({ getSetting: h.getSetting }));
vi.mock("../qua/disc", () => ({
  BO_QUA_DISC: { nguon: "disc", ten: "Bộ DISC", moTa: "m", phienBan: "1", mon: [h.mon("a", true), h.mon("b", true), h.mon("an", false)] },
}));
vi.mock("../qua/suc-khoe", () => ({
  BO_QUA_SUC_KHOE: { nguon: "suc-khoe", ten: "Bộ SK", moTa: "m", phienBan: "1", mon: [h.mon("chua-xong", false)] },
}));

import * as cua from "./index";
import { boQuaChoNguoiDaNhan, boQuaDeMoiVaCapMoi, chuLoiMoi, timMonChoNguoiDaNhan } from "./index";
import { apCauHinhChoNguoiDaNhan, apCauHinhDeMoiVaCapMoi, cauHinhQuaSchema, kiemMaMon } from "./hinh";
import { CATALOG_QUA, boQuaDangBat } from "../qua/catalog";
import { SETTINGS, validateSettingValue } from "@/lib/settings/registry";

const ids = (b: { mon: readonly { id: string }[] } | null) => b?.mon.map((m) => m.id) ?? null;
const luu = (v: unknown) => h.getSetting.mockResolvedValue(cauHinhQuaSchema.parse(v));

beforeEach(() => {
  h.getSetting.mockReset();
  h.getSetting.mockResolvedValue({});
});

describe("[GGD-CH-01] hai phép đọc trên CÙNG một cấu hình", () => {
  const CA_HAI = [
    ["mời + cấp mới", boQuaDeMoiVaCapMoi],
    ["người đã nhận", boQuaChoNguoiDaNhan],
  ] as const;

  it.each(CA_HAI)("%s — đối chứng dương: chưa cấu hình ⇒ đúng các món mã đang bật", async (_ten, doc) => {
    expect(ids(await doc("disc"))).toEqual(["a", "b"]);
    expect(h.getSetting).toHaveBeenCalledWith("gocGiaDinh.boQua");
  });

  it.each(CA_HAI)("%s — tắt MỘT MÓN có hiệu lực", async (_ten, doc) => {
    luu({ disc: { monTat: ["a"] } });
    expect(ids(await doc("disc"))).toEqual(["b"]);
  });

  it("tắt LỜI MỜI: bên mời / cấp mới nhận null, người đã nhận vẫn đủ món", async () => {
    luu({ disc: { tat: true } });
    expect(await boQuaDeMoiVaCapMoi("disc")).toBeNull();
    expect(ids(await boQuaChoNguoiDaNhan("disc"))).toEqual(["a", "b"]);
    expect((await timMonChoNguoiDaNhan("disc", "a"))?.id).toBe("a");
  });

  it("tắt lời mời của bộ khác không ảnh hưởng bộ này", async () => {
    luu({ "suc-khoe": { tat: true } });
    expect(ids(await boQuaDeMoiVaCapMoi("disc"))).toEqual(["a", "b"]);
  });

  it("tắt hết từng món ⇒ cả hai null", async () => {
    luu({ disc: { monTat: ["a", "b"] } });
    expect(await boQuaDeMoiVaCapMoi("disc")).toBeNull();
    expect(await boQuaChoNguoiDaNhan("disc")).toBeNull();
    expect(await timMonChoNguoiDaNhan("disc", "a")).toBeNull();
  });

  it("hàm thuần: cùng một đầu vào, chỉ lệnh tắt lời mời làm hai phép khác nhau", () => {
    const c = cauHinhQuaSchema.parse({ disc: { tat: true, monTat: ["b"] } });
    expect(apCauHinhDeMoiVaCapMoi(boQuaDangBat("disc"), c)).toBeNull();
    expect(ids(apCauHinhChoNguoiDaNhan(boQuaDangBat("disc"), c))).toEqual(["a"]);
  });

  it("không còn hàm tên «chung» để gọi nhầm", () => {
    expect(Object.keys(cua).sort()).toEqual(
      ["boQuaBayChoNguoiDaNhan", "boQuaChoNguoiDaNhan", "boQuaDeMoiVaCapMoi", "chuLoiMoi", "docCauHinhQua", "timMonChoNguoiDaNhan"].sort(),
    );
  });
});

describe("[GGD-CH-02] KHÔNG đường nào bật được món mã để bat:false", () => {
  it("giá trị lưu cố nhét trường «bật» ⇒ schema gỡ bỏ, món vẫn không hiện", async () => {
    luu({ disc: { monBat: ["an"], bat: ["an"], monTat: [] }, "suc-khoe": { tat: false, monBat: ["chua-xong"] } });
    for (const doc of [boQuaDeMoiVaCapMoi, boQuaChoNguoiDaNhan]) {
      expect(ids(await doc("disc"))).toEqual(["a", "b"]);
      expect(await doc("suc-khoe")).toBeNull();
    }
    expect(await timMonChoNguoiDaNhan("disc", "an")).toBeNull();
  });

  it.each([
    ["apCauHinhDeMoiVaCapMoi", apCauHinhDeMoiVaCapMoi],
    ["apCauHinhChoNguoiDaNhan", apCauHinhChoNguoiDaNhan],
  ])("%s nhận nhầm bộ ĐẦY ĐỦ trong catalog vẫn không để lọt món chưa bật", (_ten, ap) => {
    expect(ids(ap(CATALOG_QUA.disc, {}))).toEqual(["a", "b"]);
  });

  it("đọc cấu hình LỖI ⇒ cả hai trả catalog trong mã, món bat:false vẫn không hiện", async () => {
    const loi = vi.spyOn(console, "error").mockImplementation(() => {});
    h.getSetting.mockRejectedValue(new Error("DB hỏng"));
    for (const doc of [boQuaDeMoiVaCapMoi, boQuaChoNguoiDaNhan]) {
      expect(ids(await doc("disc"))).toEqual(["a", "b"]);
      expect(ids(await doc("disc"))).toEqual(ids(boQuaDangBat("disc")));
      expect(await doc("suc-khoe")).toBeNull();
    }
    expect(await timMonChoNguoiDaNhan("disc", "an")).toBeNull();
    // Log chỉ có câu cố định — không đẩy đối tượng lỗi ra log.
    for (const goi of loi.mock.calls) expect(goi).toHaveLength(1);
    loi.mockRestore();
  });

  it("bộ không có món nào bật ⇒ null mà KHÔNG cần đọc cấu hình", async () => {
    expect(await boQuaDeMoiVaCapMoi("suc-khoe")).toBeNull();
    expect(await boQuaChoNguoiDaNhan("suc-khoe")).toBeNull();
    expect(h.getSetting).not.toHaveBeenCalled();
  });
});

describe("[GGD-CH-03] khoá cấu hình trong hệ SettingDef", () => {
  it("mặc định rỗng, chỉ cấp toàn hệ", () => {
    expect(SETTINGS["gocGiaDinh.boQua"].default).toEqual({});
    expect(SETTINGS["gocGiaDinh.boQua"].centerOverridable).toBe(false);
  });

  it("mã món đã gỡ khỏi mã KHÔNG làm cả cấu hình rơi về mặc định (mất mọi lệnh tắt)", () => {
    const kq = validateSettingValue("gocGiaDinh.boQua", { disc: { monTat: ["a", "mon-da-go"] }, "suc-khoe": { tat: true } });
    expect(kq.ok).toBe(true);
  });

  it("kiemMaMon chỉ ra mã không có trong catalog (món bat:false vẫn là mã có thật)", () => {
    expect(kiemMaMon(cauHinhQuaSchema.parse({ disc: { monTat: ["a", "an", "bia"] } }), CATALOG_QUA)).toEqual(["disc/bia"]);
  });

  it("chữ quá dài bị từ chối", () => {
    expect(validateSettingValue("gocGiaDinh.boQua", { disc: { nutNhan: "x".repeat(31) } }).ok).toBe(false);
  });
});

describe("[GGD-CH-04] chữ lời mời / nút", () => {
  it("chưa sửa ⇒ null cả ba; đã sửa ⇒ đúng chữ, ô để trống vẫn null", async () => {
    expect(await chuLoiMoi("disc")).toEqual({ tieuDe: null, moTa: null, nutNhan: null });
    luu({ disc: { tieuDe: "  Quà của con  ", nutNhan: "Nhận quà" } });
    expect(await chuLoiMoi("disc")).toEqual({ tieuDe: "Quà của con", moTa: null, nutNhan: "Nhận quà" });
  });
});
