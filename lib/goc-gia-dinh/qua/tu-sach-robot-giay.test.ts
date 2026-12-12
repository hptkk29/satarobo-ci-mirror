/**
 * [GGD-RG-*] Lưới gấp Robot giấy: GẤP THỬ trong 3D (xoay 90° quanh từng nếp gấp) rồi kiểm hộp khép kín:
 * đủ 12 cạnh, mỗi cạnh đúng hai mặt, cạnh nào không dính liền thì có ĐÚNG MỘT tai dán, hai mép ghép dài bằng nhau.
 */
import { describe, expect, it } from "vitest";
import { LE_MAU, ROBOT_GIAY, VUNG_IN_A4, lapHop, type Doan, type LuoiHop, type Mat, type TenMat } from "./tu-sach-robot-giay";

type V = [number, number, number];
type BienDoi = (p: V) => V;
const tru = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cong = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const nhan = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const cham = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cheo = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const bonCanh = (m: Mat): Doan[] => {
  const [x0, y0, x1, y1] = [m.x, m.y, m.x + m.rong, m.y + m.cao];
  return [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x0, y1], [x1, y1]], [[x0, y0], [x0, y1]]];
};
const khoaPhang = (d: Doan) => d.map((p) => p.join(",")).sort().join(" ");

/** Xoay 90° quanh đường thẳng chứa `truc`, chọn chiều đưa tâm mặt con về phía z âm. */
function gapQuanh(truc: Doan, tam: V): BienDoi {
  const a: V = [truc[0][0], truc[0][1], 0];
  const ab: V = tru([truc[1][0], truc[1][1], 0], a);
  const k = nhan(ab, 1 / Math.hypot(...ab));
  const xoay = (chieu: number): BienDoi => (p) => {
    const v = tru(p, a);
    // Rodrigues với góc ±90°
    return cong(a, cong(nhan(cheo(k, v), chieu), nhan(k, cham(k, v))));
  };
  return xoay(1)(tam)[2] < 0 ? xoay(1) : xoay(-1);
}

function gapHop(l: LuoiHop) {
  const bd = new Map<TenMat, BienDoi>([["truoc", (p) => p]]);
  const hang: TenMat[] = ["truoc"];
  while (hang.length) {
    const tenCha = hang.shift();
    const cha = l.mat.find((m) => m.ten === tenCha)!;
    for (const con of l.mat) {
      if (bd.has(con.ten)) continue;
      const chung = l.netGap.find((g) => [cha, con].every((m) => bonCanh(m).some((c) => khoaPhang(c) === khoaPhang(g))));
      if (!chung) continue;
      const r = gapQuanh(chung, [con.x + con.rong / 2, con.y + con.cao / 2, 0]);
      const T = bd.get(cha.ten)!;
      bd.set(con.ten, (p) => T(r(p)));
      hang.push(con.ten);
    }
  }
  const lam = (n: number) => Math.round(n * 1000) / 1000 + 0;
  const khoa3 = (ten: TenMat, d: Doan) => d.map((p) => bd.get(ten)!([p[0], p[1], 0]).map(lam).join(",")).sort().join(" | ");
  return { bd, khoa3 };
}

const HOP = [["thân", ROBOT_GIAY.than], ["đầu", ROBOT_GIAY.dau]] as const;

