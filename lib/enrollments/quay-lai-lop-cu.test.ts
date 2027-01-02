// [QLC] Chuyển quay lại lớp đã từng học — phần thuần. Phép ghi thật đo ở tests/finance/chuyen-lop-giu-gia-va-tien.test.ts [CLG-QL*].
import { describe, expect, it } from "vitest";
import { cauChanQuayLai } from "./quay-lai-lop-cu";

const trong = { coGia: false, soKhoan: 0 };
const coTien = { coGia: true, soKhoan: 1 };
const cu = { status: "TRANSFERRED" as const, ...trong, soHoanTienBaoLuu: 0 };

describe("[QLC] quay lại lớp cũ", () => {
  it("[QLC-01] dòng cũ đã chuyển / đã huỷ / đã rút ⇒ mở lại được", () => {
    for (const status of ["TRANSFERRED", "CANCELLED", "WITHDREW"] as const) expect(cauChanQuayLai({ ...cu, status }, coTien)).toBeNull();
  });
  it("[QLC-02] dòng cũ còn sống hoặc đã hoàn thành ⇒ chặn", () => {
    for (const status of ["PENDING", "CONFIRMED", "STUDYING", "ACTIVE", "PAUSED", "COMPLETED"] as const) {
      expect(cauChanQuayLai({ ...cu, status }, trong)).toContain("đã có trong lớp này");
    }
  });
  it("[QLC-03] tiền chỉ ở MỘT phía ⇒ được; ở CẢ HAI ⇒ chặn", () => {
    expect(cauChanQuayLai({ ...cu, ...coTien }, trong)).toBeNull();
    expect(cauChanQuayLai({ ...cu, ...coTien }, { coGia: false, soKhoan: 1 })).toContain("kế toán");
    expect(cauChanQuayLai({ ...cu, soKhoan: 1 }, { coGia: true, soKhoan: 0 })).toContain("kế toán");
  });
  it("[QLC-04] dòng cũ có hoàn tiền / bảo lưu ⇒ chặn", () => {
    expect(cauChanQuayLai({ ...cu, soHoanTienBaoLuu: 1 }, trong)).toContain("hoàn tiền");
  });
});
