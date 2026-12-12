import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/flags", () => ({ isPhTuDangKyEnabled: () => true }));
vi.mock("./cap-tai-khoan-gia-dinh-prisma", () => ({ timTheoSdt: vi.fn() }));

import { chonTaiKhoanEmailVoi, type ChonTaiKhoanEmailDeps } from "./chon-tai-khoan-email";

const TK = { id: "u1", emailChuan: "ba@example.com", emailDaXacMinh: true };
const deps = (o: Partial<ChonTaiKhoanEmailDeps> = {}): ChonTaiKhoanEmailDeps => ({ coBat: () => true, timTheoSdt: async () => TK, ...o });
const P = { sdtRaw: "0900000401", emailDich: "ba@example.com" };

describe("[FA2-CHON] chonTaiKhoanEmail — không bao giờ trả «moi»", () => {
  it("[FA2-CHON-01] TK khớp SĐT ∧ email = email đã xác minh ⇒ da-co (không phân biệt hoa/thường, khoảng trắng)", async () => {
    expect(await chonTaiKhoanEmailVoi(P, deps())).toEqual({ loai: "da-co" });
    expect(await chonTaiKhoanEmailVoi({ ...P, emailDich: "  BA@Example.COM " }, deps())).toEqual({ loai: "da-co" });
  });
  it("[FA2-CHON-02] email gõ KHÁC email đã xác minh của TK ⇒ khong (không nhắc tài khoản tới hộp thư lạ)", async () => {
    expect(await chonTaiKhoanEmailVoi({ ...P, emailDich: "ke-la@example.com" }, deps())).toEqual({ loai: "khong" });
  });
  it("[FA2-CHON-03] TK có email nhưng CHƯA xác minh ⇒ khong", async () => {
    expect(await chonTaiKhoanEmailVoi(P, deps({ timTheoSdt: async () => ({ ...TK, emailDaXacMinh: false }) }))).toEqual({ loai: "khong" });
  });
  it("[FA2-CHON-04] không có TK ⇒ khong", async () => {
    expect(await chonTaiKhoanEmailVoi(P, deps({ timTheoSdt: async () => null }))).toEqual({ loai: "khong" });
  });
  it("[FA2-CHON-05] cờ V2 tắt ⇒ khong, KHÔNG tra cứu", async () => {
    const tim = vi.fn(async () => TK);
    expect(await chonTaiKhoanEmailVoi(P, deps({ coBat: () => false, timTheoSdt: tim }))).toEqual({ loai: "khong" });
    expect(tim).not.toHaveBeenCalled();
  });
  it("[FA2-CHON-06] lỗi tra cứu ⇒ khong (fail-closed), không ném", async () => {
    await expect(chonTaiKhoanEmailVoi(P, deps({ timTheoSdt: async () => Promise.reject(new Error("db")) }))).resolves.toEqual({ loai: "khong" });
  });
  it("[FA2-CHON-07] SĐT/email rác hoặc sai kiểu ⇒ khong, không tra cứu", async () => {
    const tim = vi.fn(async () => TK);
    for (const x of [{ sdtRaw: "abc", emailDich: "ba@example.com" }, { sdtRaw: "0900000401", emailDich: "khong-phai-email" }, { sdtRaw: 123, emailDich: "ba@example.com" }, { sdtRaw: "0900000401", emailDich: null }]) {
      expect(await chonTaiKhoanEmailVoi(x, deps({ timTheoSdt: tim }))).toEqual({ loai: "khong" });
    }
    expect(tim).not.toHaveBeenCalled();
  });
  it("[FA2-CHON-08] kết quả KHÔNG BAO GIỜ có loai «moi» và không mang trường mật khẩu", async () => {
    const kq = [await chonTaiKhoanEmailVoi(P, deps()), await chonTaiKhoanEmailVoi(P, deps({ timTheoSdt: async () => null }))];
    for (const k of kq) {
      expect(k.loai).not.toBe("moi");
      expect(Object.keys(k)).toEqual(["loai"]);
    }
  });
});
