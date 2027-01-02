/**
 * [PP-PL-*] Phân loại báo cáo (tầng) — một hàm thuần; CANH khớp engine (`xepKieu`, `NGUONG_PHA`) và lớp trình bày (`docTheoDiem`) trên cả lưới điểm.
 * Test được phép import engine-goc (lưới [ENG-P09] bỏ qua `*.test.ts`); tệp sản phẩm thì không.
 */
import { describe, expect, it } from "vitest";
import { NGUONG_PHA } from "@/lib/disc/engine-goc/config/disc-nguong";
import { xepHangTruc, xepKieu } from "@/lib/disc/engine-goc/modules/report/cham";
import { docTheoDiem } from "./chu-theo-diem";
import { dienGiaiMotNguoi, ketQuaGioiHanCongKhai, nhomHienThi } from "./ket-qua-cong-khai/cham";
import type { MaNhom } from "./ket-qua-cong-khai/kieu";
import { ID_GOI_Y_CHUNG, phanLoaiBaoCaoSchema, TANG_BAO_CAO } from "./tien-trinh/hop-dong";
import { NGUONG_PHA_BAN_CHEP, goiYChoTang, phanLoaiGioiHan, phanLoaiTuDiem, tangTuDiem } from "./phan-loai-bao-cao";

const NHOM: MaNhom[] = ["D", "I", "S", "C"];
const GIA_TRI = [0, 10, 16.7, 33.3, 45, 49.9, 50, 58, 70, 83.3, 100];
function* luoi() {
  for (const D of GIA_TRI) for (const I of GIA_TRI) for (const S of GIA_TRI) for (const C of GIA_TRI) yield { D, I, S, C };
}

describe("[PP-PL-01] khớp engine", () => {
  it("hằng số chép bằng NGUONG_PHA của engine", () => {
    expect(NGUONG_PHA_BAN_CHEP).toBe(NGUONG_PHA);
  });
  it("trên cả lưới điểm 11⁴ = 14.641 ca: tầng khớp kiểu của engine (đều/pha/đơn) và «dưới giữa thang» thắng", () => {
    let dem = 0;
    const gap: Record<string, number> = {};
    for (const diem of luoi()) {
      const kieu = xepKieu(diem, xepHangTruc(diem));
      const dinh = Math.max(diem.D, diem.I, diem.S, diem.C);
      const mong = dinh < 50 ? "DIEM_THAP" : kieu.loai === "deu" ? "CAN_BANG" : kieu.loai === "pha" ? "KET_HOP" : "NOI_BAT";
      const co = tangTuDiem(diem);
      if (co !== mong) throw new Error(`lệch ở ${JSON.stringify(diem)}: engine ${kieu.loai}/đỉnh ${dinh} ⇒ ${mong}, có ${co}`);
      gap[co] = (gap[co] ?? 0) + 1;
      dem++;
    }
    expect(dem).toBe(14641);
    for (const t of ["NOI_BAT", "KET_HOP", "CAN_BANG", "DIEM_THAP"]) expect(gap[t], t).toBeGreaterThan(0); // lưới đủ mọi tầng có điểm
  });
});

