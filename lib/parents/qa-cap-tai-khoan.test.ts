import { describe, expect, it } from "vitest";
import { keHoachCapMatKhauQa, keHoachLayLienKetQa, laEmailQaFa, laSdtQaFa, noiDungTepLienKet, noiDungTepMatKhau } from "./qa-cap-tai-khoan";

describe("[FA-QA] luật script QA cấp tài khoản gia đình (chỉ TEST)", () => {
  it("[FA-QA-01] SĐT: chỉ dãy 0900000400–0900000499 (không dãy DISC 300–399, không số thật)", () => {
    for (const s of ["0900000400", "0900000499", "090 000 0450"]) expect(laSdtQaFa(s)).toBe(true);
    for (const s of ["0900000399", "0900000500", "0912345678", "84900000400", "", null, 5]) expect(laSdtQaFa(s)).toBe(false);
  });
  it("[FA-QA-02] email: chỉ miền dành riêng .invalid/.test — không bao giờ hộp thư thật", () => {
    expect(laEmailQaFa("qa1@example.invalid")).toBe(true);
    expect(laEmailQaFa("QA.2+x@example.test")).toBe(true);
    for (const e of ["a@gmail.com", "a@example.com", "a@example.invalid.vn", "@example.invalid", "a b@example.invalid", "", null]) expect(laEmailQaFa(e)).toBe(false);
  });
  it("[FA-QA-03] cấp lại mật khẩu: chỉ TK PARENT có dấu FA, chưa xoá; cho phép cả khi đã đăng nhập", () => {
    const tk = { id: "u", role: "PARENT", coDauFa: true, accountStatus: "ACTIVE", isActive: true, deletedAt: null };
    expect(keHoachCapMatKhauQa(tk).ok).toBe(true);
    expect(keHoachCapMatKhauQa(null).ok).toBe(false);
    expect(keHoachCapMatKhauQa({ ...tk, coDauFa: false }).ok).toBe(false);
    expect(keHoachCapMatKhauQa({ ...tk, role: "SUPER_ADMIN" }).ok).toBe(false);
    expect(keHoachCapMatKhauQa({ ...tk, deletedAt: new Date() }).ok).toBe(false);
  });
  it("[FA-QA-06] L5-7: TK bị khoá / chưa kích hoạt ⇒ TỪ CHỐI (script không mở lại, không ép isActive/ACTIVE)", () => {
    const tk = { id: "u", role: "PARENT", coDauFa: true, accountStatus: "ACTIVE", isActive: true, deletedAt: null };
    expect(keHoachCapMatKhauQa({ ...tk, isActive: false }).ok).toBe(false);
    expect(keHoachCapMatKhauQa({ ...tk, accountStatus: "SUSPENDED" }).ok).toBe(false);
    expect(keHoachCapMatKhauQa({ ...tk, accountStatus: "PENDING_ACTIVATION" }).ok).toBe(false);
  });
  it("[FA-QA-07] L5-7: nội dung tệp liên kết chứa liên kết bearer + hạn (nơi DUY NHẤT liên kết xuất hiện; phần kiểm mã script ở qa-cap-tai-khoan-script.test.ts, chỉ ci-rieng)", () => {
    const t = noiDungTepLienKet({ lienKet: "https://t/x#t=ABC", hetHan: new Date("2026-12-05T00:00:00Z") });
    expect(t).toContain("#t=ABC");
    expect(t).toContain("2026-12-05T00:00:00.000Z");
  });
  it("[FA-QA-04] lấy liên kết: từ chối khi SĐT hoặc email đã có tài khoản", () => {
    expect(keHoachLayLienKetQa({ sdtDaCoTk: false, emailDaCoTk: false }).ok).toBe(true);
    expect(keHoachLayLienKetQa({ sdtDaCoTk: true, emailDaCoTk: false }).ok).toBe(false);
    expect(keHoachLayLienKetQa({ sdtDaCoTk: false, emailDaCoTk: true }).ok).toBe(false);
  });
  it("[FA-QA-05] tệp mật khẩu chỉ có tên đăng nhập + mật khẩu + hạn", () => {
    const t = noiDungTepMatKhau({ tenDangNhap: "0900000401", matKhau: "ABCD-EFGH-JKMN", hetHan: new Date("2026-12-05T00:00:00Z") });
    expect(t).toContain("ABCD-EFGH-JKMN");
    expect(t).toContain("2026-12-05T00:00:00.000Z");
  });
});
