// @vitest-environment node
// Nút «Xem trước» mở ĐÚNG trang có ô (E2E TEST 04/12: chọn theo nhóm mở /khoa-hoc cho ảnh cơ sở chỉ có ở /lien-he ⇒ không thấy ảnh nháp).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { layOAnh } from "./danh-muc";
import { duongXemTruocAnToan, trangXemTruocCuaO } from "./nhap-thuan";
import { TRANG_DUNG_ANH } from "./trang-dung";

const xemTruoc = (id: string) => trangXemTruocCuaO(layOAnh(id)!.nhomTrang, TRANG_DUNG_ANH[id]);

describe("[PANH-TD] trang xem trước theo trang THẬT của ô", () => {
  it("[PANH-TD01] các ô đã đo E2E mở đúng trang hiển thị chúng", () => {
    expect(xemTruoc("ae64602080af6eeebb18341c8404c4e4")).toBe("/lien-he"); // ảnh cơ sở — trước: /khoa-hoc
    expect(xemTruoc("0f72f010d69f5bd7650a9e5a4f2a072a")).toBe("/khoa-hoc/sata7"); // hero Sata7 — trước: /
    expect(xemTruoc("4209a2aaa97e9e1118e16cc04c820955")).toBe("/ve-chung-toi"); // founder
    expect(xemTruoc("4e64fe8d1416507464a6f0265d287e76")).toBe("/"); // hero trang chủ
  });
  it("[PANH-TD02] mã không có trong bảng ⇒ lùi về chọn theo nhóm; đường không an toàn trong bảng bị bỏ qua", () => {
    expect(trangXemTruocCuaO(["Về chúng tôi"], undefined)).toBe("/ve-chung-toi");
    expect(trangXemTruocCuaO(["Về chúng tôi"], ["//evil.com", "/api/x"])).toBe("/ve-chung-toi");
  });
  it("[PANH-TD03] bảng sạch: mọi mã là ô có thật, mọi đường là đường nội bộ an toàn, không rỗng", () => {
    const ds = Object.entries(TRANG_DUNG_ANH);
    expect(ds.length).toBeGreaterThan(40);
    for (const [id, trang] of ds) {
      expect(layOAnh(id), id).not.toBeNull();
      expect(trang.length, id).toBeGreaterThan(0);
      for (const t of trang) expect(duongXemTruocAnToan(t), `${id} ${t}`).toBe(t);
    }
  });
  it("[PANH-TD04] dây nối: action tạo link xem trước truyền bảng trang thật của ô", () => {
    const a = readFileSync(resolve(process.cwd(), "app/(admin)/admin/site-content/anh-public/actions.ts"), "utf8");
    expect(a).toContain("trangXemTruocCuaO(o.nhomTrang, TRANG_DUNG_ANH[o.id])");
  });
});
