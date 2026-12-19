import { describe, expect, it } from "vitest";
import { docLocLoai, loaiCuaCaseTuDong, loaiGhiPhanLoai, loaiTuMaPhanLoai, loaiTuNguon, NHAN_LOAI_CASE } from "./loai-bu-vuot";

describe("loai-bu-vuot", () => {
  it("[LBV-01] chỉ ORDER_CONVERSION là học vượt; mọi nguồn khác (kể cả lạ / thiếu / di trú) là học bù", () => {
    expect(loaiTuNguon("ORDER_CONVERSION")).toBe("VUOT");
    for (const s of ["ABSENCE", "MANUAL", "SYSTEM_MIGRATION", "OTHER", "", null, undefined, "order_conversion"]) {
      expect(loaiTuNguon(s as string | null | undefined)).toBe("BU");
    }
  });

  it("[LBV-02] mã phân loại buổi: VUOT ⇒ vượt; BU / null / mã khác ⇒ bù", () => {
    expect(loaiTuMaPhanLoai("VUOT")).toBe("VUOT");
    expect(loaiTuMaPhanLoai("BU")).toBe("BU");
    expect(loaiTuMaPhanLoai(null)).toBe("BU");
    expect(loaiTuMaPhanLoai("CHINH_THUC")).toBe("BU");
  });

  it("[LBV-03] bộ lọc URL chỉ nhận bu / vuot", () => {
    expect(docLocLoai("vuot")).toBe("VUOT");
    expect(docLocLoai(" BU ")).toBe("BU");
    expect(docLocLoai("tat-ca")).toBeUndefined();
    expect(docLocLoai(undefined)).toBeUndefined();
  });

  it("[LBV-04] loại của case: toàn vượt ⇒ VUOT; toàn bù ⇒ BU; không còn dòng ⇒ null", () => {
    expect(loaiCuaCaseTuDong(["VUOT", "VUOT"])).toBe("VUOT");
    expect(loaiCuaCaseTuDong(["BU"])).toBe("BU");
    expect(loaiCuaCaseTuDong([])).toBeNull();
  });

  it("[LBV-05] case trộn bù + vượt (27/11/2026) ⇒ CA_HAI, nhãn nói đủ cả hai, không phụ thuộc thứ tự", () => {
    expect(loaiCuaCaseTuDong(["VUOT", "BU"])).toBe("CA_HAI");
    expect(loaiCuaCaseTuDong(["BU", "VUOT"])).toBe("CA_HAI");
    expect(NHAN_LOAI_CASE.CA_HAI).toBe("Bù + vượt");
  });

  it("[LBV-06] phân loại buổi phải ghi: chỉ TOÀN vượt mới là VUOT; trộn (mọi thứ tự) / toàn bù / trống ⇒ BU", () => {
    expect(loaiGhiPhanLoai(["VUOT", "VUOT"])).toBe("VUOT");
    expect(loaiGhiPhanLoai(["VUOT", "BU"])).toBe("BU");
    expect(loaiGhiPhanLoai(["BU", "VUOT"])).toBe("BU");
    expect(loaiGhiPhanLoai(["BU"])).toBe("BU");
    expect(loaiGhiPhanLoai([])).toBe("BU");
  });
});
