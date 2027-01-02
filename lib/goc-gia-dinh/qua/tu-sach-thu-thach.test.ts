/**
 * [GGD-TT-*] 30 thử thách: bộ giải ĐỘC LẬP đọc đúng dữ liệu dựng đề, đòi kết quả trùng đáp án gõ tay.
 * Câu có nghiệm phải DUY NHẤT (suy luận, ô số, ma phương, gà thỏ, tuổi, gấp hộp, dãy số trong họ quy tắc đã khai).
 */
import { describe, expect, it } from "vitest";
import { chayChuongTrinh, buoc, docBanDo, traiPhang, trangThaiDau } from "../tro-choi/engine";
import { deBai, TEN_THU, THU_THACH, type DuLieu, type RangBuoc } from "./tu-sach-thu-thach";

function hoanVi<T>(a: readonly T[]): T[][] {
  return a.length <= 1 ? [[...a]] : a.flatMap((x, i) => hoanVi([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r]));
}
const motNghiem = <T,>(ds: T[], gi: string): T => {
  const khac = [...new Set(ds.map((d) => JSON.stringify(d)))];
  if (khac.length !== 1) throw new Error(`${gi}: ${khac.length} nghiệm khác nhau ${khac.slice(0, 4).join(" | ")}`);
  return ds[0]!;
};

/** Họ quy tắc dãy số: mỗi quy tắc nhận dãy, trả số tiếp theo nếu khớp MỌI số đã cho. */
const hieu = (a: readonly number[]) => a.slice(1).map((x, i) => x - a[i]!);
const dau = <T,>(a: T[]) => a[a.length - 1]!;
const hangSo = (a: number[]) => a.every((x) => x === a[0]);
const QUY_TAC: ((d: readonly number[]) => number | null)[] = [
  (d) => (hangSo(hieu(d)) ? dau([...d]) + hieu(d)[0]! : null), // cộng đều
  (d) => (d.length >= 4 && hangSo(hieu(hieu(d))) ? dau([...d]) + dau(hieu(d)) + hieu(hieu(d))[0]! : null), // hiệu tăng đều
  (d) => (d.every((x) => x !== 0) && hangSo(d.slice(1).map((x, i) => x / d[i]!)) ? dau([...d]) * (d[1]! / d[0]!) : null), // nhân đều
  (d) => {
    // hai dãy cộng đều xen kẽ
    if (d.length < 6) return null;
    const rieng = [d.filter((_, i) => i % 2 === 0), d.filter((_, i) => i % 2 === 1)];
    if (!rieng.every((r) => hangSo(hieu(r)))) return null;
    const r = rieng[d.length % 2]!;
    return dau([...r]) + hieu(r)[0]!;
  },
];

function hopLe(thuTu: string[], r: RangBuoc): boolean {
  const i = thuTu.indexOf(r[1]);
  const j = r.length === 3 ? thuTu.indexOf(r[2]!) : -1;
  switch (r[0]) {
    case "truoc": return i < j;
    case "ngay-sau": return i === j + 1;
    case "ke": return Math.abs(i - j) === 1;
    case "khong-ke": return Math.abs(i - j) !== 1;
    case "dau": return i === 0;
    case "cuoi": return i === thuTu.length - 1;
    case "khong-dau": return i !== 0;
    case "khong-cuoi": return i !== thuTu.length - 1;
  }
}

