import { describe, expect, it } from "vitest";
import { MA_CHE_BI_MAT, mauThuBaoTiepQuan, mauThuXacNhan, sdtBonSoCuoi } from "./thu-cap-tai-khoan-mau";

const lk = (t: string) => `https://test.example/goc-gia-dinh/xac-nhan-tai-khoan#t=${t}`;

describe("[FA-MAU] L5-2 — thư xác nhận hiện 4 số cuối SĐT; thư báo tiếp quản không mang dữ liệu", () => {
  it("[FA-MAU-1] sdtBonSoCuoi: chỉ 4 số cuối, có dấu …; không bao giờ hiện cả số", () => {
    expect(sdtBonSoCuoi("84912341234")).toBe("…1234");
    expect(sdtBonSoCuoi("0912345678")).toBe("…5678");
    expect(sdtBonSoCuoi("12")).toBe("");
    expect(sdtBonSoCuoi("84912341234")).not.toContain("9123");
  });

  it("[FA-MAU-2] thư xác nhận (cả text lẫn html) nêu 4 số cuối + lời «đừng xác nhận»; bản lưu log che token và KHÔNG có số đầy đủ", () => {
    const m = mauThuXacNhan({ token: "TOKEN-BI-MAT-abcdefghijkl", lienKet: lk, sdtCuoi: "…1234" });
    for (const t of [m.gui.text, m.gui.html]) {
      expect(t).toContain("…1234");
      expect(t).toMatch(/đừng xác nhận/);
    }
    expect(m.gui.text).toContain("TOKEN-BI-MAT-abcdefghijkl");
    expect(m.log.text).not.toContain("TOKEN-BI-MAT-abcdefghijkl");
    expect(m.log.html).not.toContain("TOKEN-BI-MAT-abcdefghijkl");
    expect(m.log.text).toContain(MA_CHE_BI_MAT);
    expect(`${m.gui.text}${m.gui.html}`).not.toMatch(/84\d{9}|0\d{9}/);
  });

  it("[FA-MAU-3] không truyền sdtCuoi ⇒ thư như cũ (không dòng số)", () => {
    const m = mauThuXacNhan({ token: "T".repeat(30), lienKet: lk });
    expect(m.gui.text).not.toContain("kết thúc bằng");
  });

  it("[FA-MAU-4] thư báo tiếp quản: không mật khẩu, không liên kết, không số điện thoại, không dữ liệu trẻ", () => {
    const m = mauThuBaoTiepQuan();
    const tat = `${m.gui.text}${m.gui.html}`;
    expect(tat).not.toMatch(/https?:\/\//);
    expect(tat).not.toMatch(/\d{6,}/);
    expect(tat).not.toMatch(/mật khẩu khởi tạo|DISC|năm sinh/i);
    expect(tat).toMatch(/chủ số điện thoại/);
  });
});
