import { describe, expect, it } from "vitest";
import { CAU_HINH_MAC_DINH, cauHinhSchema, cheBiMat, docCauHinhTho } from "./cau-hinh";
import { giaiMaMatKhau, maHoaMatKhau } from "./khoa";

const voi = (sua: (c: typeof CAU_HINH_MAC_DINH) => void) => {
  const c = structuredClone(CAU_HINH_MAC_DINH);
  sua(c);
  return cauHinhSchema.safeParse(c).success;
};

describe("cấu hình Agent", () => {
  it("mặc định: nhà đầu tư là ir@, mọi công tắc tắt, không có số điện thoại", () => {
    const c = docCauHinhTho(undefined);
    expect(c.hop.nhaDauTu.diaChi).toBe("ir@satarobo.vn");
    expect([c.hop.chung.bat, c.hop.nhaDauTu.bat, c.zalo.bat]).toEqual([false, false, false]);
    expect(c.zalo.soNguoiNhan).toBe("");
  });

  it("chỉ nhận địa chỉ gửi thuộc satarobo.vn", () => {
    expect(voi((c) => (c.hop.chung.diaChi = "a@gmail.com"))).toBe(false);
    expect(voi((c) => (c.hop.chung.diaChi = "info@satarobo.vn"))).toBe(true);
    expect(voi((c) => (c.hop.chung.tenHienThi = "A\r\nBcc: x@y.z"))).toBe(false);
  });

  it("bản đưa ra giao diện/kiểm toán không chứa chuỗi mật khẩu", () => {
    const c = structuredClone(CAU_HINH_MAC_DINH);
    c.hop.nhaDauTu.matKhauMaHoa = "v1.bi-mat";
    const ra = cheBiMat(c);
    expect(JSON.stringify(ra)).not.toContain("v1.bi-mat");
    expect(ra.hop.nhaDauTu.daCoMatKhau).toBe(true);
  });

  it("mật khẩu mã hoá theo từng hộp; thiếu khoá thì từ chối", () => {
    const env = { AGENT_KHOA_BI_MAT: "k".repeat(40) };
    const ma = maHoaMatKhau("nhaDauTu", "mk-gia", env);
    expect(ma).not.toContain("mk-gia");
    expect(giaiMaMatKhau("nhaDauTu", ma, env)).toBe("mk-gia");
    expect(() => giaiMaMatKhau("chung", ma, env)).toThrow();
    expect(() => maHoaMatKhau("chung", "mk-gia", {})).toThrow();
  });
});