/** Gấp bìa: lăn khối lập phương theo các ô kề nhau, mỗi ô in vào mặt đang chạm bàn. */
function matDoiDien(mat: readonly (readonly [number, number, string])[], hoi: string): string {
  type K = { duoi: string; tren: string; trai: string; phai: string; truoc: string; sau: string };
  const lan: Record<string, (k: K) => K> = {
    "1,0": (k) => ({ ...k, duoi: k.phai, phai: k.tren, tren: k.trai, trai: k.duoi }),
    "-1,0": (k) => ({ ...k, duoi: k.trai, trai: k.tren, tren: k.phai, phai: k.duoi }),
    "0,1": (k) => ({ ...k, duoi: k.truoc, truoc: k.tren, tren: k.sau, sau: k.duoi }),
    "0,-1": (k) => ({ ...k, duoi: k.sau, sau: k.tren, tren: k.truoc, truoc: k.duoi }),
  };
  const o = new Map(mat.map(([x, y, h]) => [`${x},${y}`, h]));
  const in_ = new Map<string, string>(); // mặt khối → hình
  const tham = new Set<string>();
  const di = (x: number, y: number, k: K) => {
    tham.add(`${x},${y}`);
    in_.set(k.duoi, o.get(`${x},${y}`)!);
    for (const [d, f] of Object.entries(lan)) {
      const [dx, dy] = d.split(",").map(Number) as [number, number];
      const kk = `${x + dx},${y + dy}`;
      if (o.has(kk) && !tham.has(kk)) di(x + dx, y + dy, f(k));
    }
  };
  di(mat[0]![0], mat[0]![1], { duoi: "D", tren: "U", trai: "L", phai: "R", truoc: "F", sau: "B" });
  expect(tham.size, "6 ô liền nhau").toBe(6);
  expect(in_.size, "tấm bìa gấp được thành hộp (không có hai ô đè lên một mặt)").toBe(6);
  const doi: Record<string, string> = { D: "U", U: "D", L: "R", R: "L", F: "B", B: "F" };
  const matHoi = [...in_].find(([, h]) => h === hoi)![0];
  return in_.get(doi[matHoi]!)!;
}

