import { describe, expect, it } from "vitest";
import { choNghiLuiLich } from "./buoi-khong-ai-den";

describe("nút 'Nghỉ & lùi lịch' hiện khi nào", () => {
  const b = { status: "COMPLETED", soDiemDanh: 1, soCoMat: 0, soNhanXet: 0 };
  it("[KAD-01] đã chốt, đã điểm danh, không bé nào đến ⇒ CHO (ca sata4.17h30-T6.CS2-P302 27/12/2026)", () => {
    expect(choNghiLuiLich(b)).toBe(true);
    expect(choNghiLuiLich({ ...b, status: "SCHEDULED", soDiemDanh: 5 })).toBe(true);
  });
  it("[KAD-02] có bé đến / có nhận xét / đã huỷ / đã chốt mà không có điểm danh ⇒ KHÔNG", () => {
    expect(choNghiLuiLich({ ...b, soDiemDanh: 5, soCoMat: 1 })).toBe(false);
    expect(choNghiLuiLich({ ...b, soNhanXet: 1 })).toBe(false);
    expect(choNghiLuiLich({ ...b, status: "CANCELLED" })).toBe(false);
    expect(choNghiLuiLich({ ...b, soDiemDanh: 0 })).toBe(false);
  });
  it("[KAD-03] buổi chưa điểm danh: như cũ", () => {
    expect(choNghiLuiLich({ status: "SCHEDULED", soDiemDanh: 0, soCoMat: 0, soNhanXet: 0 })).toBe(true);
  });
});
