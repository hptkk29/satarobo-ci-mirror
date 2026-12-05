// D2 — luật thuần của ảnh theo vị trí (Owner 04/12/2026 mục IV).
import { describe, expect, it } from "vitest";
import { cauXacNhanPhamVi, chonAnh, doanKhoa, laKhoaViTri, phamViXuatBanTheoMa, phamViXuatBanTheoViTri, type ViTriAnh } from "./vi-tri-thuan";
import { vtChonKhoa, vtCoSo, vtCoSoGioiThieu, vtRobot } from "./vi-tri-khoa";

const A = { url: "https://cdn.satarobo.vn/uploads/images/2026-12/a.webp", w: 400, h: 300 };
const B = { url: "https://cdn.satarobo.vn/uploads/images/2026-12/b.webp", w: 400, h: 300 };
const vt = (k: string, ma: string): ViTriAnh => ({ vt: k, ma, trang: "/", nhanTrang: "Trang chủ", nhanKhu: "Khu", nhanO: k });

describe("[PAV-01] khoá vị trí", () => {
  it("[PAV-01a] đúng dạng <trang>/<khu>/<ô>[/<phần>], chữ thường, ≤ 120 ký tự", () => {
    expect(laKhoaViTri("lien-he/co-so/anh/cs1")).toBe(true);
    expect(laKhoaViTri("trang-chu/hero/anh-chinh")).toBe(true);
    for (const sai of ["trang-chu/hero", "a/b/c/d/e", "Trang-chu/hero/anh", "trang-chu//anh", "/trang-chu/hero/anh", "trang chu/hero/anh", "../x/y", `a/b/${"c".repeat(120)}`, 5, null])
      expect(laKhoaViTri(sai), String(sai)).toBe(false);
  });
  it("[PAV-01b] khoá theo DANH TÍNH: bỏ dấu tiếng Việt, đ→d, ký tự lạ → gạch nối; mã cơ sở chữ thường", () => {
    expect(doanKhoa("Khủng long")).toBe("khung-long");
    expect(doanKhoa("Bộ điều khiển trung tâm")).toBe("bo-dieu-khien-trung-tam");
    expect(doanKhoa("  Xe đua F1!! ")).toBe("xe-dua-f1");
    expect(vtRobot("alpha", "Khủng long")).toBe("trang-chu/robot/alpha/khung-long");
    expect(vtChonKhoa("combo-sata1-sata2")).toBe("trang-chu/chon-khoa/combo-sata1-sata2");
    expect(vtCoSo("lien-he/co-so/anh", "CS2")).toBe("lien-he/co-so/anh/cs2");
    expect(vtCoSoGioiThieu("CS1")).toBe("ve-chung-toi/co-so/anh/cs1");
  });
  it("[PAV-01c] khoá gốc của khối thiếu hoặc làm khoá con sai dạng ⇒ KHÔNG có vị trí (ảnh vẫn theo mã)", () => {
    expect(vtCoSo(undefined, "CS1")).toBeUndefined();
    expect(vtCoSo("a/b/c/d", "CS1")).toBeUndefined(); // 5 đoạn
  });
});

describe("[PAV-02] thứ tự chọn ảnh: riêng của vị trí → theo mã → ảnh gốc", () => {
  it("[PAV-02a] vị trí có ảnh riêng thắng ảnh theo mã; vị trí khác cùng mã vẫn theo mã", () => {
    expect(chonAnh("m1", "p/k/o1", { m1: A }, { "p/k/o1": B })).toBe(B);
    expect(chonAnh("m1", "p/k/o2", { m1: A }, { "p/k/o1": B })).toBe(A);
  });
  it("[PAV-02b] không có `vt` (chỗ gọi chưa chuyển) ⇒ chỉ theo mã; không có gì ⇒ undefined (ảnh gốc)", () => {
    expect(chonAnh("m1", undefined, { m1: A }, { "p/k/o1": B })).toBe(A);
    expect(chonAnh("m2", "p/k/o1", {}, {})).toBeUndefined();
  });
  it("[PAV-02c] ảnh riêng của vị trí KHÔNG lan sang chỗ gọi khác có cùng mã", () => {
    expect(chonAnh("m1", undefined, {}, { "p/k/o1": B })).toBeUndefined();
  });
});

