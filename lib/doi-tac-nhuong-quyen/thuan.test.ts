// [NQT] Luật THUẦN hồ sơ đối tác nhượng quyền (Owner 10/12/2026 mục C): chuyển giai đoạn, schema form công khai, che SĐT, lọc nguồn.
import { describe, expect, it } from "vitest";
import { GIAI_DOAN, cheSdt, chuyenHopLe, doiGiaiDoanSchema, giaiDoanKeTiep, hoSoCongKhaiSchema, laGiaiDoanMo, locNguonChiTiet } from "./thuan";

describe("[NQT-01] chuyển giai đoạn", () => {
  it("[NQT-01a] đường chính đi tới đúng một bậc, lùi đúng một bậc, từ chối từ mọi giai đoạn mở", () => {
    expect(giaiDoanKeTiep("MOI")).toEqual(["XAC_MINH", "TU_CHOI"]);
    expect(giaiDoanKeTiep("DANH_GIA")).toEqual(["TRAO_DOI", "XAC_MINH", "TU_CHOI"]);
    expect(giaiDoanKeTiep("DAM_PHAN")).toEqual(["DA_KY", "TRAO_DOI", "TU_CHOI"]);
  });
  it("[NQT-01b] ĐÃ KÝ là đích cuối; TỪ CHỐI chỉ mở lại về MỚI; không nhảy cóc", () => {
    expect(giaiDoanKeTiep("DA_KY")).toEqual([]);
    expect(giaiDoanKeTiep("TU_CHOI")).toEqual(["MOI"]);
    expect(chuyenHopLe("MOI", "DA_KY")).toBe(false);
    expect(chuyenHopLe("MOI", "DANH_GIA")).toBe(false);
    expect(chuyenHopLe("DA_KY", "TU_CHOI")).toBe(false);
    for (const g of GIAI_DOAN) expect(chuyenHopLe(g, g)).toBe(false);
  });
  it("[NQT-01c] giai đoạn mở / đóng", () => {
    expect(GIAI_DOAN.filter(laGiaiDoanMo)).toEqual(["MOI", "XAC_MINH", "DANH_GIA", "TRAO_DOI", "DAM_PHAN"]);
  });
  it("[NQT-01d] từ chối BẮT BUỘC lý do ≥ 5 ký tự; giai đoạn khác không cần", () => {
    expect(doiGiaiDoanSchema.safeParse({ id: "a", den: "TU_CHOI" }).success).toBe(false);
    expect(doiGiaiDoanSchema.safeParse({ id: "a", den: "TU_CHOI", lyDo: "  ab " }).success).toBe(false);
    expect(doiGiaiDoanSchema.safeParse({ id: "a", den: "TU_CHOI", lyDo: "Không đủ vốn" }).success).toBe(true);
    expect(doiGiaiDoanSchema.safeParse({ id: "a", den: "XAC_MINH" }).success).toBe(true);
    expect(doiGiaiDoanSchema.safeParse({ id: "a", den: "LA" }).success).toBe(false);
  });
});

describe("[NQT-02] form công khai", () => {
  const hopLe = { hoTen: "Tran Van Dau", sdt: "0905123456", dongY: true, eventId: "nq-123456789" };
  it("[NQT-02a] hợp lệ tối thiểu; thiếu đồng ý / eventId / khoá lạ ⇒ từ chối", () => {
    expect(hoSoCongKhaiSchema.safeParse(hopLe).success).toBe(true);
    expect(hoSoCongKhaiSchema.safeParse({ ...hopLe, dongY: false }).success).toBe(false);
    expect(hoSoCongKhaiSchema.safeParse({ ...hopLe, eventId: undefined }).success).toBe(false);
    expect(hoSoCongKhaiSchema.safeParse({ ...hopLe, source: "nhuong-quyen" }).success).toBe(false);
  });
  it("[NQT-02b] lọc nguồn: chỉ khoá biết trước, cắt 500 ký tự, rỗng ⇒ null (không aff/clk — không ghi hoa hồng)", () => {
    expect(locNguonChiTiet({ utm_source: "fb", aff: "x", clk: "y", landingPage: "u".repeat(900), referrer: "" })).toEqual({ utm_source: "fb", landingPage: "u".repeat(500) });
    expect(locNguonChiTiet({ aff: "x" })).toBeNull();
    expect(locNguonChiTiet(undefined)).toBeNull();
  });
  it("[NQT-02c] che SĐT: dạng chuẩn 84… và dạng nội địa ra cùng một chuỗi", () => {
    expect(cheSdt("84905123456")).toBe("0905 *** 456");
    expect(cheSdt("0905123456")).toBe("0905 *** 456");
    expect(cheSdt("12")).toBe("***");
  });
});
