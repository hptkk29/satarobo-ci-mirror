// @vitest-environment node
/**
 * [PP-NULL-*] Bài DISC luồng mới KHÔNG có tên và năm sinh của con: các nơi đọc `DiscSubject.fullName/birthYear` phải chịu được NULL —
 * không vỡ, không bịa tên, không «Năm sinh null», không gộp nhiều bài không tên thành một người.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { dungLichSu, dungLuot, nhanNguoiTrongLuot, type LuotDisc } from "./portal-doc";
import { keHoachSauNhan } from "./thong-tin-sau-nhan";

const ketQua = (maBoDe: string, D: number) => ({ diem: { D, I: 10, S: 20, C: 30 }, maBoDe, phienBanBoDe: "v1" });
const dong = (id: string, luc: string, grade: string | null) => ({
  id,
  createdAt: new Date(luc),
  engineVersion: "e",
  subjects: [
    { role: "PARENT", fullName: null, birthYear: null, grade: null, observedByAdult: false, result: ketQua("PH", 50) },
    { role: "STUDENT", fullName: null, birthYear: null, grade, observedByAdult: grade === "MN", result: ketQua(grade === "MN" ? "MN" : "TH", 40) },
  ],
});

describe("[PP-NULL-01] cổng phụ huynh (portal-doc)", () => {
  it("dungLuot nhận hàng NULL tên/năm sinh, giữ null (không bịa)", () => {
    const l = dungLuot(dong("a", "2026-12-01T00:00:00Z", "4"));
    expect(l.nguoi.map((n) => [n.hoTen, n.namSinh])).toEqual([[null, null], [null, null]]);
    expect(l.nguoi[1]!.diem).toEqual({ D: 40, I: 10, S: 20, C: 30 });
  });
  it("nhãn trung tính theo lớp, KHÔNG bịa tên, KHÔNG chữ «null»", () => {
    const l = dungLuot(dong("a", "2026-12-01T00:00:00Z", "4"));
    expect(l.nguoi.map(nhanNguoiTrongLuot)).toEqual(["Bài của người lớn", "Bài của con (lớp 4)"]);
    expect(nhanNguoiTrongLuot({ vaiTro: "HOC_SINH", hoTen: null, bacHoc: "MN" })).toBe("Bài của con (mầm non)");
    expect(nhanNguoiTrongLuot({ vaiTro: "HOC_SINH", hoTen: "  ", bacHoc: null })).toBe("Bài của con");
    expect(nhanNguoiTrongLuot({ vaiTro: "HOC_SINH", hoTen: "Bé Na", bacHoc: "4" })).toBe("Bé Na");
    for (const n of l.nguoi) expect(nhanNguoiTrongLuot(n)).not.toMatch(/null|undefined/);
  });
  it("lịch sử: con KHÔNG tên không bị gộp thành một người (mỗi bài một nhóm); có tên vẫn gộp như cũ", () => {
    const luot: LuotDisc[] = [dung("a", "2026-11-01T00:00:00Z", "4"), dung("b", "2026-12-01T00:00:00Z", "4")];
    const ls = dungLichSu(luot);
    const hs = ls.filter((x) => x.vaiTro === "HOC_SINH");
    expect(hs).toHaveLength(2); // không gộp
    for (const x of hs) expect(x.moc).toHaveLength(1);
    expect(hs.map((x) => x.hoTen)).toEqual(["Bài của con (lớp 4)", "Bài của con (lớp 4)"]);
    // đối chứng: có tên ⇒ gộp
    const coTen = (id: string, luc: string): LuotDisc => {
      const l = dung(id, luc, "4");
      return { ...l, nguoi: l.nguoi.map((n) => (n.vaiTro === "HOC_SINH" ? { ...n, hoTen: "Bé Na", namSinh: 2016 } : n)) };
    };
    const gop = dungLichSu([coTen("c", "2026-11-01T00:00:00Z"), coTen("d", "2026-12-01T00:00:00Z")]).filter((x) => x.vaiTro === "HOC_SINH");
    expect(gop).toHaveLength(1);
    expect(gop[0]!.moc).toHaveLength(2);
  });
});
const dung = (id: string, luc: string, grade: string) => dungLuot(dong(id, luc, grade));

describe("[PP-NULL-02] kế hoạch sau khi nhận bài (thong-tin-sau-nhan)", () => {
  const hienCo = { tenTaiKhoan: null, conTrenPhieu: [], coPhieu: true, hocVien: [], so: null };
  it("người lớn không tên ⇒ không đặt tên tài khoản; chủ sổ mang nhãn mặc định, không namSinh", () => {
    const kh = keHoachSauNhan({ nguoiLon: { ten: null, namSinh: null, vaiTro: null }, tre: [], hienCo, namNay: 2026 });
    expect(kh.datTenTaiKhoan).toBeNull();
    expect(kh.taoSo).toMatchObject({ tenChuSo: "Phụ huynh", namSinhChuSo: null });
  });
  it("bé không tên / không năm sinh ⇒ BỎ QUA (không khoá rỗng gộp, không ghi «năm sinh null», không thêm vào sổ)", () => {
    const kh = keHoachSauNhan({
      nguoiLon: null,
      tre: [
        { ten: null, namSinh: null, bacHoc: "4" },
        { ten: "", namSinh: null, bacHoc: "5" },
        { ten: "  ", namSinh: 2016, bacHoc: "5" },
      ],
      hienCo,
      namNay: 2026,
    });
    expect(kh.leadChildMoi).toEqual([]);
    expect(kh.thanhVienMoi).toEqual([]);
  });
  it("bé CÓ tên nhưng KHÔNG năm sinh ⇒ vào phiếu lead (không «năm sinh null», ageYears null) nhưng KHÔNG vào sổ (sổ cần năm sinh thật)", () => {
    const kh = keHoachSauNhan({ nguoiLon: null, tre: [{ ten: "Bé Na", namSinh: null, bacHoc: "4" }], hienCo, namNay: 2026 });
    expect(kh.leadChildMoi).toHaveLength(1);
    expect(kh.leadChildMoi[0]).toMatchObject({ fullName: "Bé Na", ageYears: null });
    expect(kh.leadChildMoi[0]!.note).not.toMatch(/null|undefined/);
    expect(kh.thanhVienMoi).toEqual([]);
  });
  it("đối chứng: bé có tên + năm sinh vẫn vào cả phiếu lẫn sổ như trước", () => {
    const kh = keHoachSauNhan({ nguoiLon: null, tre: [{ ten: "Bé Na", namSinh: 2016, bacHoc: "4" }], hienCo, namNay: 2026 });
    expect(kh.leadChildMoi[0]).toMatchObject({ fullName: "Bé Na", ageYears: 10 });
    expect(kh.thanhVienMoi).toHaveLength(1);
    expect(kh.thanhVienMoi[0]).toMatchObject({ ten: "Bé Na", namSinh: 2016 });
  });
});
