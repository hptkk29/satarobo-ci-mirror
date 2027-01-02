import { describe, expect, it } from "vitest";
import {
  NHAN_VAI_NGUOI_LAM,
  VAI_NGUOI_LAM,
  bacHocBoDeSchema,
  buocBatDauSchema,
  buocTienTrinhSchema,
  emailSchema,
  ketQuaMoiSchema,
  luuMoiSchema,
} from "./hop-dong";

const bai = { maBoDe: "TH", traLoi: { c1: 1 } };

describe("hợp đồng tiến trình DISC", () => {
  it("bước 1 chỉ nhận SĐT + dongY:true, gỡ khoá lạ (không hoTen/email/namSinh)", () => {
    const r = buocBatDauSchema.safeParse({ soDienThoai: "0912345678", dongY: true, hoTen: "A", email: "a@b.vn", namSinh: 2017 });
    expect(r.success).toBe(true);
    expect(r.success && Object.keys(r.data).sort()).toEqual(["dongY", "soDienThoai"]);
    expect(buocBatDauSchema.safeParse({ soDienThoai: "0912345678", dongY: false }).success).toBe(false);
    expect(buocBatDauSchema.safeParse({ soDienThoai: "0912345678" }).success).toBe(false);
  });
  it("năm vai trò, đủ nhãn", () => {
    expect([...VAI_NGUOI_LAM]).toEqual(["BO", "ME", "ONG", "BA", "KHAC"]);
    for (const v of VAI_NGUOI_LAM) expect(NHAN_VAI_NGUOI_LAM[v].length).toBeGreaterThan(0);
    expect(buocTienTrinhSchema.safeParse({ buoc: "VAI", vai: "CHA" }).success).toBe(false);
  });
  it("bước lớp: MN hoặc 1..12, không năm sinh/tên; không còn bước EMAIL ở /tien-trinh", () => {
    for (const b of ["MN", "1", "12"]) expect(buocTienTrinhSchema.safeParse({ buoc: "LOP", bacHoc: b }).success).toBe(true);
    for (const b of ["0", "13", "mn", 5]) expect(buocTienTrinhSchema.safeParse({ buoc: "LOP", bacHoc: b }).success).toBe(false);
    const r = buocTienTrinhSchema.safeParse({ buoc: "LOP", bacHoc: "3", namSinh: 2017, hoTen: "Bé" });
    expect(r.success && Object.keys(r.data).sort()).toEqual(["bacHoc", "buoc"]);
    expect(buocTienTrinhSchema.safeParse({ buoc: "EMAIL", email: "a@b.vn" }).success).toBe(false);
  });
  it("emailSchema chuẩn hoá chữ thường, từ chối sai định dạng", () => {
    expect(emailSchema.safeParse("  A@Example.COM ").data).toBe("a@example.com");
    expect(emailSchema.safeParse("khong-phai-email").success).toBe(false);
  });
  it("bộ đề / kết quả / lưu: con chỉ có bậc học", () => {
    expect(bacHocBoDeSchema.safeParse({ vai: "HS", bacHoc: "4" }).success).toBe(true);
    expect(bacHocBoDeSchema.safeParse({ vai: "PH" }).success).toBe(true);
    expect(ketQuaMoiSchema.safeParse({ con: { bacHoc: "4" }, bai: { phuHuynh: bai, hocSinh: bai } }).success).toBe(true);
    expect(ketQuaMoiSchema.safeParse({ con: { bacHoc: "4", namSinh: 2016 }, bai: { phuHuynh: bai, hocSinh: bai } }).success).toBe(false);
    const luu = { idempotencyKey: "khoa-gia-0123456789abcdef", vai: "ONG", bacHoc: "2", bai: { phuHuynh: bai, hocSinh: bai }, dongY: { xuLyHoSo: true } };
    const r = luuMoiSchema.safeParse({ ...luu, soDienThoai: "0912345678", hoTen: "X", namSinh: 2016 });
    expect(r.success && Object.keys(r.data).sort()).toEqual(["bacHoc", "bai", "dongY", "idempotencyKey", "vai"]);
    expect(luuMoiSchema.safeParse({ ...luu, dongY: { xuLyHoSo: false } }).success).toBe(false);
    expect(luuMoiSchema.safeParse({ ...luu, vai: "NGUOI_GIAM_HO" }).success).toBe(false);
  });
});

