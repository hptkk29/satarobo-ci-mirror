/** [GGD-KM-*] Mọi bài «không cần máy tính» được máy GIẢI LẠI từ đúng dữ liệu dựng đề, không so chữ với chữ. */
import { describe, expect, it } from "vitest";
import { buoc, chayChuongTrinh, docBanDo, traiPhang, trangThaiDau, type ChuongTrinh, type Lenh, type ManChoi } from "../tro-choi/engine";
import { timLoiGiaiNganNhat } from "../tro-choi/giai";
import { BAI_KHONG_MAY, type BaiKhongMay } from "./tu-sach-khong-may";

const man = (ban: readonly string[], choLap = false): ManChoi => ({ so: 1, ten: "", goiY: "", ban, gioiHan: 99, choLap, mau: [] });
const lay = <K extends BaiKhongMay["kieu"]>(k: K) => BAI_KHONG_MAY.filter((b): b is Extract<BaiKhongMay, { kieu: K }> => b.kieu === k);

function hoanVi<T>(a: readonly T[]): T[][] {
  return a.length <= 1 ? [[...a]] : a.flatMap((x, i) => hoanVi([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r]));
}
/** Đường đi (không dừng ở trạm sớm) để đọc ô cuối của bài đoán đích. */
function dichCuoi(ban: readonly string[], ct: ChuongTrinh): [number, number] {
  const b = docBanDo(ban);
  let tt = trangThaiDau(b);
  const ds = traiPhang(ct);
  ds.forEach((l, i) => {
    const r = buoc(b, tt, l.lenh);
    expect(r.ket === "di" || (r.ket === "thang" && i === ds.length - 1), `lệnh ${i + 1}`).toBe(true);
    tt = r.tt;
  });
  return [tt.x + 1, tt.y + 1];
}
const vet = (ban: readonly string[], ct: ChuongTrinh) => chayChuongTrinh(man(ban, true), ct).buoc.map((s) => `${s.lenh}:${s.tt.x},${s.tt.y},${s.tt.huong}`);

describe("[GGD-KM-01] danh sách", () => {
  it("id duy nhất, đủ tám kiểu bài", () => {
    expect(new Set(BAI_KHONG_MAY.map((b) => b.id)).size).toBe(BAI_KHONG_MAY.length);
    expect(new Set(BAI_KHONG_MAY.map((b) => b.kieu)).size).toBe(8);
    for (const b of BAI_KHONG_MAY) expect(b.giaiThich.length, b.id).toBeGreaterThan(30);
  });
});

describe("[GGD-KM-02] bài lưới giải bằng engine", () => {
  it.each(lay("tim-duong"))("$id: lời giải mẫu thắng và BFS giải được", (b) => {
    expect(chayChuongTrinh(man(b.ban), b.mau).thang).toBe(true);
    expect(timLoiGiaiNganNhat(man(b.ban), { toiDa: 20 })).not.toBeNull();
  });
  it.each(lay("doan-dich"))("$id: ô dừng tính bằng engine", (b) => {
    expect(dichCuoi(b.ban, b.ct)).toEqual(b.dapAn);
    expect(b.giaiThich).toContain(`cột ${b.dapAn[0]}`);
    expect(b.giaiThich).toContain(`hàng ${b.dapAn[1]}`);
  });
  it.each(lay("go-loi"))("$id: bản sai THUA; trong mọi cách sửa MỘT lệnh chỉ đúng MỘT cách thắng", (b) => {
    expect(chayChuongTrinh(man(b.ban), b.saiCt).thang).toBe(false);
    const thang: [number, Lenh][] = [];
    b.saiCt.forEach((cu, i) => {
      for (const l of ["tien", "trai", "phai"] as const) {
        if (l === cu) continue;
        if (chayChuongTrinh(man(b.ban), b.saiCt.map((x, j) => (j === i ? l : x))).thang) thang.push([i + 1, l]);
      }
    });
    expect(thang).toEqual([[b.viTriSai, b.sua]]);
  });
  it.each(lay("rut-gon"))("$id: bản gọn đi y hệt bản dài và tới trạm", (b) => {
    expect(chayChuongTrinh(man(b.ban), b.dai).thang).toBe(true);
    expect(vet(b.ban, b.gon)).toEqual(vet(b.ban, b.dai));
    expect(b.gon).toHaveLength(1);
  });
});

describe("[GGD-KM-03] bài còn lại vét cạn / tính lại", () => {
  it.each(lay("sap-xep"))("$id: ràng buộc cho ra DUY NHẤT một thứ tự", (b) => {
    const hopLe = hoanVi(b.buoc.map((s) => s.ma)).filter((p) => b.truocSau.every(([a, c]) => p.indexOf(a) < p.indexOf(c)));
    expect(hopLe.map((p) => p.join(" "))).toEqual([b.dapAn]);
  });
  it.each(lay("may-phan-loai"))("$id: chạy lại luật máy", (b) => {
    const ra: Record<"A" | "B" | "C", number[]> = { A: [], B: [], C: [] };
    for (const n of b.so) ra[n > 10 ? "A" : n % 2 === 0 ? "B" : "C"].push(n);
    expect(ra).toEqual(b.dapAn);
  });
  it.each(lay("doi-cho"))("$id: BFS trên các phép đổi hai thẻ kề nhau", (b) => {
    const dich = [...b.day].sort((x, y) => x - y).join();
    let lop = [b.day.slice()];
    const tham = new Set([b.day.join()]);
    let luot = 0;
    while (!lop.some((a) => a.join() === dich)) {
      luot++;
      lop = lop.flatMap((a) =>
        a.slice(1).map((_, i) => {
          const c = a.slice();
          [c[i], c[i + 1]] = [c[i + 1]!, c[i]!];
          return c;
        }),
      ).filter((c) => !tham.has(c.join()) && tham.add(c.join()));
    }
    expect(luot).toBe(b.dapAn);
  });
  it.each(lay("doan-so"))("$id: số lượt tối đa của chiến lược tốt nhất", (b) => {
    const toiUu = (n: number): number => (n === 0 ? 0 : 1 + Math.min(...Array.from({ length: n }, (_, i) => Math.max(toiUu(i), toiUu(n - 1 - i)))));
    expect(toiUu(b.den - b.tu + 1)).toBe(b.dapAn);
  });
});
