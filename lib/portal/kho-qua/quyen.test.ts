import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
const theQua = vi.fn();
vi.mock("@/lib/goc-gia-dinh/doc-the-qua", () => ({ boQuaDaNhan: () => theQua() }));
const boChoNguoiDaNhan = vi.fn();
vi.mock("@/lib/goc-gia-dinh/cau-hinh", () => ({ boQuaChoNguoiDaNhan: (n: string) => boChoNguoiDaNhan(n) }));
vi.mock("@/lib/flags", () => ({ isDiscEnabled: () => true, isSucKhoeEnabled: () => true, isTuSachEnabled: () => true, isGocGiaDinhV2Enabled: () => true }));

import { boQuaDangBat } from "@/lib/goc-gia-dinh/qua/catalog";
import { docQuyenKhoQua, quaTheoTaiKhoan, type DocTaiKhoanQua } from "./quyen";

const XAC_MINH = new Date("2026-12-01T00:00:00Z");
const doc = (u: { phone: string | null; phoneVerifiedAt: Date | null } | null, qua: string[][] = []): DocTaiKhoanQua & { timQuaLead: ReturnType<typeof vi.fn> } => ({
  timUser: vi.fn(async () => u),
  timQuaLead: vi.fn(async () => qua),
});

describe("quyền kho quà theo tài khoản", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    theQua.mockResolvedValue([]);
    boChoNguoiDaNhan.mockImplementation(async (n: "disc" | "suc-khoe" | "tu-sach") => boQuaDangBat(n));
  });

  it("SĐT CHƯA xác minh OTP ⇒ không liên kết lead (không tra DB lead)", async () => {
    const d = doc({ phone: "84905123456", phoneVerifiedAt: null }, [["disc"]]);
    expect(await quaTheoTaiKhoan("u1", d)).toEqual({ daXacMinhSdt: false, nguon: [] });
    expect(d.timQuaLead).not.toHaveBeenCalled();
  });

  it("không có SĐT / user không còn ⇒ rỗng", async () => {
    expect(await quaTheoTaiKhoan("u1", doc({ phone: null, phoneVerifiedAt: XAC_MINH }))).toEqual({ daXacMinhSdt: false, nguon: [] });
    expect(await quaTheoTaiKhoan("u1", doc(null))).toEqual({ daXacMinhSdt: false, nguon: [] });
  });

  it("SĐT đã xác minh ⇒ tra theo mọi biến thể SĐT, gộp familyGifts các lead, bỏ rác", async () => {
    const d = doc({ phone: "84905123456", phoneVerifiedAt: XAC_MINH }, [["tu-sach", "rac"], ["disc"]]);
    expect(await quaTheoTaiKhoan("u1", d)).toEqual({ daXacMinhSdt: true, nguon: ["disc", "tu-sach"] });
    expect(d.timQuaLead).toHaveBeenCalledWith(["84905123456", "0905123456"]);
  });

  it("lỗi DB ⇒ fail-closed (rỗng), không ném", async () => {
    const d: DocTaiKhoanQua = { timUser: async () => { throw Object.assign(new Error("x"), { code: "P1001" }); }, timQuaLead: async () => [] };
    expect(await quaTheoTaiKhoan("u1", d)).toEqual({ daXacMinhSdt: false, nguon: [] });
  });

  it("docQuyenKhoQua: hợp thẻ trên máy ∪ tài khoản; bộ bị quản trị gỡ hết món ⇒ loại", async () => {
    theQua.mockResolvedValue(["suc-khoe"]);
    boChoNguoiDaNhan.mockImplementation(async (n: "disc" | "suc-khoe" | "tu-sach") => (n === "tu-sach" ? null : boQuaDangBat(n)));
    const q = await docQuyenKhoQua("u1", undefined);
    // docQuyenKhoQua dùng DB thật cho nguồn 2 ⇒ db mock rỗng ném ⇒ fail-closed: chỉ còn thẻ.
    expect(q).toEqual({ duocCap: ["suc-khoe"], daXacMinhSdt: false });
  });
});
