// [HF4-QKDB-THU] Dây nối «tên quà THẬT đang bật» tới thân thư E01/E02/E03 (Owner 02/12 mục 6–7) — chỉ dựng mẫu, không gửi.
import { describe, expect, it } from "vitest";
import { mauThuHoSo } from "@/lib/disc/email-ho-so-mau";
import { dungThuTaiLieu } from "./mau-thu";

const GOC = "https://test.satarobo.vn";
const TEN = ["Con lớn lên mỗi ngày", "Nhà phát minh nhí"];
const coDuTen = (s: string) => TEN.every((t) => s.includes(t));
const coTenNao = (s: string) => TEN.some((t) => s.includes(t));

describe("[HF4-QKDB-THU] tenQuaKhac tới thân thư", () => {
  it("E02/E03 có khối quà ⇒ nêu đúng tên bộ thật", () => {
    for (const loai of ["suc-khoe", "tu-sach"] as const) {
      const t = dungThuTaiLieu({ loai, linkMo: `${GOC}/goc-gia-dinh/qua/${loai}`, linkKhamPha: "https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang", kemGoiY: true, canhBaoNghiemTrong: false, tenQuaKhac: TEN });
      expect(coDuTen(t.html) && coDuTen(t.text), loai).toBe(true);
    }
  });
  it("cảnh báo nghiêm trọng / không kèm gợi ý ⇒ không nêu tên quà nào", () => {
    const a = dungThuTaiLieu({ loai: "suc-khoe", linkMo: `${GOC}/x`, linkKhamPha: "https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang", kemGoiY: true, canhBaoNghiemTrong: true, tenQuaKhac: TEN });
    const b = dungThuTaiLieu({ loai: "tu-sach", linkMo: `${GOC}/x`, linkKhamPha: "https://test.satarobo.vn/login?callbackUrl=%2Fportal%2Fqua-tang", kemGoiY: false, canhBaoNghiemTrong: false, tenQuaKhac: TEN });
    for (const t of [a, b]) expect(coTenNao(t.html) || coTenNao(t.text)).toBe(false);
  });
  it("[HF5-W5] linkKhamPha null (gốc không có Cổng PH đã đo) ⇒ KHÔNG có khối quà, thư chính vẫn dựng", () => {
    const t = dungThuTaiLieu({ loai: "tu-sach", linkMo: `${GOC}/x`, linkKhamPha: null, kemGoiY: true, canhBaoNghiemTrong: false, tenQuaKhac: TEN });
    expect(t.text).toContain(`${GOC}/x`);
    expect(t.text + t.html).not.toMatch(/Khám phá bộ quà tặng/);
    expect(coTenNao(t.html) || coTenNao(t.text)).toBe(false);
  });
  it("E01 ⇒ nêu tên khi có; rỗng ⇒ không bịa tên", () => {
    const co = mauThuHoSo({ link: `${GOC}/disc/xem#v2.abc.def`, hetHan: new Date("2026-12-16T00:00:00Z"), goc: GOC, tenQuaKhac: TEN });
    expect(coDuTen(co.html) && coDuTen(co.text)).toBe(true);
    const khong = mauThuHoSo({ link: `${GOC}/disc/xem#v2.abc.def`, hetHan: new Date("2026-12-16T00:00:00Z"), goc: GOC, tenQuaKhac: [] });
    expect(coTenNao(khong.html) || coTenNao(khong.text)).toBe(false);
  });
});
