import { describe, expect, it } from "vitest";
import { duongPhieuNhanQua } from "./duong-nhan";

describe("đường tới phiếu nhận quà từ Cổng PH", () => {
  it("PROD host cổng riêng ⇒ URL tuyệt đối về Public Site (tránh bị viết lại thành /portal/goc-gia-dinh 404)", () => {
    expect(duongPhieuNhanQua("hocvien.satarobo.vn", "disc")).toBe("https://satarobo.vn/goc-gia-dinh/qua/disc");
    expect(duongPhieuNhanQua("HOCVIEN.satarobo.vn:443", "tu-sach")).toBe("https://satarobo.vn/goc-gia-dinh/qua/tu-sach");
  });
  it("TEST / dev / host lạ ⇒ đường tương đối (không dựng host giả)", () => {
    expect(duongPhieuNhanQua("test.satarobo.vn", "suc-khoe")).toBe("/goc-gia-dinh/qua/suc-khoe");
    expect(duongPhieuNhanQua("hocvien.satarobo.vn.evil.com", "disc")).toBe("/goc-gia-dinh/qua/disc");
    expect(duongPhieuNhanQua(null, "disc")).toBe("/goc-gia-dinh/qua/disc");
  });
});
