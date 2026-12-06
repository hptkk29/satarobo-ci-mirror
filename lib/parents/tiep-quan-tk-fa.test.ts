import { describe, expect, it } from "vitest";
import { canTiepQuanTkFa, duLieuTiepQuan } from "./tiep-quan-tk-fa";

const OK = { coDauFa: true, phoneVerifiedAt: null, kenhLaSdt: true, coBangChungZalo: true };

describe("[FA-F6] tiếp quản TK gia đình bị chiếm số — chỉ khi đủ BỐN điều kiện", () => {
  it("[FA-F6-01] đủ bốn ⇒ tiếp quản", () => {
    expect(canTiepQuanTkFa(OK)).toBe(true);
  });
  it("[FA-F6-02] thiếu bất kỳ điều kiện nào ⇒ KHÔNG", () => {
    expect(canTiepQuanTkFa({ ...OK, coDauFa: false })).toBe(false); // tài khoản cũ: không đổi hành vi
    expect(canTiepQuanTkFa({ ...OK, phoneVerifiedAt: new Date() })).toBe(false); // số đã xác minh: đặt lại thường
    expect(canTiepQuanTkFa({ ...OK, kenhLaSdt: false })).toBe(false); // định danh bằng email
    expect(canTiepQuanTkFa({ ...OK, coBangChungZalo: false })).toBe(false); // mã đến từ email dự phòng / quầy
  });
  it("[FA-F6-03] dữ liệu ghi: set phoneVerifiedAt + xoá email/emailVerified, không đụng gì khác", () => {
    const t = new Date("2026-12-03T00:00:00Z");
    expect(duLieuTiepQuan(t)).toEqual({ phoneVerifiedAt: t, email: null, emailVerified: null });
  });
});
