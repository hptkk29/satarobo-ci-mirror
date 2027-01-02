// @vitest-environment node
/**
 * [HS-*] «Bé đang chọn» tự lấy từ hồ sơ gia đình khi PH đã đăng nhập (FA2 W-HS) — phần MÁY CHỦ.
 * Gọi thẳng `BeTuHoSo()` (hàm async) và đọc phần tử trả về; mọi cổng (cờ, phiên, chế độ học sinh, hồ sơ) là giả.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Phien = { ok: true; userId: string } | { ok: false; loai: string };
const h = vi.hoisted(() => ({
  bat: true,
  phien: { ok: true, userId: "u1" } as Phien,
  hocSinh: false,
  con: [] as { lop: string | null; ten?: string }[],
  loi: null as null | "phien" | "hoc-sinh" | "tu-dien",
  docTuDien: vi.fn(),
  docPhien: vi.fn(),
}));

vi.mock("@/lib/flags", () => ({ isPhTuDangKyEnabled: () => h.bat }));
vi.mock("@/lib/portal/phien-mien-phi", () => ({
  docPhienMienPhi: async (...a: unknown[]) => {
    h.docPhien(...a);
    if (h.loi === "phien") throw new Error("x");
    return h.phien;
  },
}));
vi.mock("@/lib/portal/session", () => ({
  dangOCheDoHocSinh: async () => {
    if (h.loi === "hoc-sinh") throw new Error("x");
    return h.hocSinh;
  },
}));
vi.mock("@/lib/portal/gia-dinh/tu-dien", () => ({
  docTuDienGiaDinh: async (...a: unknown[]) => {
    h.docTuDien(...a);
    if (h.loi === "tu-dien") throw new Error("x");
    return { hoTen: "Nguyễn Văn A", diaChi: "", vaiTro: null, daXacMinhSdt: true, daXacMinhEmail: false, daCoSo: true, con: h.con };
  },
}));
vi.mock("./be-tu-ho-so-client", () => ({ GhiBeTuHoSo: function GhiBeTuHoSo() { return null; } }));

import { BeTuHoSo } from "./be-tu-ho-so";
import { GhiBeTuHoSo } from "./be-tu-ho-so-client";

beforeEach(() => {
  h.bat = true;
  h.phien = { ok: true, userId: "u1" };
  h.hocSinh = false;
  h.con = [];
  h.loi = null;
  h.docTuDien.mockClear();
  h.docPhien.mockClear();
});

const chay = async () => (await BeTuHoSo()) as null | { type: unknown; props: Record<string, unknown> };

describe("[HS-01] điều kiện cho ra bé", () => {
  it("PH có ĐÚNG MỘT con lớp 10 ⇒ vẽ client với lop=10 và CHỈ prop `lop` (không tên/id/năm sinh)", async () => {
    h.con = [{ lop: "10", ten: "Bé Bông" }];
    const el = await chay();
    expect(el?.type).toBe(GhiBeTuHoSo);
    expect(el?.props).toEqual({ lop: 10 });
    expect(h.docTuDien).toHaveBeenCalledWith("u1"); // chỉ đọc hồ sơ của CHÍNH tài khoản trong phiên
  });
  it("hai con có lớp ⇒ null (không chọn hộ)", async () => {
    h.con = [{ lop: "3" }, { lop: "7" }];
    expect(await chay()).toBeNull();
  });
  it("một con có lớp + một con chưa có lớp ⇒ vẫn lấy con có lớp", async () => {
    h.con = [{ lop: null }, { lop: "4" }];
    expect((await chay())?.props).toEqual({ lop: 4 });
  });
  it("0 con ⇒ null", async () => {
    expect(await chay()).toBeNull();
  });
  it("con không có lớp / mầm non / trên 12 ⇒ null (không kẹp thành lớp giả)", async () => {
    h.con = [{ lop: null }];
    expect(await chay()).toBeNull();
    h.con = [{ lop: "mam-non" }];
    expect(await chay()).toBeNull();
    h.con = [{ lop: "tren-12" }];
    expect(await chay()).toBeNull();
  });
  it("lớp 1 và lớp 12 (biên) vẫn hợp lệ", async () => {
    h.con = [{ lop: "1" }];
    expect((await chay())?.props).toEqual({ lop: 1 });
    h.con = [{ lop: "12" }];
    expect((await chay())?.props).toEqual({ lop: 12 });
  });
});

describe("[HS-02] cổng — mọi nhánh không đạt ⇒ null và KHÔNG đọc hồ sơ", () => {
  beforeEach(() => {
    h.con = [{ lop: "10" }];
  });
  it("khách (chưa đăng nhập) ⇒ null, không gọi docTuDienGiaDinh", async () => {
    h.phien = { ok: false, loai: "CHUA_DANG_NHAP" };
    expect(await chay()).toBeNull();
    expect(h.docTuDien).not.toHaveBeenCalled();
  });
  it("vai khác PARENT (cổng phiên từ chối) ⇒ null", async () => {
    h.phien = { ok: false, loai: "CHUA_DANG_NHAP" };
    expect(await chay()).toBeNull();
    expect(h.docTuDien).not.toHaveBeenCalled();
  });
  it("còn bị buộc đổi mật khẩu ⇒ null", async () => {
    h.phien = { ok: false, loai: "PHAI_DOI_MAT_KHAU" };
    expect(await chay()).toBeNull();
    expect(h.docTuDien).not.toHaveBeenCalled();
  });
  it("chế độ học sinh ⇒ null, không đọc hồ sơ", async () => {
    h.hocSinh = true;
    expect(await chay()).toBeNull();
    expect(h.docTuDien).not.toHaveBeenCalled();
  });
  it("cờ V2 tắt ⇒ null, không chạm phiên/DB", async () => {
    h.bat = false;
    expect(await chay()).toBeNull();
    expect(h.docPhien).not.toHaveBeenCalled();
    expect(h.docTuDien).not.toHaveBeenCalled();
  });
  it("cổng phiên được gọi với cờ BẬT (không tự đặt `false`/bỏ cờ)", async () => {
    await chay();
    expect(h.docPhien).toHaveBeenCalledWith(true);
  });
});

describe("[HS-03] lỗi bất kỳ ⇒ null (fail-closed, không ném)", () => {
  beforeEach(() => {
    h.con = [{ lop: "10" }];
  });
  for (const loi of ["phien", "hoc-sinh", "tu-dien"] as const) {
    it(`lỗi ở ${loi}`, async () => {
      h.loi = loi;
      await expect(BeTuHoSo()).resolves.toBeNull();
    });
  }
});
