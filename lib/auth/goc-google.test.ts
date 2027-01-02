import { describe, expect, it } from "vitest";
import { gocGoogle, nutGoogleTheoHost } from "./goc-google";

const TEST = { NEXTAUTH_URL: "https://test.satarobo.vn" };

describe("[GG-GOC] gốc của luồng Google", () => {
  it("PROD: chỉ satarobo.vn; host khác của PROD và host giả ⇒ null", () => {
    expect(gocGoogle("satarobo.vn", {})).toBe("https://satarobo.vn");
    expect(gocGoogle("SataRobo.vn", {})).toBe("https://satarobo.vn");
    for (const h of ["www.satarobo.vn", "hocvien.satarobo.vn", "admin.satarobo.vn", "giaovien.satarobo.vn", "evil.example", "satarobo.vn.evil.example", "0.0.0.0:3000", "", null, undefined])
      expect(gocGoogle(h, {}), String(h)).toBeNull();
  });
  it("TEST: đúng host của NEXTAUTH_URL, không host nào khác", () => {
    expect(gocGoogle("test.satarobo.vn", TEST)).toBe("https://test.satarobo.vn");
    expect(gocGoogle("evil.example", TEST)).toBeNull();
    expect(gocGoogle("hocvien.satarobo.vn", { NEXTAUTH_URL: "https://hocvien.satarobo.vn" })).toBeNull();
    expect(gocGoogle("test.satarobo.vn", { NEXTAUTH_URL: "hỏng" })).toBeNull();
  });
  it("máy dev: localhost khi không đặt NEXTAUTH_URL", () => {
    expect(gocGoogle("localhost:3000", {})).toBe("http://localhost:3000");
  });
  it("nút: gốc ⇒ gửi; cổng học viên + www ⇒ liên kết về gốc; host nhân sự / lạ ⇒ không vẽ", () => {
    expect(nutGoogleTheoHost("satarobo.vn", {})).toEqual({ kieu: "gui" });
    for (const h of ["hocvien.satarobo.vn", "www.satarobo.vn"]) expect(nutGoogleTheoHost(h, {})).toEqual({ kieu: "lien-ket", href: "https://satarobo.vn/login" });
    for (const h of ["admin.satarobo.vn", "giaovien.satarobo.vn", "sale.satarobo.vn", "evil.example", null]) expect(nutGoogleTheoHost(h, {}), String(h)).toBeNull();
  });
});
