import { describe, expect, it } from "vitest";
import { canQlcsQuyetSoCa, xetBuoiDay, xetXacNhanTruc } from "./xac-nhan-cong";

const h = (hh: number, mm = 0) => hh * 60 + mm;
const TOI = { tu: h(17, 15), den: h(21) };
const x = (p: Partial<Parameters<typeof xetXacNhanTruc>[0]> = {}) =>
  xetXacNhanTruc({ ca: TOI, vao: h(17, 15), ra: h(21), duocDenLuc: null, duocVeLuc: null, ...p });

describe("xetXacNhanTruc", () => {
  it("[XNC-01] vào đúng giờ, ra đúng giờ ⇒ DU, không trừ", () => {
    expect(x()).toMatchObject({ trangThai: "DU", truDeXuat: 0 });
  });

  it("[XNC-02] ca thật 09/12: quét 17:05–20:15 ca Tối ⇒ về sớm 45′ ⇒ đề xuất trừ 0,25, KHÔNG còn 'đủ ca'", () => {
    const r = x({ vao: h(17, 5), ra: h(20, 15) });
    expect(r).toMatchObject({ trangThai: "CHO_QLCS_DE_XUAT", veSomPhut: 45, diMuonPhut: 0, truDeXuat: 0.25 });
  });

  it("[XNC-03] ngưỡng muộn: 14′ không trừ, 15′ trừ 0,25", () => {
    expect(x({ vao: h(17, 29) }).truDeXuat).toBe(0);
    expect(x({ vao: h(17, 30) }).truDeXuat).toBe(0.25);
  });

  it("[XNC-04] ngưỡng sớm: 30′ không trừ, 31′ trừ 0,25, 60′ trừ 0,5", () => {
    expect(x({ ra: h(20, 30) }).truDeXuat).toBe(0);
    expect(x({ ra: h(20, 29) }).truDeXuat).toBe(0.25);
    expect(x({ ra: h(20) }).truDeXuat).toBe(0.5);
  });

  it("[XNC-05] muộn + sớm cộng lại, trần 1 công", () => {
    expect(x({ vao: h(17, 40), ra: h(20, 20) }).truDeXuat).toBe(0.5);
    expect(x({ vao: h(19), ra: h(19, 30) }).truDeXuat).toBe(1);
  });

  it("[XNC-06] đơn về sớm đã duyệt: về đúng giờ đã xin ⇒ DU; vượt giờ đã xin ⇒ chỉ phần vượt vào đề xuất", () => {
    expect(x({ ra: h(20, 15), duocVeLuc: h(20, 15) })).toMatchObject({ trangThai: "DU", veSomPhut: 0 });
    expect(x({ ra: h(19, 45), duocVeLuc: h(20, 15) })).toMatchObject({ veSomPhut: 30, truDeXuat: 0 });
    expect(x({ ra: h(19, 30), duocVeLuc: h(20, 15) })).toMatchObject({ veSomPhut: 45, truDeXuat: 0.25 });
  });

  it("[XNC-07] đơn đi muộn đã duyệt: đến trong giờ đã xin ⇒ DU; vượt ⇒ phần vượt", () => {
    expect(x({ vao: h(17, 50), duocDenLuc: h(18) })).toMatchObject({ trangThai: "DU", diMuonPhut: 0 });
    expect(x({ vao: h(18, 20), duocDenLuc: h(18) }).truDeXuat).toBe(0.25);
  });

  it("[XNC-08] thiếu lượt: không đoán — chờ QLCS; không có lượt nào ⇒ đề xuất trừ trọn 1", () => {
    expect(x({ vao: null })).toMatchObject({ trangThai: "CHO_QLCS_THIEU_LUOT", truDeXuat: 0 });
    expect(x({ ra: null })).toMatchObject({ trangThai: "CHO_QLCS_THIEU_LUOT", truDeXuat: 0 });
    expect(x({ vao: null, ra: null })).toMatchObject({ trangThai: "CHO_QLCS_THIEU_LUOT", truDeXuat: 1 });
  });

  it("[XNC-09] đơn xin rộng hơn khung ca không làm rộng thêm ca", () => {
    expect(x({ vao: h(17, 5), duocDenLuc: h(16) }).diMuonPhut).toBe(0);
    expect(x({ ra: h(21, 30), duocVeLuc: h(22) }).veSomPhut).toBe(0);
  });
});

describe("xetBuoiDay", () => {
  const b = (p: Partial<Parameters<typeof xetBuoiDay>[0]> = {}) =>
    xetBuoiDay({ daQuaGioKetThuc: true, daDiemDanh: true, soHocVien: 8, soNhanXet: 8, ...p });
  it("[XNC-10] chỉ DA_DAY khi đã qua giờ, đã điểm danh và nhận xét đủ", () => {
    expect(b()).toBe("DA_DAY");
    expect(b({ daQuaGioKetThuc: false })).toBe("CHUA_DIEN_RA");
    expect(b({ daDiemDanh: false })).toBe("THIEU_DIEM_DANH");
    expect(b({ soNhanXet: 7 })).toBe("THIEU_NHAN_XET");
  });
});

