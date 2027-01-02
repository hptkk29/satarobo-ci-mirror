import { describe, expect, it } from "vitest";

import { chuVong, nuaNhan, tenGiuaCau, traiNhan, viTri } from "./hinh";

describe("[DNH] tên trong vòng và vị trí trên bản đồ", () => {
  it.each([
    ["Mẹ", "Mẹ"],
    ["Bé 2", "Bé 2"],
    ["Nguyễn Hoàng Minh", "Minh"],
    ["Trần Ngọc Bảo Khuyên", "Khuyên"],
    ["Nguyễn Thị Phương Nghiêng", "Nghiêng"],
    ["Con trai 2", "trai 2"],
    ["Nguyễn Phương", "Phương"],
  ])("%s ⇒ %s: luôn là từ trọn vẹn", (ten, chu) => expect(chuVong(ten)).toBe(chu));

  it("tên riêng giữ chữ hoa giữa câu, tên theo vai viết thường", () => {
    expect([tenGiuaCau("Mẹ"), tenGiuaCau("Bé 1"), tenGiuaCau("Bé Na"), tenGiuaCau("Lan")]).toEqual(["mẹ", "bé 1", "Bé Na", "Lan"]);
  });

  it("nhãn dài nhất ở sát mép được giữ trong khung 300px", () => {
    // Đo trên TEST ở 360px: «Khác khi ở chỗ đông» rộng khoảng 190px, đường Bố và Bé 2 nằm ở 75% nên từng tràn mép phải.
    expect(nuaNhan("Khác khi ở chỗ đông")).toBeGreaterThanOrEqual(95);
    expect(nuaNhan("Khác khi ở chỗ đông") * 2).toBeLessThan(300);
    expect(traiNhan(75, "Khác khi ở chỗ đông")).toBe("clamp(96px, 75%, calc(100% - 96px))");
  });

  /** Điện thoại 360px: bản đồ rộng khoảng 300px, cao 340px (nhà đông: 600px, vòng 76px). */
  it("1 đến 8 người, mọi cách chia người lớn / con: không vòng nào chồng nhau, không ai ra ngoài khung", () => {
    for (let n = 1; n <= 8; n++) {
      for (let lon = 0; lon <= n; lon++) {
        const ds = Array.from({ length: n }, (_, i) => ({ id: `${i}`, laTre: i >= lon }));
        const vt = Object.values(viTri(ds));
        expect(vt).toHaveLength(n);
        const soHang = new Set(vt.map(([, y]) => y)).size;
        const [cao, vong] = Math.max(lon, n - lon) > 4 ? [600, 76] : [340, 72];
        expect(soHang).toBeGreaterThan(0);
        for (const [i, p] of vt.entries()) {
          expect(p[0]).toBeGreaterThanOrEqual(8);
          expect(p[0]).toBeLessThanOrEqual(92);
          for (const q of vt.slice(i + 1)) {
            expect(Math.hypot(((p[0] - q[0]) / 100) * 300, ((p[1] - q[1]) / 100) * cao), `${n} người, ${lon} người lớn`).toBeGreaterThan(vong);
          }
        }
      }
    }
  });
});
