/**
 * [PP-W2] BẢNG LỚP → BỘ ĐỀ khi KHÔNG có năm sinh (luồng DISC «chỉ chọn lớp», Owner 01/12/2026).
 *
 * `chonBoDe` không còn bắt buộc `namSinh`. Thiếu năm sinh ⇒ định tuyến THUẦN theo lớp (`boDeChoThanhVien("con", lop)`); có năm sinh thật
 * ⇒ GIỮ chốt tuổi ADR-002 (dưới 8 tuổi ⇒ bộ quan sát) như trước. Điều kiện chặn: MỌI lớp có tuổi chuẩn dưới 8 phải rơi vào bộ quan sát (MN),
 * vì bỏ năm sinh là bỏ luôn cái chốt tuổi. Tuổi chuẩn vào lớp n = n + 5 (lớp 1 = 6 tuổi); mầm non 3–5 tuổi.
 *
 * Bảng in ra ở phần `describe` cuối (đây là bằng chứng đưa vào báo cáo).
 */
import { describe, expect, it } from "vitest";
import { BAC_HOC } from "@/lib/disc/ho-so";
import { TUOI_TU_DANH_GIA_TOI_THIEU } from "@/lib/disc/engine-goc/modules/test/dinh-tuyen";
import { engineThat } from "./engine-that";

const NAM_NAY = 2026;
/** Tuổi chuẩn lớn nhất của bậc: MN ≤ 5 tuổi; lớp n ⇒ n + 5 (đầu năm học) — dùng cận DƯỚI của lớp để kiểm «có tuổi chuẩn dưới 8». */
const tuoiChuan = (bac: string) => (bac === "MN" ? 5 : Number(bac) + 5);

describe("[PP-W2] chonBoDe không có năm sinh — bảng lớp → bộ đề", () => {
  const bang = BAC_HOC.map((bac) => {
    const bo = engineThat.chonBoDe({ vai: "HS", bacHoc: bac, namNay: NAM_NAY });
    return { bac, tuoiChuan: tuoiChuan(bac), ma: bo?.ma ?? null, nguoiLonTraLoiHo: bo?.nguoiLonTraLoiHo ?? null };
  });

  it("mọi bậc học có bộ đề (không bậc nào rơi null)", () => {
    for (const r of bang) expect(r.ma, `bậc ${r.bac}`).not.toBeNull();
  });

  it("MỌI lớp có tuổi chuẩn dưới 8 ⇒ bộ quan sát (người lớn trả lời hộ), KHÔNG bộ tự làm", () => {
    const duoi8 = bang.filter((r) => r.tuoiChuan < TUOI_TU_DANH_GIA_TOI_THIEU);
    expect(duoi8.map((r) => r.bac)).toEqual(["MN", "1", "2"]);
    for (const r of duoi8) {
      expect(r.ma, `bậc ${r.bac}`).toBe("MN");
      expect(r.nguoiLonTraLoiHo, `bậc ${r.bac}`).toBe(true);
    }
  });

  it("lớp từ tuổi chuẩn ≥ 8 trở lên tự làm: 3–5 ⇒ TH · 6–9 ⇒ THCS · 10–12 ⇒ PH (bản tự đánh giá người lớn)", () => {
    const mong: Record<string, string> = { "3": "TH", "4": "TH", "5": "TH", "6": "THCS", "7": "THCS", "8": "THCS", "9": "THCS", "10": "PH", "11": "PH", "12": "PH" };
    for (const [bac, ma] of Object.entries(mong)) {
      const r = bang.find((x) => x.bac === bac)!;
      expect(r.ma, `lớp ${bac}`).toBe(ma);
      expect(r.nguoiLonTraLoiHo, `lớp ${bac}`).toBe(false);
    }
  });

  it("CÓ năm sinh thật ⇒ GIỮ chốt tuổi như trước: lớp 4 nhưng 7 tuổi ⇒ MN; lớp 4 tuổi 9 ⇒ TH", () => {
    expect(engineThat.chonBoDe({ vai: "HS", bacHoc: "4", namSinh: NAM_NAY - 7, namNay: NAM_NAY })?.ma).toBe("MN");
    expect(engineThat.chonBoDe({ vai: "HS", bacHoc: "4", namSinh: NAM_NAY - 9, namNay: NAM_NAY })?.ma).toBe("TH");
  });

  it("thiếu năm sinh KHÔNG đổi kết quả của đường có năm sinh hợp lệ cùng lớp (chốt tuổi chỉ làm bộ nhỏ đi, không lớn lên)", () => {
    for (const r of bang) {
      const co = engineThat.chonBoDe({ vai: "HS", bacHoc: r.bac, namSinh: NAM_NAY - Math.max(r.tuoiChuan, 8), namNay: NAM_NAY })?.ma;
      expect(co, `bậc ${r.bac} tuổi chuẩn`).toBe(r.ma);
    }
  });

  it("bộ của ba/mẹ không cần năm sinh; bậc học thiếu/lạ ⇒ null (không đoán); năm sinh sai kiểu vẫn bị từ chối", () => {
    expect(engineThat.chonBoDe({ vai: "PH", namNay: NAM_NAY })?.ma).toBe("PH");
    expect(engineThat.chonBoDe({ vai: "HS", namNay: NAM_NAY })).toBeNull();
    expect(engineThat.chonBoDe({ vai: "HS", bacHoc: "13", namNay: NAM_NAY })).toBeNull();
    expect(engineThat.chonBoDe({ vai: "HS", bacHoc: "4", namSinh: 2016.5, namNay: NAM_NAY })).toBeNull();
    expect(engineThat.chonBoDe({ vai: "HS", bacHoc: "4", namSinh: NAM_NAY + 1, namNay: NAM_NAY })).toBeNull();
  });

  it("IN BẢNG lớp → bộ đề (bằng chứng cho báo cáo)", () => {
    const dong = bang.map((r) => `${r.bac.padEnd(3)} | tuổi chuẩn ${String(r.tuoiChuan).padStart(2)} | ${String(r.ma).padEnd(4)} | ${r.nguoiLonTraLoiHo ? "người lớn trả lời hộ" : "tự làm"}`);
    console.info(["BẢNG LỚP → BỘ ĐỀ (chonBoDe, KHÔNG năm sinh)", ...dong].join("\n"));
    expect(dong).toHaveLength(13);
  });
});
