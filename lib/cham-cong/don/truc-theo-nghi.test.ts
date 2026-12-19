// Luật «đơn nghỉ đã duyệt ⇒ huỷ ca trực trùng giờ nghỉ» — phần THUẦN. Dữ liệu là HÌNH DẠNG THẬT đo trên prod 18/12/2026:
// khung ca SR.QD.238 = S 07:45–11:30 · C 13:45–17:30 · T 17:15–21:00 (chú ý T bắt đầu 17:15, gối 15' với C).
import { describe, expect, it } from "vitest";
import { nhanCaTruc, phanLoaiTruc, TY_LE_PHU_TOI_THIEU, type CaChinhSach, type KhungNghi } from "./truc-theo-nghi";

const CA: CaChinhSach[] = [
  { ma: "S", tu: "07:45", den: "11:30" },
  { ma: "C", tu: "13:45", den: "17:30" },
  { ma: "T", tu: "17:15", den: "21:00" },
];
const phut = (h: number, m = 0) => h * 60 + m;
const khung = (a: [number, number], b: [number, number]): KhungNghi => [{ start: phut(...a), end: phut(...b) }];
const loai = (khungNghi: KhungNghi, caTruc: string) => phanLoaiTruc({ khungNghi, caTruc, caChinhSach: CA }).loai;

describe("[TTN] huỷ ca trực theo đơn nghỉ — luật thuần", () => {
  it("[TTN-01] ca đã gây ra việc này: nghỉ theo giờ 17:30–21:00, ca T bắt đầu 17:15 ⇒ HUỶ (93%) — luật «nằm gọn» sẽ bỏ sót", () => {
    const r = phanLoaiTruc({ khungNghi: khung([17, 30], [21, 0]), caTruc: "T", caChinhSach: CA });
    expect(r).toEqual({ loai: "HUY", phutTrung: 210, phutCa: 225 });
    // đối chứng: ca C kết thúc đúng 17:30 ⇒ không có phút nào chung
    expect(loai(khung([17, 30], [21, 0]), "C")).toBe("KHONG_TRUNG");
    expect(loai(khung([17, 30], [21, 0]), "S")).toBe("KHONG_TRUNG");
  });

  it("[TTN-02] nghỉ cả ngày ⇒ mọi ca trực trong ngày bị huỷ (S, C, T)", () => {
    for (const ca of ["S", "C", "T"]) expect(loai("CA_NGAY", ca), ca).toBe("HUY");
  });

  it("[TTN-03] nửa buổi CHIỀU của ô SC (cụm 13:45–17:30): huỷ ca C, giữ nguyên ca S — đúng 5 ca tháng 11 trên prod", () => {
    const chieu = khung([13, 45], [17, 30]);
    expect(loai(chieu, "C")).toBe("HUY"); // Lê Khôi 15/11 · Hoàng Trà My 29/11
    expect(loai(chieu, "S")).toBe("KHONG_TRUNG"); // dòng S cùng ngày KHÔNG được động tới
  });

  it("[TTN-04] nửa buổi SÁNG (07:45–11:30) mà ca trực là C ⇒ không trùng (Lê Nhật Thuận 29/11)", () => {
    expect(loai(khung([7, 45], [11, 30]), "C")).toBe("KHONG_TRUNG");
    expect(loai(khung([7, 45], [11, 30]), "S")).toBe("HUY");
  });

  it("[TTN-05] chỉ chạm một góc ca (nghỉ 11:00–12:00 vs S 07:45–11:30 = 30', 13%) ⇒ GIỮ, kèm số phút để câu duyệt nói rõ", () => {
    expect(phanLoaiTruc({ khungNghi: khung([11, 0], [12, 0]), caTruc: "S", caChinhSach: CA })).toEqual({ loai: "GIU_CHI_CHAM", phutTrung: 30, phutCa: 225 });
  });

  it("[TTN-06] hai cửa sổ liền nhau gối 15': nghỉ 17:00–17:30 chạm T đúng 15' (7%) ⇒ KHÔNG kéo theo ca T", () => {
    expect(loai(khung([17, 0], [17, 30]), "T")).toBe("GIU_CHI_CHAM");
    expect(loai(khung([17, 0], [17, 30]), "C")).toBe("GIU_CHI_CHAM"); // 30' của C (13%) cũng dưới ngưỡng
  });

  it("[TTN-07] BIÊN ngưỡng: phủ đúng một nửa ⇒ HUỶ; thiếu 1 phút ⇒ GIỮ (cả hai phía cùng hằng TY_LE_PHU_TOI_THIEU)", () => {
    expect(TY_LE_PHU_TOI_THIEU).toBe(0.5);
    // ca C dài 225': một nửa = 112,5' ⇒ 113' là ≥, 112' là <.
    expect(loai(khung([13, 45], [15, 38]), "C")).toBe("HUY"); // 113'
    expect(loai(khung([13, 45], [15, 37]), "C")).toBe("GIU_CHI_CHAM"); // 112'
  });

  it("[TTN-08] ca không còn trong chính sách ⇒ KHÔNG ĐOÁN (kể cả khi nghỉ cả ngày không cần giờ, vẫn phải biết ca là ca nào)", () => {
    expect(loai("CA_NGAY", "X")).toBe("KHONG_RO_GIO");
    expect(phanLoaiTruc({ khungNghi: "CA_NGAY", caTruc: "S", caChinhSach: [] }).loai).toBe("KHONG_RO_GIO");
  });

  it("[TTN-09] nhãn ca: «Tối 17/12» — dùng trong câu duyệt, không lộ id", () => {
    expect(nhanCaTruc("2026-12-17", "T")).toBe("Tối 17/12");
    expect(nhanCaTruc("2026-11-05", "S")).toBe("Sáng 05/11");
    expect(nhanCaTruc("2026-11-05", "Z")).toBe("Z 05/11");
  });
});
