import { describe, expect, it } from "vitest";
import { LOC_LEAD_VAO_TUYEN_SINH, NUT_DONG_Y_NHAN_QUA, PHIEN_BAN_DONG_Y, THONG_BAO_MUC_DICH_NHAN_QUA, VAN_BAN_DONG_Y, duocVaoTuyenSinh, giaiDoanTuDongY, gopGiaiDoan, phieuNhanQuaSchema } from "./hop-dong";
import { VAN_BAN_DONG_Y_BAT_DAU } from "@/lib/disc/tien-trinh/hop-dong";

describe("hợp đồng đồng ý Góc gia đình", () => {
  it("[GGD-DY-01] chỉ lead TU_VAN hoặc lead không đến từ phiếu quà mới vào tuyển sinh", () => {
    expect(duocVaoTuyenSinh(null)).toBe(true);
    expect(duocVaoTuyenSinh(undefined)).toBe(true);
    expect(duocVaoTuyenSinh("TU_VAN")).toBe(true);
    expect(duocVaoTuyenSinh("TAI_LIEU")).toBe(false);
    expect(duocVaoTuyenSinh("NHAN_TIN")).toBe(false);
  });

  it("[GGD-DY-02] ô nhận tin không biến phụ huynh thành người đồng ý tư vấn", () => {
    expect(giaiDoanTuDongY({ nhanTin: false, tuVan: false })).toBe("TAI_LIEU");
    expect(giaiDoanTuDongY({ nhanTin: true, tuVan: false })).toBe("NHAN_TIN");
    expect(giaiDoanTuDongY({ nhanTin: false, tuVan: true })).toBe("TU_VAN");
  });

  it("[GGD-DY-03] lượt sau không tích KHÔNG hạ bậc; lead tuyển sinh thường giữ NULL", () => {
    expect(gopGiaiDoan("TU_VAN", "TAI_LIEU", false)).toBe("TU_VAN");
    expect(gopGiaiDoan("TAI_LIEU", "TU_VAN", false)).toBe("TU_VAN");
    expect(gopGiaiDoan(null, "TAI_LIEU", false)).toBeNull();
    expect(gopGiaiDoan(null, "TAI_LIEU", true)).toBe("TAI_LIEU");
  });

  it("[GGD-DY-04] bộ lọc SLA giữ dòng NULL (không dùng NOT IN)", () => {
    expect(LOC_LEAD_VAO_TUYEN_SINH.OR).toContainEqual({ familyConsentStage: null });
    expect(LOC_LEAD_VAO_TUYEN_SINH.OR).toContainEqual({ familyConsentStage: "TU_VAN" });
  });

  it("[GGD-PH-01] phiếu GỠ mọi trường lạ: câu trả lời / kết quả / số đo không lọt lên máy chủ", () => {
    const p = phieuNhanQuaSchema.parse({
      nguon: "disc",
      soDienThoai: "0905000000",
      dongY: { xuLy: true, nhanTin: false, tuVan: false },
      ketQua: { D: 90 },
      traLoi: [1, 2],
      bmi: 18,
      tenBe: "Bé",
    });
    expect(Object.keys(p).sort()).toEqual(["dongY", "nguon", "soDienThoai"]);
  });

  it("[GGD-DY-05] nút = đồng ý: chữ log = «nút — mục đích», mục đích là câu đã duyệt của DISC, phiên bản đã tăng; body cũ (dongY.xuLy) vẫn hợp lệ, không nâng quyền", () => {
    expect(VAN_BAN_DONG_Y.xuLy).toBe(`${NUT_DONG_Y_NHAN_QUA} — ${THONG_BAO_MUC_DICH_NHAN_QUA}`);
    expect(THONG_BAO_MUC_DICH_NHAN_QUA).toBe(VAN_BAN_DONG_Y_BAT_DAU.thongBao);
    expect(PHIEN_BAN_DONG_Y).not.toBe("ggd-2026-11-29");
    const p = phieuNhanQuaSchema.parse({ nguon: "tu-sach", soDienThoai: "0905000000", dongY: { xuLy: true, nhanTin: false, tuVan: false } });
    expect(giaiDoanTuDongY(p.dongY)).toBe("TAI_LIEU");
  });
});