describe("[PAV-03] phạm vi ảnh hưởng trước khi xuất bản", () => {
  const so = [vt("p/a/1", "m1"), vt("p/a/2", "m1"), vt("p/b/1", "m1"), vt("p/b/2", "m2")];
  it("[PAV-03a] theo MÃ: mọi vị trí dùng mã đó, TRỪ vị trí đã có ảnh riêng (liệt kê riêng là không đổi)", () => {
    const p = phamViXuatBanTheoMa("m1", so, new Set(["p/a/2"]));
    expect(p.loai).toBe("ma");
    expect(p.viTri.map((v) => v.vt)).toEqual(["p/a/1", "p/b/1"]);
    expect(p.loai === "ma" && p.boQua.map((v) => v.vt)).toEqual(["p/a/2"]);
  });
  it("[PAV-03b] theo VỊ TRÍ: đúng 1 vị trí", () => {
    expect(phamViXuatBanTheoViTri("p/a/2", so).viTri.map((v) => v.vt)).toEqual(["p/a/2"]);
  });
  it("[PAV-03c] câu xác nhận liệt kê trang › khu › ô và số vị trí; dài quá thì rút gọn", () => {
    const c = cauXacNhanPhamVi(phamViXuatBanTheoMa("m1", so, new Set(["p/a/2"])));
    expect(c).toContain("2 vị trí trong sổ sẽ đổi");
    expect(c).toContain("Trang chủ › Khu › p/a/1 (/)");
    expect(c).toContain("1 vị trí đã có ảnh riêng sẽ KHÔNG đổi");
    expect(cauXacNhanPhamVi(phamViXuatBanTheoViTri("p/b/2", so))).toContain("đúng 1 vị trí");
    const nhieu = Array.from({ length: 15 }, (_, i) => vt(`p/x/${i}`, "m9"));
    expect(cauXacNhanPhamVi(phamViXuatBanTheoMa("m9", nhieu, new Set()), 12)).toContain("… và 3 vị trí khác");
  });
  it("[PAV-03d] theo MÃ: nêu cả route đo thật (≤3, có ghi chú giới hạn) lẫn nhóm trang theo mã nguồn; theo VỊ TRÍ thì không", () => {
    const c = cauXacNhanPhamVi(phamViXuatBanTheoMa("m1", so, new Set()), 12, { route: ["/lien-he"], nhom: ["Liên hệ", "Tin tức"] });
    expect(c).toContain("Đo trên TEST, mã này hiển thị rõ nhất ở: /lien-he.");
    expect(c).not.toContain("3 trang lớn nhất");
    expect(c).toContain("Theo mã nguồn, mã có trong các nhóm trang: Liên hệ, Tin tức.");
    expect(c).not.toContain("Góc gia đình, DISC…");
    const ba = cauXacNhanPhamVi(phamViXuatBanTheoMa("m1", so, new Set()), 12, { route: ["/", "/a", "/b"], nhom: [] });
    expect(ba).toContain("(chỉ ghi 3 trang lớn nhất)");
    expect(ba).not.toContain("Theo mã nguồn");
    expect(cauXacNhanPhamVi(phamViXuatBanTheoMa("m1", so, new Set()))).toContain("Chỗ dùng ngoài sổ");
    expect(cauXacNhanPhamVi(phamViXuatBanTheoViTri("p/b/2", so), 12, { route: ["/x"], nhom: ["Y"] })).not.toContain("/x");
  });
});

describe("[KTS] khung dùng chung toàn site (Owner 05/12 mục 1)", () => {
  it("[KTS-01] hộp xác nhận theo mã của logo / nút nổi nói rõ TOÀN SITE; mã thường thì không", async () => {
    const { cauXacNhanPhamVi, KHUNG_TOAN_SITE } = await import("./vi-tri-thuan");
    const p = { loai: "ma" as const, viTri: [], boQua: [] };
    for (const ma of Object.keys(KHUNG_TOAN_SITE)) expect(cauXacNhanPhamVi(p, 12, { route: ["/"], nhom: [], ma })).toMatch(/^⚠ ẢNH KHUNG DÙNG CHUNG TOÀN SITE/);
    expect(cauXacNhanPhamVi(p, 12, { route: ["/"], nhom: [], ma: "ae64602080af6eeebb18341c8404c4e4" })).not.toMatch(/TOÀN SITE/);
  });
});

describe("[KTS-02] phạm vi ảnh khung nói đúng số đo, không «0 vị trí»", () => {
  it("[KTS-02a] logo: mọi trang kể cả đăng nhập/404/GGD; nút nổi: KHÔNG có ở đăng nhập và GGD", async () => {
    const { cauXacNhanPhamVi } = await import("./vi-tri-thuan");
    const p = { loai: "ma" as const, viTri: [], boQua: [] };
    const logo = cauXacNhanPhamVi(p, 12, { route: [], nhom: [], ma: "7f3174f1b3c85f9cd78c9295c2624fe4" });
    const nut = cauXacNhanPhamVi(p, 12, { route: [], nhom: [], ma: "d578e8d03331ab7e220e21254d352bfe" });
    expect(logo).toMatch(/kể cả trang đăng nhập, trang 404 và các trang Góc gia đình/);
    expect(nut).toMatch(/không có ở trang đăng nhập và các trang Góc gia đình/);
    for (const s of [logo, nut]) expect(s).not.toMatch(/0 vị trí trong sổ/);
  });
});