export function giai(du: DuLieu): string {
  switch (du.loai) {
    case "day-so": return String(motNghiem(QUY_TAC.map((q) => q(du.day)).filter((x): x is number => x !== null), "dãy số"));
    case "day-hinh": {
      const a = [...du.day];
      const k = Array.from({ length: a.length }, (_, i) => i + 1).find((p) => a.every((h, i) => h === a[i % p]))!;
      expect(a.length, "phải thấy ít nhất hai chu kỳ").toBeGreaterThanOrEqual(2 * k);
      return a[a.length % k]!;
    }
    case "xep-hang": return motNghiem(hoanVi(du.ban).filter((p) => du.rangBuoc.every((r) => hopLe(p, r))).map((p) => p[du.hoiViTri - 1]!), "xếp hàng");
    case "chia-do": {
      expect(du.nguoi.length).toBe(du.vat.length);
      const ds = hoanVi(du.vat).filter((p) => du.khong.every(([n, v]) => p[du.nguoi.indexOf(n)] !== v));
      expect(ds, "cách chia phải duy nhất").toHaveLength(1);
      return du.nguoi[ds[0]!.indexOf(du.hoiVat)]!;
    }
    case "dem-o-vuong": {
      let n = 0;
      for (let s = 1; s <= Math.min(du.hang, du.cot); s++) for (let y = 0; y + s <= du.hang; y++) for (let x = 0; x + s <= du.cot; x++) n++;
      return String(n);
    }
    case "dem-chu-nhat": {
      let n = 0;
      for (let a = 0; a <= du.o; a++) for (let b = a + 1; b <= du.o; b++) n++;
      return String(n);
    }
    case "dem-tam-giac": {
      let n = 0; // mỗi tam giác = chọn 2 trong (duong + 2) đoạn đi từ đỉnh
      for (let a = 0; a < du.duong + 2; a++) for (let b = a + 1; b < du.duong + 2; b++) n++;
      return String(n);
    }
    case "dem-khoi": return String(du.cao.flat().reduce((a, b) => a + b, 0));
    case "nhin-truoc": return du.cao[0]!.map((_, c) => Math.max(...du.cao.map((h) => h[c]!))).join(", ");
    case "xoay-phai": {
      const g = du.luoi.map((r) => [...r]);
      const n = g.length;
      const ra = Array.from({ length: n }, () => Array<string>(n));
      g.forEach((r, y) => r.forEach((v, x) => (ra[x]![n - 1 - y] = v)));
      return ra.map((r) => r.join("")).join(" / ");
    }
    case "soi-guong": return du.luoi.map((r) => [...r].reverse().join("")).join(" / ");
    case "quay-huong": {
      const H = ["Bắc", "Đông", "Nam", "Tây"] as const;
      const b = du.quay.reduce((h, q) => h + (q === "phải" ? 1 : q === "trái" ? 3 : 2), H.indexOf(du.dau));
      return H[b % 4]!;
    }
    case "gap-hop": return matDoiDien(du.mat, du.hoi);
    case "dau-chan": {
      const ds: string[] = [];
      for (let ga = 0; ga <= du.dau; ga++) if (ga * 2 + (du.dau - ga) * 4 === du.chan) ds.push(`${ga} gà, ${du.dau - ga} thỏ`);
      return motNghiem(ds, "gà thỏ");
    }
    case "tra-tien": {
      const dem = (i: number, con: number): number => (con === 0 ? 1 : i >= du.to.length ? 0 : Array.from({ length: Math.floor(con / du.to[i]!) + 1 }, (_, k) => dem(i + 1, con - k * du.to[i]!)).reduce((a, b) => a + b, 0));
      return String(dem(0, du.tong));
    }
    case "bat-tay": {
      const cap = new Set<string>();
      for (let a = 0; a < du.nguoi; a++) for (let b = 0; b < du.nguoi; b++) if (a !== b) cap.add([a, b].sort().join("-"));
      return String(cap.size);
    }
    case "cua-go": {
      let khuc = 1, lan = 0;
      while (khuc < du.khuc) { khuc++; lan++; }
      return `${lan * du.phutMoiLan} phút`;
    }
    case "can-thang-bang": {
      // gán cân nặng theo đơn vị cần hỏi, lan truyền qua các lần cân
      const nang = new Map<string, number>([[du.hoi[1], 1]]);
      for (let v = 0; v < du.can.length; v++)
        for (const c of du.can) {
          const [a, x] = c.trai, [b, y] = c.phai;
          if (nang.has(y) && !nang.has(x)) nang.set(x, (b * nang.get(y)!) / a);
          if (nang.has(x) && !nang.has(y)) nang.set(y, (a * nang.get(x)!) / b);
        }
      return String(nang.get(du.hoi[0]));
    }
    case "sudoku-4": {
      const o = du.luoi.join("").split("");
      const ds: string[] = [];
      const dien = (i: number) => {
        if (i === 16) { ds.push([0, 1, 2, 3].map((r) => o.slice(r * 4, r * 4 + 4).join("")).join(" / ")); return; }
        const co = o[i]!;
        for (const v of co === "." ? ["1", "2", "3", "4"] : [co]) {
          o[i] = v;
          const [r, c] = [Math.floor(i / 4), i % 4];
          const trung = o.some((w, j) => j < i && w === v && (Math.floor(j / 4) === r || j % 4 === c || (Math.floor(j / 8) === Math.floor(r / 2) && Math.floor((j % 4) / 2) === Math.floor(c / 2))));
          if (!trung) dien(i + 1);
        }
        o[i] = co;
      };
      dien(0);
      return motNghiem(ds, "ô số");
    }
    case "ma-phuong": {
      const trong = du.o.flatMap((v, i) => (v === null ? [i] : []));
      const conLai = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => !du.o.includes(n));
      const duong = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
      const ds = hoanVi(conLai).flatMap((p) => {
        const g = du.o.map((v) => v ?? 0);
        trong.forEach((i, k) => (g[i] = p[k]!));
        return duong.every((d) => d.reduce((s, i) => s + g[i]!, 0) === 15) ? [[0, 3, 6].map((i) => g.slice(i, i + 3).join(" ")).join(" / ")] : [];
      });
      return motNghiem(ds, "ma phương");
    }
    case "duong-ngan": {
      const dem = (x: number, y: number): number => (x === du.ngang && y === du.doc ? 1 : (x < du.ngang ? dem(x + 1, y) : 0) + (y < du.doc ? dem(x, y + 1) : 0));
      return String(dem(0, 0));
    }
    case "tuoi": {
      const ds: string[] = [];
      for (let c = 1; c <= 60; c++) if (c + du.hon === du.gap * c) ds.push(`con ${c}, mẹ ${c + du.hon}`);
      return motNghiem(ds, "tuổi");
    }
    case "thu-trong-tuan": {
      let t = du.homNay;
      for (let i = 0; i < du.sau; i++) t = (t + 1) % 7;
      return TEN_THU[t]!;
    }
    case "robot": {
      const b = docBanDo(du.ban);
      let tt = trangThaiDau(b);
      for (const l of traiPhang(du.ct)) {
        const r = buoc(b, tt, l.lenh);
        expect(r.ket).toBe("di");
        tt = r.tt;
      }
      // chương trình đề bài không đi qua ô trạm (ô T chỉ để bản đồ hợp lệ với engine)
      expect(chayChuongTrinh({ so: 1, ten: "", goiY: "", ban: du.ban, gioiHan: 99, choLap: true, mau: [] }, du.ct).lyDo).toBe("CHUA_TOI_TRAM");
      return `cột ${tt.x + 1}, hàng ${tt.y + 1}`;
    }
    case "doi-cau": return String(2 ** du.lanGap);
  }
}

