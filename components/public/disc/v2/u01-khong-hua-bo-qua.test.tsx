// [U-01] (Owner 07/12/2026) Luồng DISC mới KHÔNG hứa «bộ quà» khi chức năng nhận quà chưa chạy (cờ Góc gia đình V2 tắt);
// khi V2 bật thì chữ có bộ quà giữ NGUYÊN (không xoá vĩnh viễn nội dung). Văn bản đồng ý do máy chủ ghi theo CÙNG điều kiện.
// Cấy-lỗi: đổi `coQua ? … : …` về luôn có quà ⇒ ca «V2 tắt» đỏ; luôn không quà ⇒ ca «V2 bật» đỏ; phiên bản trùng nhau ⇒ ca phiên bản đỏ.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  PHIEN_BAN_DONG_Y_BAT_DAU,
  PHIEN_BAN_DONG_Y_BAT_DAU_KHONG_QUA,
  VAN_BAN_DONG_Y_BAT_DAU,
  dieuKienNhanHoSo,
  vanBanDongYBatDau,
} from "@/lib/disc/tien-trinh/hop-dong";
import { LandingDiscV2 } from "./landing";

const CAU_OWNER = "Để nhận hồ sơ Robot tính cách của gia đình, vui lòng nhập số điện thoại của bạn.";
// Server component ⇒ dựng HTML tĩnh, bỏ thẻ để so chữ (không cần DOM).
const chuLanding = (coQua: boolean) =>
  renderToStaticMarkup(<LandingDiscV2 coQua={coQua} moBai nhom={[]} soCau="44–48" phut="11–16" />)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");

describe("[U-01] hàm chọn văn bản (một nguồn cho giao diện và máy chủ)", () => {
  it("V2 tắt: câu điều kiện là câu Owner chốt; văn bản đồng ý không nhắc quà, phiên bản RIÊNG", () => {
    expect(dieuKienNhanHoSo(false)).toBe(CAU_OWNER);
    expect(vanBanDongYBatDau(false)).toEqual({ phienBan: PHIEN_BAN_DONG_Y_BAT_DAU_KHONG_QUA, thongBao: VAN_BAN_DONG_Y_BAT_DAU.thongBaoKhongQua, nut: "Đồng ý và nhận hồ sơ" });
    expect(VAN_BAN_DONG_Y_BAT_DAU.thongBaoKhongQua).not.toMatch(/quà/i);
    expect(dieuKienNhanHoSo(false)).not.toMatch(/quà/i);
  });
  it("V2 bật: chữ có bộ quà giữ NGUYÊN, đúng phiên bản hiện hành (không xoá nội dung bộ quà)", () => {
    expect(dieuKienNhanHoSo(true)).toBe("Để nhận hồ sơ Robot tính cách và bộ quà cho gia đình, ba mẹ đăng ký bằng số điện thoại.");
    expect(vanBanDongYBatDau(true)).toEqual({ phienBan: PHIEN_BAN_DONG_Y_BAT_DAU, thongBao: VAN_BAN_DONG_Y_BAT_DAU.thongBao, nut: "Đồng ý và nhận hồ sơ" });
  });
  it("hai phiên bản đồng ý KHÁC nhau (đổi chữ ⇒ đổi phiên bản — quy ước của hợp đồng)", () => {
    expect(PHIEN_BAN_DONG_Y_BAT_DAU_KHONG_QUA).not.toBe(PHIEN_BAN_DONG_Y_BAT_DAU);
  });
});

describe("[U-01] trang /disc (landing)", () => {
  it("V2 tắt ⇒ không có chữ «bộ quà» ở bất kỳ câu nào; vẫn nói rõ để lại số là để nhận hồ sơ", () => {
    const chu = chuLanding(false);
    expect(chu).not.toMatch(/bộ quà/i);
    expect(chu).toContain("nếu ba mẹ muốn nhận hồ sơ qua email thì mới để lại số điện thoại");
  });
  it("V2 bật ⇒ chữ có bộ quà", () => {
    const chu = chuLanding(true);
    expect(chu).toContain("nếu ba mẹ muốn nhận hồ sơ qua email hay bộ quà thì mới để lại số điện thoại");
  });
});
