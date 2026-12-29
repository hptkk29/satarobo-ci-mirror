import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { canVoHieuTaiKhoan } from "@/lib/hr/nghi-viec";

// Lưới ghim dây nối: nhập Excel đổi hồ sơ sang nghỉ việc PHẢI khoá tài khoản + đóng lịch ca như đường sửa từng người.
describe("[NVX] nhập Excel nghỉ việc", () => {
  const src = readFileSync(resolve(process.cwd(), "app/api/admin/import/employees/route.ts"), "utf8").replace(/\/\/.*$/gm, "");
  it("[NVX-01] route gọi canVoHieuTaiKhoan( và xuLySauNghiViec( — mỗi thứ đúng một lời gọi", () => {
    expect(src.match(/canVoHieuTaiKhoan\(/g)?.length).toBe(1);
    expect(src.match(/xuLySauNghiViec\(/g)?.length).toBe(1);
  });
  it("[NVX-02] chỉ khi CHUYỂN VÀO nhóm đã nghỉ (hồ sơ vốn đã nghỉ thì không xử lý lại)", () => {
    expect(canVoHieuTaiKhoan("ACTIVE", "RESIGNED")).toBe(true);
    expect(canVoHieuTaiKhoan("RESIGNED", "RESIGNED")).toBe(false);
    expect(canVoHieuTaiKhoan("ACTIVE", undefined)).toBe(false);
  });
});