describe("[PP-PL-02] khớp lớp trình bày docTheoDiem (duoiGiua, loai) trên lưới con", () => {
  it("mọi ca: tầng ⇔ (duoiGiua, loai) của docTheoDiem", () => {
    const nhom = NHOM.map(nhomHienThi);
    const ra = new Set<string>();
    let dem = 0;
    for (const diem of luoi()) {
      if ((diem.D * 7 + diem.I * 3 + diem.S + diem.C * 5) % 3 > 0.5 && dem > 4000) continue; // thưa bớt: vẫn > 4.000 ca
      const xepHang = xepHangTruc(diem);
      const kq = dienGiaiMotNguoi("HS", { diem, maBoDe: "THCS", phienBanBoDe: "v", xepHang }, "QS", { lua: "THCS" });
      if (!kq.ok) throw new Error("phải chấm được");
      const cach = docTheoDiem(kq, nhom);
      const tang = tangTuDiem(diem);
      const mong = cach.duoiGiua ? "DIEM_THAP" : kq.loai === "deu" ? "CAN_BANG" : kq.loai === "pha" ? "KET_HOP" : "NOI_BAT";
      if (tang !== mong) throw new Error(`lệch docTheoDiem ở ${JSON.stringify(diem)}: ${tang} ≠ ${mong}`);
      expect(kq.phanLoai).toEqual(phanLoaiTuDiem(diem)); // kết quả công khai mang ĐÚNG phân loại này
      ra.add(tang);
      dem++;
    }
    expect(dem).toBeGreaterThan(4000);
    expect([...ra].sort()).toEqual(["CAN_BANG", "DIEM_THAP", "KET_HOP", "NOI_BAT"]);
  });
});

describe("[PP-PL-03] ca then chốt + gợi ý + giới hạn", () => {
  it("16,7×4 là «đều» của engine nhưng là DIEM_THAP; 50×4 là CAN_BANG; 80/80/80/20 là KET_HOP; 90/10/10/10 là NOI_BAT", () => {
    expect(xepKieu({ D: 16.7, I: 16.7, S: 16.7, C: 16.7 }, ["D", "I", "S", "C"]).loai).toBe("deu");
    expect(tangTuDiem({ D: 16.7, I: 16.7, S: 16.7, C: 16.7 })).toBe("DIEM_THAP");
    expect(tangTuDiem({ D: 50, I: 50, S: 50, C: 50 })).toBe("CAN_BANG");
    expect(tangTuDiem({ D: 80, I: 80, S: 80, C: 20 })).toBe("KET_HOP");
    expect(tangTuDiem({ D: 90, I: 10, S: 10, C: 10 })).toBe("NOI_BAT");
    expect(tangTuDiem({ D: 49.9, I: 0, S: 0, C: 0 })).toBe("DIEM_THAP");
  });
  it("gợi ý chung: chỉ DIEM_THAP và PHAN_HOA_THAP mang ba câu; hợp lệ với lược đồ hợp đồng", () => {
    for (const t of TANG_BAO_CAO) expect(goiYChoTang(t).length).toBe(t === "DIEM_THAP" || t === "PHAN_HOA_THAP" ? 3 : 0);
    expect(goiYChoTang("DIEM_THAP")).toEqual([...ID_GOI_Y_CHUNG]);
    for (const p of [phanLoaiGioiHan(), phanLoaiTuDiem({ D: 10, I: 10, S: 10, C: 10 }), phanLoaiTuDiem({ D: 90, I: 10, S: 10, C: 10 })]) expect(phanLoaiBaoCaoSchema.safeParse(p).success).toBe(true);
  });
  it("báo cáo GIỚI HẠN công khai: không điểm/Robot, không «Làm lại», đủ lý do + ba câu hỏi chung theo đại từ đúng bộ đề", () => {
    for (const [vai, bo, dt] of [["HS", "MN", "bé"], ["HS", "QS", "con"], ["PH", "PH", "bạn"]] as const) {
      const r = ketQuaGioiHanCongKhai(vai, bo);
      expect(r.ok).toBe(false);
      if (r.ok) continue;
      expect(r.phanLoai).toEqual(phanLoaiGioiHan());
      expect(JSON.stringify(r)).not.toMatch(/Làm lại|"diem"|nhanVat|Robot đại diện|undefined|\{chuThe\}|\{ChuThe\}/);
      expect(r.gioiHan.goiY).toHaveLength(3);
      expect(r.gioiHan.luuY).toContain(dt);
      expect(r.gioiHan.lyDo).toMatch(/chưa nghiêng rõ về nhóm nào/);
      expect(r.thongBao).toContain(r.gioiHan.lyDo);
    }
  });
});