describe("[GGD-TT-01] cấu trúc bộ 30", () => {
  it("đúng 30 câu, ba nhóm tuổi mỗi nhóm 10, mỗi nhóm đủ ba mức khó theo thứ tự không giảm", () => {
    expect(THU_THACH).toHaveLength(30);
    expect(new Set(THU_THACH.map((c) => c.id)).size).toBe(30);
    for (const n of ["6-7", "8-9", "10-12"] as const) {
      const ds = THU_THACH.filter((c) => c.nhom === n);
      expect(ds, n).toHaveLength(10);
      expect([...new Set(ds.map((c) => c.doKho))]).toEqual([1, 2, 3]);
      expect(ds.map((c) => c.doKho)).toEqual(ds.map((c) => c.doKho).sort());
    }
  });
  it("đa dạng: ≥ 18 kiểu câu; đề không trùng nhau; tên không trùng", () => {
    expect(new Set(THU_THACH.map((c) => c.du.loai)).size).toBeGreaterThanOrEqual(18);
    expect(new Set(THU_THACH.map((c) => deBai(c.du) + JSON.stringify(c.du))).size).toBe(30);
    expect(new Set(THU_THACH.map((c) => c.ten)).size).toBe(30);
    for (const c of THU_THACH) expect(c.giai.length, c.id).toBeGreaterThan(25);
  });
});

describe("[GGD-TT-02] MỌI đáp án được máy giải lại", () => {
  it.each(THU_THACH.map((c) => [c.id, c] as const))("%s", (_id, c) => {
    expect(giai(c.du)).toBe(c.dapAn);
  });
});

describe("[GGD-TT-03] đối chứng âm của bộ giải", () => {
  it("đề thiếu ràng buộc ⇒ bộ giải từ chối vì không duy nhất", () => {
    expect(() => giai({ loai: "xep-hang", ban: ["Na", "Bi", "Tôm"], rangBuoc: [["dau", "Bi"]], hoiViTri: 2 })).toThrow(/nghiệm/);
    expect(() => giai({ loai: "sudoku-4", luoi: ["....", "....", "....", "...."] })).toThrow(/nghiệm/);
    expect(() => giai({ loai: "day-so", day: [1, 2, 4, 8, 15] })).toThrow(/nghiệm/);
  });
});
