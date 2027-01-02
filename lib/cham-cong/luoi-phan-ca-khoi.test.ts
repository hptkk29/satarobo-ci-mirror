// [LPC-K] — ai hiện ở lưới khối nào (chủ dự án chốt 28/11/2026).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { nguoiThuocKhoi, oCuaKhoiKhac } from "./luoi-phan-ca";

const HO = "hoi-so";
const khung = (...k: string[]) => new Set(k);

describe("[LPC-K] thành viên lưới phân ca", () => {
  it("[LPC-K1] người có khung ở HO không hiện ở cơ sở dù có ô chịu công tại đó; GV có khung ở cơ sở không hiện ở HO", () => {
    expect(nguoiThuocKhoi("cs2", khung(HO))).toBe(false);
    expect(nguoiThuocKhoi(HO, khung(HO))).toBe(true);
    expect(nguoiThuocKhoi(HO, khung("cs1"))).toBe(false);
    expect(nguoiThuocKhoi("cs1", khung("cs1"))).toBe(true);
  });
  it("[LPC-K2] khung ở hai khối ⇒ hiện cả hai; chưa có khung ở đâu ⇒ theo ô (không biến mất)", () => {
    expect([nguoiThuocKhoi("cs1", khung("cs1", "cs2")), nguoiThuocKhoi("cs2", khung("cs1", "cs2"))]).toEqual([true, true]);
    expect(nguoiThuocKhoi("cs2", undefined)).toBe(true);
    expect(nguoiThuocKhoi("cs2", khung())).toBe(true);
  });
  it("[LPC-K3] ô chịu công khối khác chỉ ĐỌC khi khối đó cũng liệt kê người này — không để ô nào hết chỗ sửa", () => {
    expect(oCuaKhoiKhac("cs2", HO, khung(HO))).toBe(false); // khối cs2 không liệt kê ⇒ sửa tại HO
    expect(oCuaKhoiKhac("cs2", "cs1", khung("cs1", "cs2"))).toBe(true);
    expect(oCuaKhoiKhac("cs1", "cs1", khung("cs1"))).toBe(false);
    expect(oCuaKhoiKhac("cs2", "cs1", undefined)).toBe(true); // chưa có khung: cs2 vẫn liệt kê theo ô
  });
  it("[LPC-K4] loader đọc khung MỌI khối không qua scope và dùng đúng hai hàm trên", () => {
    const t = readFileSync(resolve(process.cwd(), "lib/cham-cong/luoi-phan-ca-db.ts"), "utf8");
    expect(t).toContain("await db.shiftWeeklyPattern.findMany({ where: { userId: { in: ungVien }, effectiveTo: null }");
    expect(t).toContain("ungVien.filter((u) => nguoiThuocKhoi(coSo, khungCua.get(u)))");
    expect(t).toContain("oCuaKhoiKhac(a.centerId, coSo, khungCua.get(userId))");
  });
});
