// Phân quyền «Leads đầu tư»: chỉ SUPER_ADMIN; menu, cổng trang, route admin đồng bộ; điều hướng công khai theo cờ.
import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { dungMucNav } from "@/components/public/v3/khung/nav";

describe("quyền leads đầu tư", () => {
  it("chỉ SUPER_ADMIN xem và sửa", () => {
    expect(PERMISSIONS["investor-leads:view"]).toEqual(["SUPER_ADMIN"]);
    expect(PERMISSIONS["investor-leads:edit"]).toEqual(["SUPER_ADMIN"]);
    expect(PAGE_GATES["/leads-dau-tu"]).toEqual(["investor-leads:view"]);
  });
  it("mục «Đầu tư» đứng ngay sau «Liên hệ» khi cờ bật, vắng khi tắt", () => {
    const tat = { tuSach: false, sucKhoe: false };
    const bat = dungMucNav(false, tat, false, false, true).map((m) => m.nhan);
    expect(bat.indexOf("Đầu tư")).toBe(bat.indexOf("Liên hệ") + 1);
    expect(dungMucNav(false, tat).map((m) => m.nhan)).not.toContain("Đầu tư");
  });
});
