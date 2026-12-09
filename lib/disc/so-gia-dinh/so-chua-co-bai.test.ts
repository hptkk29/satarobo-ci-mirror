/**
 * [FA-W5-DISC] M2 — sổ gia đình vừa được tạo từ «Hồ sơ gia đình»: có chủ sổ + con nhưng CHƯA có bài DISC, chưa có bản phân tích.
 * `/portal/disc` phải dựng được MỌI màn từ trạng thái này (không ném, không «NaN/undefined», không báo cáo giả). Dữ liệu giả.
 */
import { describe, expect, it } from "vitest";
import { GOC_GIO, tv } from "./fixture";
import type { DauVaoMan } from "./man-hinh";
import { dungManCaNhan, dungManGiaDinh, dungManTheCap, dungManThanhVien } from "./man-hinh";
import { boDeChoBai } from "./dinh-tuyen-bai";
import { laTreEm } from "./vai";

function soVuaTao(): DauVaoMan {
  return {
    thanhVien: [tv("me", "Mẹ Lan", "me", null, 0), tv("con1", "Bé An", "con", "3", 1), tv("con2", "Bé Bo", "con", "mam-non", 2), tv("con3", "Bé Chưa Rõ", "con", null, 3)],
    bai: [],
    chup: null,
    soBan: null,
    taoLucPhanTich: null,
    tenGiaDinh: "Gia đình",
    chuSoId: "me",
    dangNhap: new Map(),
    bayGio: GOC_GIO,
  };
}

const sach = (x: unknown) => expect(JSON.stringify(x)).not.toMatch(/undefined|NaN|\[object/);

describe("[FA-W5-DISC-02] con «Chưa rõ» (form cho phép bỏ trống lớp và tuổi ⇒ lop null, namSinh null)", () => {
  const be = { vaiTro: "con" as const, lop: null, tuoi: null };
  it("định tuyến bộ đề trả lý do CÓ KIỂM SOÁT, không ném", () => {
    expect(boDeChoBai(be, "TU_LAM")).toEqual({ duoc: false, lyDo: "CHUA_CO_LOP" });
    expect(boDeChoBai(be, "GOC_NHIN")).toEqual({ duoc: false, lyDo: "CHUA_CO_LOP" });
  });
  it("chủ sổ (người lớn) vẫn làm được bộ PH dù chưa có con nào có lớp", () => {
    expect(boDeChoBai({ vaiTro: "me", lop: null, tuoi: null }, "TU_LAM")).toEqual({ duoc: true, boDe: "PH" });
  });
});

describe("[FA-W5-DISC-01] sổ có con, chưa có bài", () => {
  it("tab Gia đình: không ném, không báo cáo, các tầng sau khoá, mọi thành viên «chưa làm»", () => {
    const vm = dungManGiaDinh(soVuaTao());
    expect(vm.baoCao).toBeNull();
    expect(vm.tang.map((t) => t.trangThai)).not.toContain("mo");
    expect(vm.thanhVien.map((t) => t.trangThai)).toEqual(["chua", "chua", "chua", "chua"]);
    sach(vm);
  });
  it("tab Cá nhân: thành viên chưa có bài ⇒ null (trang sẽ chuyển sang đề làm bài), không ném", () => {
    expect(dungManCaNhan(soVuaTao(), "con1")).toBeNull();
    expect(dungManCaNhan(soVuaTao(), "khong-co")).toBeNull();
  });
  it("tab Thẻ cặp: khoá có lý do, không thẻ nào", () => {
    const vm = dungManTheCap(soVuaTao());
    expect(vm.soThe).toBe(0);
    expect(vm.khoa).toBeTruthy();
    sach(vm);
  });
  it("tab Thành viên: liệt kê đủ chủ sổ + 2 con", () => {
    const vm = dungManThanhVien(soVuaTao(), "Gia đình", [], false, laTreEm, 8);
    expect(vm.thanhVien).toHaveLength(4);
    sach(vm);
  });
});
