/**
 * [PP-W6-D] ĐỐI CHIẾU TOÀN ỐNG có / không năm sinh (QA độc lập W6, sau tích hợp đợt 1 — W2 `luaTuLop` + `CanCuLua`).
 * 13 lớp × 2 học kỳ: với cùng câu trả lời, chạy `chamCongKhai` (a) có năm sinh CHUẨN của lớp, (b) KHÔNG năm sinh (luồng mới).
 * So BỘ ĐỀ, ĐIỂM, CHỮ (toàn bộ đối tượng kết quả). Khác biệt phải ĐÚNG BẰNG danh sách đã khai — mọi khác biệt khác ⇒ đỏ.
 * Kèm: sửa đổi vendored `dien-giai.ts` (trường `lua` tuỳ chọn) KHÔNG đổi hành vi khi không truyền.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { engineThat } from "@/lib/disc/engine-that";
import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import { BAC_HOC, bacHocTuNamSinh, namHienTaiVN, type BacHoc } from "@/lib/disc/ho-so";
import { layDienGiaiDay, luaTuoiTu } from "@/lib/disc/engine-goc/modules/report/dien-giai";
import { xepHangTruc } from "@/lib/disc/engine-goc/modules/report/cham";
import type { MaBoDe } from "@/lib/disc/engine-goc/modules/core/bo-de/kieu";
import { traLoi, mucCua, DANG_QUET } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";

const MOC = [
  { ten: "HK1 12/2026", now: new Date("2026-12-01T05:00:00Z") },
  { ten: "HK2 01/2027", now: new Date("2027-01-15T05:00:00Z") },
] as const;

function namSinhChuan(b: BacHoc, now: Date): number {
  const namNay = namHienTaiVN(now);
  if (b === "MN") return namNay - 4;
  return Array.from({ length: 25 }, (_, i) => namNay - i).find((ns) => bacHocTuNamSinh(ns, now) === b)!;
}

/** Danh sách khác biệt ĐÃ KHAI (W2 + Coordinator 00:00). Khoá: `${moc}|${lop}|${loaiKhacBiet}`. */
const DA_KHAI = new Set<string>([
  // Lớp 6 đầu năm học: tuổi 11 ⇒ lứa TH khi có năm sinh; theo lớp ⇒ THCS.
  "HK1 12/2026|6|CHU",
]);

describe("[PP-W6-D] toàn ống có / không năm sinh", () => {
  it("[D1] dien-giai.ts: không truyền `lua` ⇒ y hệt truyền đúng `luaTuoiTu(maBoDe, tuoi)` (mọi bộ × tuổi × dạng điểm)", () => {
    const diemMau = [
      { D: 100, I: 0, S: 0, C: 0 },
      { D: 75, I: 50, S: 25, C: 0 },
      { D: 80, I: 80, S: 20, C: 10 },
      { D: 60, I: 60, S: 60, C: 60 },
      { D: 30, I: 20, S: 10, C: 0 },
    ];
    let soCa = 0;
    for (const ma of ["MN", "TH", "THCS", "PH", "QS"] as MaBoDe[]) {
      for (const tuoi of [undefined, 3, 7, 8, 11, 12, 15, 40]) {
        for (const diem of diemMau) {
          const xepHang = xepHangTruc(diem);
          const khong = layDienGiaiDay({ diem, xepHang, maBoDe: ma, ...(tuoi === undefined ? {} : { tuoi }) });
          const co = layDienGiaiDay({ diem, xepHang, maBoDe: ma, ...(tuoi === undefined ? {} : { tuoi }), lua: luaTuoiTu(ma, tuoi) });
          expect(khong).toEqual(co);
          soCa++;
        }
      }
    }
    expect(soCa).toBe(5 * 8 * 5);
  });

  it("[D2] 13 lớp × 2 học kỳ × (13 dạng + toàn mức) — chỉ khác đúng chỗ đã khai", () => {
    const bang: Record<string, unknown>[] = [];
    const khacChuaKhai: string[] = [];
    const daGap = new Set<string>();
    for (const m of MOC) {
      const namNay = namHienTaiVN(m.now);
      const boPH = engineThat.chonBoDe({ vai: "PH", namNay })!;
      const phTL = traLoi(boPH.ma, mucCua("don-S"));
      for (const lop of BAC_HOC) {
        const ns = namSinhChuan(lop, m.now);
        const boCo = engineThat.chonBoDe({ vai: "HS", bacHoc: lop, namSinh: ns, namNay })!;
        const boKhong = engineThat.chonBoDe({ vai: "HS", bacHoc: lop, namNay })!;
        const dong: Record<string, unknown> = { moc: m.ten, lop, namSinhChuan: ns, tuoi: namNay - ns, boDeCo: boCo.ma, boDeKhong: boKhong.ma };
        if (boCo.ma !== boKhong.ma) {
          const k = `${m.ten}|${lop}|BO_DE`;
          daGap.add(k);
          if (!DA_KHAI.has(k)) khacChuaKhai.push(k);
          bang.push(dong);
          continue;
        }
        let khacDiem = 0;
        let khacChu = 0;
        let soCa = 0;
        const dangs = [...DANG_QUET, "chua-du"];
        for (const dang of dangs) {
          const tl = traLoi(boCo.ma, mucCua(dang));
          const bai = { phuHuynh: { maBoDe: boPH.ma, traLoi: phTL }, hocSinh: { maBoDe: boCo.ma, traLoi: tl } };
          const a = chamCongKhai({ con: { namSinh: ns, bacHoc: lop }, bai }, engineThat, namNay);
          const b = chamCongKhai({ con: { bacHoc: lop }, bai }, engineThat, namNay);
          expect(a.ok).toBe(true);
          expect(b.ok).toBe(true);
          if (!a.ok || !b.ok) continue;
          soCa++;
          const hsA = a.ketQua.hocSinh;
          const hsB = b.ketQua.hocSinh;
          if (JSON.stringify(hsA.ok ? hsA.diem : hsA) !== JSON.stringify(hsB.ok ? hsB.diem : hsB)) khacDiem++;
          if (JSON.stringify(a.ketQua) !== JSON.stringify(b.ketQua)) khacChu++;
          // Phần ba/mẹ không bao giờ phụ thuộc năm sinh con.
          expect(b.ketQua.phuHuynh).toEqual(a.ketQua.phuHuynh);
        }
        Object.assign(dong, { soCa, khacDiem, khacChu });
        if (khacDiem) {
          const k = `${m.ten}|${lop}|DIEM`;
          daGap.add(k);
          if (!DA_KHAI.has(k)) khacChuaKhai.push(k);
        }
        if (khacChu) {
          const k = `${m.ten}|${lop}|CHU`;
          daGap.add(k);
          if (!DA_KHAI.has(k)) khacChuaKhai.push(k);
        }
        bang.push(dong);
      }
    }
    const dir = process.env.PP_BAO_CAO_DIR;
    if (dir) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "doi-chieu-toan-ong.json"), JSON.stringify({ bang, khacChuaKhai, daKhaiMaKhongGap: [...DA_KHAI].filter((k) => !daGap.has(k)) }, null, 2));
    }
    expect(khacChuaKhai).toEqual([]);
    // Đã khai mà không gặp ⇒ danh sách khai sai (đối chứng).
    expect([...DA_KHAI].filter((k) => !daGap.has(k))).toEqual([]);
  });
});