describe("[PP-LOAI] loại báo cáo · tầng · lớp 3", async () => {
  const hd = await import("./hop-dong");
  it("năm tầng, hai loại; chỉ PHAN_HOA_THAP là GIỚI HẠN và nó KHÔNG mang điểm", () => {
    expect([...hd.TANG_BAO_CAO]).toEqual(["NOI_BAT", "KET_HOP", "CAN_BANG", "DIEM_THAP", "PHAN_HOA_THAP"]);
    expect([...hd.LOAI_BAO_CAO]).toEqual(["DAY_DU", "GIOI_HAN"]);
    expect(hd.phanLoaiBaoCaoSchema.safeParse({ loai: "DAY_DU", tang: "KET_HOP", goiY: [] }).success).toBe(true);
    expect(hd.phanLoaiBaoCaoSchema.safeParse({ loai: "GIOI_HAN", tang: "PHAN_HOA_THAP", lyDo: "TRA_LOI_PHANG", goiY: ["TRO_CHUYEN_1"] }).success).toBe(true);
    // không lẫn: GIỚI HẠN không được mang tầng có điểm, DAY_DU không được mang PHAN_HOA_THAP
    expect(hd.phanLoaiBaoCaoSchema.safeParse({ loai: "GIOI_HAN", tang: "NOI_BAT", lyDo: "TRA_LOI_PHANG", goiY: [] }).success).toBe(false);
    expect(hd.phanLoaiBaoCaoSchema.safeParse({ loai: "DAY_DU", tang: "PHAN_HOA_THAP", goiY: [] }).success).toBe(false);
    expect(hd.phanLoaiBaoCaoSchema.safeParse({ loai: "GIOI_HAN", tang: "PHAN_HOA_THAP", lyDo: "GIA_TRI_KHONG_HOP_LE", goiY: [] }).success).toBe(false);
    const r = hd.phanLoaiBaoCaoSchema.parse({ loai: "GIOI_HAN", tang: "PHAN_HOA_THAP", lyDo: "TRA_LOI_PHANG", goiY: [], diem: { D: 1 } });
    expect("diem" in r).toBe(false);
  });
  it("duDu8: boolean tuỳ chọn ở bo-de, ket-qua.con, luu; không nhận năm sinh/ngày sinh", () => {
    expect(bacHocBoDeSchema.safeParse({ vai: "HS", bacHoc: "3", duDu8: false }).success).toBe(true);
    expect(bacHocBoDeSchema.safeParse({ vai: "HS", bacHoc: "3", duDu8: "false" }).success).toBe(false);
    expect(ketQuaMoiSchema.safeParse({ con: { bacHoc: "3", duDu8: true }, bai: { phuHuynh: bai, hocSinh: bai } }).success).toBe(true);
    expect(ketQuaMoiSchema.safeParse({ con: { bacHoc: "3", duDu8: true, ngaySinh: "2018-01-01" }, bai: { phuHuynh: bai, hocSinh: bai } }).success).toBe(false);
    const luu = { idempotencyKey: "khoa-gia-0123456789abcdef", vai: "BO", bacHoc: "3", duDu8: false, bai: { phuHuynh: bai, hocSinh: bai }, dongY: { xuLyHoSo: true } };
    expect(luuMoiSchema.safeParse(luu).success).toBe(true);
    expect(luuMoiSchema.parse({ ...luu, namSinh: 2018 })).not.toHaveProperty("namSinh");
  });
});