describe.each(HOP)("[GGD-RG] khối %s", (_ten, l) => {
  it("[GGD-RG-01] sáu mặt gấp được hết, mặt đối nhau cùng kích thước", () => {
    expect(gapHop(l).bd.size).toBe(6);
    const k = (t: TenMat) => { const m = l.mat.find((x) => x.ten === t)!; return [m.rong, m.cao]; };
    expect(k("truoc")).toEqual(k("sau"));
    expect(k("trai")).toEqual(k("phai"));
    expect(k("tren")).toEqual(k("duoi"));
    expect(k("truoc")).toEqual([l.rong, l.cao]);
    expect(k("trai")).toEqual([l.sau, l.cao]);
    expect(k("tren")).toEqual([l.rong, l.sau]);
  });

  it("[GGD-RG-02] gấp xong là hộp kín: 8 đỉnh, 12 cạnh, mỗi cạnh đúng hai mép (⇒ mép ghép dài bằng nhau)", () => {
    const { bd, khoa3 } = gapHop(l);
    const dinh = new Set(l.mat.flatMap((m) => bonCanh(m).flatMap((c) => c.map((p) => bd.get(m.ten)!([p[0], p[1], 0]).map((n) => Math.round(n)).join(",")))));
    expect(dinh.size).toBe(8);
    const dem = new Map<string, number>();
    for (const m of l.mat) for (const c of bonCanh(m)) dem.set(khoa3(m.ten, c), (dem.get(khoa3(m.ten, c)) ?? 0) + 1);
    expect(dem.size).toBe(12);
    expect([...dem.values()].every((n) => n === 2)).toBe(true);
  });

  it("[GGD-RG-03] 5 cạnh dính liền + 7 tai phủ đúng 7 cạnh còn lại, mỗi cạnh một tai", () => {
    const { khoa3 } = gapHop(l);
    const dinhLien = new Set(l.netGap.flatMap((g) => l.mat.filter((m) => bonCanh(m).some((c) => khoaPhang(c) === khoaPhang(g))).map((m) => khoa3(m.ten, g))));
    expect(dinhLien.size).toBe(5);
    const coTai = l.cacTai.map((t) => {
      const m = l.mat.find((x) => x.ten === t.cuaMat)!;
      expect(bonCanh(m).map(khoaPhang), `tai ${t.so} mọc đúng cạnh của mặt ${t.cuaMat}`).toContain(khoaPhang(t.goc));
      return khoa3(t.cuaMat, t.goc);
    });
    expect(coTai).toHaveLength(7);
    expect(new Set(coTai).size).toBe(7);
    expect(coTai.filter((c) => dinhLien.has(c))).toEqual([]);
  });

  it("[GGD-RG-04] vừa vùng in A4; tai không đè lên mặt nào; mọi nét nằm trong khung", () => {
    expect(l.khung.rong).toBeLessThanOrEqual(VUNG_IN_A4.rong);
    expect(l.khung.cao).toBeLessThanOrEqual(VUNG_IN_A4.cao);
    const diem = [...l.netCat, ...l.netGap].flat();
    for (const [x, y] of diem) {
      expect(x >= 0 && x <= l.khung.rong && y >= 0 && y <= l.khung.cao, `${x},${y}`).toBe(true);
    }
    for (const t of l.cacTai) {
      const giua: [number, number] = [t.da.reduce((s, p) => s + p[0], 0) / 4, t.da.reduce((s, p) => s + p[1], 0) / 4];
      expect(l.mat.filter((m) => giua[0] > m.x && giua[0] < m.x + m.rong && giua[1] > m.y && giua[1] < m.y + m.cao), `tai ${t.so}`).toEqual([]);
    }
  });

  it("[GGD-RG-05] đường cắt và đường gấp không trùng nhau", () => {
    const gap = new Set([...l.netGap, ...l.cacTai.map((t) => t.goc)].map(khoaPhang));
    expect(l.netCat.filter((c) => gap.has(khoaPhang(c)))).toEqual([]);
  });
});

describe("[GGD-RG-06] đối chứng: lưới sai bị bắt", () => {
  it("một mặt bị đổi bề rộng ⇒ hộp không khép", () => {
    const l = lapHop(50, 60, 35);
    const sai: LuoiHop = { ...l, mat: l.mat.map((m) => (m.ten === "sau" ? { ...m, rong: m.rong - 5 } : m)) };
    const { khoa3 } = gapHop(sai);
    const dem = new Map<string, number>();
    for (const m of sai.mat) for (const c of bonCanh(m)) dem.set(khoa3(m.ten, c), (dem.get(khoa3(m.ten, c)) ?? 0) + 1);
    expect([...dem.values()].every((n) => n === 2)).toBe(false);
  });
});

describe("[GGD-RG-07] mảng màu không đè đường cắt/gấp (in đen trắng vẫn thấy đường)", () => {
  it("lề màu ≥ 1,5 mm và sáu mảnh dẹt: hai tay, hai chân, hai ăng-ten", () => {
    expect(LE_MAU).toBeGreaterThanOrEqual(1.5);
    expect(ROBOT_GIAY.manh.map((m) => [m.ten, m.soManh])).toEqual([["Tay", 2], ["Chân", 2], ["Ăng-ten", 2]]);
    for (const m of ROBOT_GIAY.manh) {
      expect(m.rong).toBeLessThanOrEqual(VUNG_IN_A4.rong);
      expect(m.cao).toBeLessThanOrEqual(VUNG_IN_A4.cao);
    }
  });
});