import { loiTienTru, tienTruGoiY } from "./xac-nhan-cong";
describe("[XNC-TIEN] trừ ca trực theo SỐ TIỀN (Owner 24/12/2026)", () => {
  it("[XNC-TIEN-01] gợi ý = mức × tiền ca + phần trừ theo đơn, không quá tiền ca", () => {
    expect(tienTruGoiY({ tienCa: 90000, truDeXuat: 0.25, truTheoDon: 0 })).toBe(22500);
    expect(tienTruGoiY({ tienCa: 45000, truDeXuat: 0.25, truTheoDon: 0 })).toBe(11250);
    expect(tienTruGoiY({ tienCa: 90000, truDeXuat: 0.25, truTheoDon: 20000 })).toBe(42500);
    expect(tienTruGoiY({ tienCa: 90000, truDeXuat: 1, truTheoDon: 20000 })).toBe(90000);
    expect(tienTruGoiY({ tienCa: 90000, truDeXuat: 0, truTheoDon: 0 })).toBe(0);
  });
  it("[XNC-TIEN-02] nhận số tiền BẤT KỲ trong [0, tiền ca], nguyên đồng", () => {
    const l = (tienTru: number) => loiTienTru({ tienCa: 90000, tienTru, lyDo: "về sớm không phép" });
    for (const x of [0, 1, 17000, 33333, 90000]) expect(l(x)).toBeNull();
    for (const x of [-1, 90001, 100.5, Number.NaN]) expect(l(x)).toMatch(/Số tiền trừ/);
  });
  it("[XNC-TIEN-03] có trừ ⇒ bắt buộc lý do; không trừ ⇒ không cần", () => {
    expect(loiTienTru({ tienCa: 90000, tienTru: 1000, lyDo: null })).toMatch(/lý do/);
    expect(loiTienTru({ tienCa: 90000, tienTru: 1000, lyDo: "  abc " })).toMatch(/lý do/);
    expect(loiTienTru({ tienCa: 90000, tienTru: 0, lyDo: null })).toBeNull();
  });
});

import { lyDoBuoiChuaDu } from "./xac-nhan-cong";
describe("lyDoBuoiChuaDu", () => {
  const ok = { attendanceRecorded: 8, attendanceExpected: 8, commentsCompleted: 8, commentsExpected: 8 };
  it("XNC-12 đủ điểm danh + nhận xét ⇒ null; không có dữ liệu ⇒ null (không đoán)", () => {
    expect(lyDoBuoiChuaDu(ok)).toBeNull();
    expect(lyDoBuoiChuaDu(null)).toBeNull();
  });
  it("XNC-13 thiếu điểm danh / thiếu nhận xét / chưa biết sĩ số ⇒ có lý do", () => {
    expect(lyDoBuoiChuaDu({ ...ok, attendanceRecorded: 5 })).toMatch(/điểm danh/);
    expect(lyDoBuoiChuaDu({ ...ok, commentsCompleted: 3 })).toMatch(/nhận xét/);
    expect(lyDoBuoiChuaDu({ ...ok, commentsExpected: null })).toMatch(/nhận xét/);
  });
});

describe("[XNC-QD] canQlcsQuyetSoCa — ca trực CHỜ QLCS quyết số ca (ngày luật mới)", () => {
  const muon = xetXacNhanTruc({ ca: TOI, vao: h(17, 40), ra: h(21), duocDenLuc: null, duocVeLuc: null }); // muộn 25′ ⇒ đề xuất trừ 0,25
  const du = xetXacNhanTruc({ ca: TOI, vao: h(17, 15), ra: h(21), duocDenLuc: null, duocVeLuc: null });
  const c = (p: Partial<Parameters<typeof canQlcsQuyetSoCa>[0]> = {}) => canQlcsQuyetSoCa({ theoPhanCong: true, deXuat: muon, lop: "TU_DONG", donViHieuLuc: null, quyetDinh: null, ...p });
  it("[XNC-QD-01] muộn/sớm vượt ngưỡng + parttime + chưa quyết ⇒ chờ quyết", () => {
    expect(muon.trangThai).toBe("CHO_QLCS_DE_XUAT");
    expect(c()).toBe(true);
    expect(c({ lop: "XEM_TAY" })).toBe(true);
    expect(c({ quyetDinh: "NEEDS_INFO" })).toBe(true);
  });
  it("[XNC-QD-02] đủ giờ · không phải parttime · không xét được ⇒ KHÔNG", () => {
    expect(c({ deXuat: du })).toBe(false);
    expect(c({ theoPhanCong: false })).toBe(false);
    expect(c({ deXuat: null })).toBe(false);
  });
  it("[XNC-QD-03] không có lượt quét (CHAN) · chưa hết ca (CHO) · đã có đơn vị xác nhận · đã quyết ⇒ KHÔNG", () => {
    expect(c({ lop: "CHAN" })).toBe(false);
    expect(c({ lop: "CHO" })).toBe(false);
    expect(c({ lop: "KHONG_AP_DUNG" })).toBe(false);
    expect(c({ donViHieuLuc: "CONFIRMED" })).toBe(false);
    expect(c({ quyetDinh: "CONFIRMED" })).toBe(false);
    expect(c({ quyetDinh: "REJECTED" })).toBe(false);
  });
  it("[XNC-QD-04] giờ xin muộn đã duyệt che phần muộn ⇒ không còn chờ quyết", () => {
    const coDon = xetXacNhanTruc({ ca: TOI, vao: h(17, 40), ra: h(21), duocDenLuc: h(17, 45), duocVeLuc: null });
    expect(c({ deXuat: coDon })).toBe(false);
  });
});
