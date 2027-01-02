import { describe, expect, it } from "vitest";

import { cauRutGon, engineThat } from "@/lib/disc/engine-that";
import { deGoc, laDeGoc, nopBaiChoThanhVien, phatDeChoThanhVien } from "@/lib/disc/so-gia-dinh/bai-lam";

import { bocDe, kiemKhung } from "./boc-de";
import { docVe } from "./de-ky";
import { timCauNganHang } from "./nap";

const KHOA = "k".repeat(40);
const GIO = new Date("2026-12-30T03:00:00Z");
const BO = ["MN", "TH", "THCS", "PH", "QS"] as const;

describe("[NH-16] khung 16 câu của ngân hàng", () => {
  it("[NH-16-01] đề bốc 16 câu đúng ô, đúng trục, đúng chiều của bộ 16 câu gốc", () => {
    for (const boDe of BO) {
      const de = bocDe({ boDe, daThay: [], hat: "a", rutGon: true });
      expect(de.maCau, boDe).toHaveLength(16);
      expect(kiemKhung(de)).toEqual([]);
      expect(de.maCau.map((m) => timCauNganHang(m)!.oKhung)).toEqual(deGoc(boDe, true).maCau);
      expect(new Set(deGoc(boDe, true).maCau)).toEqual(cauRutGon(boDe));
    }
  });
  it("[NH-16-02] cả nhà mở bài: bố khác mẹ, hai bé cùng lớp khác nhau; làm lại không gặp câu cũ (6 lần liền)", () => {
    for (const boDe of ["TH", "PH"] as const) {
      const a = bocDe({ boDe, daThay: [], hat: "a", rutGon: true }).maCau;
      const b = bocDe({ boDe, daThay: [], nguoiNhaDaThay: a, hat: "b", rutGon: true }).maCau;
      expect(a.filter((m) => b.includes(m))).toEqual([]);
      const daThay: string[] = [];
      for (let i = 0; i < 6; i++) {
        const de = bocDe({ boDe, daThay, nguoiNhaDaThay: b, hat: `l${i}`, rutGon: true }).maCau;
        expect(de.filter((m) => daThay.includes(m) || b.includes(m))).toEqual([]);
        daThay.push(...de);
      }
    }
  });
  it("[NH-16-03] chấm nhất quán: cùng mức ở cùng ô thì đề bốc và đề gốc 16 câu ra cùng điểm; phiên bản tách riêng", () => {
    for (const boDe of ["MN", "TH", "THCS", "PH"] as const) {
      const goc = deGoc(boDe, true).maCau;
      const muc = goc.map((_, i) => 1 + (i % (boDe === "TH" ? 3 : 5)));
      const nop = (dungNganHang: boolean) => {
        const de = phatDeChoThanhVien({ boDe, thanhVienId: "t", daThay: [], hat: "x", khoa: KHOA, bayGio: GIO, dungNganHang, rutGon: true });
        expect(JSON.stringify(de.cau)).not.toMatch(/truc|dao|MN-|TH-|PH-/);
        return nopBaiChoThanhVien({ ve: de.ve, theoViTri: Object.fromEntries(muc.map((v, i) => [String(i), v])), thanhVienId: "t", boDeMongDoi: boDe, khoa: KHOA, bayGio: GIO });
      };
      const [g, n] = [nop(false), nop(true)];
      if (!g.ok || !n.ok) throw new Error("không chấm được");
      expect(n.ketQua.diem).toEqual(g.ketQua.diem);
      expect([g.phienBanBoDe, n.phienBanBoDe]).toEqual(["1.1-r16", "nh:nh1-r16"]);
      const cu = engineThat.cham(boDe, Object.fromEntries(goc.map((m, i) => [m, muc[i]!])));
      expect(cu.ok && cu.ketQua.diem).toEqual(g.ketQua.diem);
    }
  });
  it("[NH-16-04] vé cũ của bộ đầy đủ vẫn nộp được (bài đang dở không mất); vé khung lạ bị từ chối", () => {
    const cu = phatDeChoThanhVien({ boDe: "PH", thanhVienId: "t", daThay: [], hat: "x", khoa: KHOA, bayGio: GIO, dungNganHang: true });
    expect(cu.cau).toHaveLength(24);
    expect(docVe(cu.ve, KHOA, "t", GIO).ok).toBe(true);
    expect(kiemKhung({ boDe: "PH", phienBanKhung: "nh0", maCau: [] })).toEqual([{ ma: "KHUNG_CU", co: "nh0" }]);
    expect(laDeGoc("PH", deGoc("PH", true).maCau) && laDeGoc("PH", deGoc("PH").maCau)).toBe(true);
  });
});
