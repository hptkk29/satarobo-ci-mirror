import { describe, expect, it } from "vitest";
import {
  chuTheoMaLoi,
  LOI_NGUON_GOC,
  LOI_PHIEN,
  LOI_QUA_NHIEU_LAN,
  LOI_SAI_THONG_TIN,
  loiTuKetQuaSignIn,
  MA_QUA_NHIEU_LAN,
} from "./loi-dang-nhap";

describe("loiTuKetQuaSignIn", () => {
  it("[LDN-01] không lỗi ⇒ null", () => {
    expect(loiTuKetQuaSignIn({ error: undefined })).toBeNull();
  });
  it("[LDN-02] CredentialsSignin ⇒ câu sai thông tin (giữ nguyên câu cũ)", () => {
    expect(loiTuKetQuaSignIn({ error: "CredentialsSignin", code: "credentials" })).toBe(LOI_SAI_THONG_TIN);
  });
  it("[LDN-03] lỗi KHÁC (MissingCSRF…) ⇒ KHÔNG đổ cho mật khẩu", () => {
    const r = loiTuKetQuaSignIn({ error: "MissingCSRF" });
    expect(r).toBe(LOI_PHIEN);
    expect(r).not.toBe(LOI_SAI_THONG_TIN);
  });
  it("[LDN-04] signIn trả undefined ⇒ coi là không có phiên, không im lặng chuyển trang", () => {
    expect(loiTuKetQuaSignIn(undefined)).toBe(LOI_PHIEN);
  });
});


describe("mã lỗi đăng nhập POST thuần + giới hạn lượt", () => {
  it("[LDN-05] `code` qua-nhieu-lan ⇒ câu riêng, KHÔNG phải câu sai mật khẩu (đường JavaScript cũng thấy)", () => {
    const r = loiTuKetQuaSignIn({ error: "CredentialsSignin", code: MA_QUA_NHIEU_LAN });
    expect(r).toBe(LOI_QUA_NHIEU_LAN);
    expect(r).not.toBe(LOI_SAI_THONG_TIN);
    expect(LOI_QUA_NHIEU_LAN).toBe("Bạn thử quá nhiều lần, vui lòng đợi 1 phút rồi thử lại");
  });
  it("[LDN-06] ?loi=<mã> chỉ nhận mã trong danh sách; nguon-goc có số Zalo/điện thoại hỗ trợ", () => {
    expect(chuTheoMaLoi("qua-nhieu-lan")).toBe(LOI_QUA_NHIEU_LAN);
    expect(chuTheoMaLoi("nguon-goc")).toBe(LOI_NGUON_GOC);
    expect(LOI_NGUON_GOC).toContain("mở lại trang đăng nhập rồi thử lại");
    expect(LOI_NGUON_GOC).toContain("0837.312.860");
    for (const la of ["<b>", "constructor", "__proto__", "", undefined, ["nguon-goc"]]) expect(chuTheoMaLoi(la)).toBe("");
  });
});

describe("[LDN-TK1] câu sai thông tin — Tài khoản PH Đợt 1 (23/12)", () => {
  it("đúng chữ đã chốt, chỉ lối «Quên mật khẩu?»", () => {
    expect(LOI_SAI_THONG_TIN).toBe("Số điện thoại, email hoặc mật khẩu chưa đúng. Chưa có mật khẩu thì bấm Quên mật khẩu? để đặt.");
  });
  it("không nhắc Google (Đợt 1 ẩn mọi lối Google) và không nói định danh có/không có tài khoản", () => {
    expect(LOI_SAI_THONG_TIN).not.toMatch(/google/i);
    expect(LOI_SAI_THONG_TIN).not.toMatch(/không tồn tại|chưa có tài khoản|chưa đăng ký/i);
  });
});
