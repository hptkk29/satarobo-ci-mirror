import { beforeEach, describe, expect, it, vi } from "vitest";

/** [FA-THU] L5-2 — người gửi thư: thư xác nhận mang 4 số cuối SĐT (không cả số); thư báo tiếp quản không mật khẩu/dữ liệu, đúng ngữ cảnh. */
const m = vi.hoisted(() => ({ gui: [] as Record<string, unknown>[], chan: false, ok: true }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/email/send", () => ({
  sendEmail: async (p: Record<string, unknown>) => {
    m.gui.push(p);
    return { ok: m.ok };
  },
}));
vi.mock("@/lib/email/chan-gui-cap-tai-khoan", async (goc) => ({ ...(await goc<Record<string, unknown>>()), chanGuiEmailCapTaiKhoan: () => ({ chan: m.chan }) }));
vi.mock("@/lib/disc/email-goc", () => ({ gocUngDungEmail: () => "https://test.example" }));

import { guiThuBaoTiepQuan, guiThuMatKhauTaiKhoan, guiThuXacNhanTaiKhoan } from "./thu-cap-tai-khoan";
import { MA_CHE_BI_MAT } from "./thu-cap-tai-khoan-mau";

describe("[FA-THU] thư cấp tài khoản gia đình", () => {
  beforeEach(() => {
    m.gui.length = 0;
    m.chan = false;
    m.ok = true;
  });

  it("[FA-THU-1] thư xác nhận nêu 4 số cuối của SĐT trong yêu cầu; bản gửi có token, bản LƯU log không có token và không có số đầy đủ", async () => {
    await guiThuXacNhanTaiKhoan({ email: "ph@example.invalid", token: "TOKENBIMAT0123456789ABCDEF", phone: "84912345678" });
    const g = m.gui[0]!;
    expect(String(g.bodyText)).toContain("…5678");
    expect(String(g.bodyHtml)).toContain("…5678");
    expect(String(g.bodyText)).toContain("TOKENBIMAT0123456789ABCDEF");
    expect(String(g.logBodyText)).not.toContain("TOKENBIMAT0123456789ABCDEF");
    for (const k of ["bodyText", "bodyHtml", "logBodyText", "logBodyHtml"]) expect(String(g[k])).not.toMatch(/84912345678|0912345678/);
    expect(g.contextType).toBe("FAMILY_ACCOUNT_CONFIRM");
  });

  it("[FA-THU-2] thư báo tiếp quản: ngữ cảnh riêng, không liên kết/mật khẩu/SĐT; gửi tới đúng email cũ", async () => {
    expect(await guiThuBaoTiepQuan({ email: "kechiem@example.invalid" })).toBe(true);
    const g = m.gui[0]!;
    expect(g.to).toBe("kechiem@example.invalid");
    expect(g.contextType).toBe("FAMILY_ACCOUNT_TAKEOVER");
    expect(`${String(g.bodyText)}${String(g.bodyHtml)}`).not.toMatch(/https?:\/\/|\d{6,}|mật khẩu khởi tạo/);
    expect(String(g.contextId)).not.toContain("@");
  });
  const MK = "ABCD-EFGH-JKMN";
  const mkTin = () => guiThuMatKhauTaiKhoan({ email: "ph@example.invalid", tenDangNhap: "84912345678", matKhau: MK, hanDung: new Date("2026-12-05T03:00:00Z") });

  it("[FA2-THU-3] thư mật khẩu: bản GỬI có mật khẩu, bản LƯU log (EmailLog) KHÔNG có; không ghi ra console", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {}));
    try {
      expect(await mkTin()).toBe("DA_GUI");
      const g = m.gui[0]!;
      expect(`${String(g.bodyText)}${String(g.bodyHtml)}`).toContain(MK);
      // Bản LƯU log phải TỒN TẠI (chuỗi không rỗng) và mang mẫu che tĩnh — `String(undefined)` = "undefined" không chứa MK nên kiểm «không chứa» đơn thuần XANH
      // cả khi quên truyền logBody* (⇒ sendEmail tự lưu bản gửi, mật khẩu vào EmailLog).
      for (const k of ["logBodyText", "logBodyHtml"] as const) {
        expect(typeof g[k]).toBe("string");
        expect(String(g[k]).length).toBeGreaterThan(0);
        expect(String(g[k])).toContain(MA_CHE_BI_MAT);
        expect(String(g[k])).not.toContain(MK);
      }
      expect(JSON.stringify(spies.map((s) => s.mock.calls))).not.toContain(MK);
      expect(g.contextType).not.toBe("FAMILY_ACCOUNT_CONFIRM");
    } finally {
      for (const s of spies) s.mockRestore();
    }
  });

  it("[FA2-THU-4] môi trường BỊ CHẶN ⇒ mật khẩu THẬT không bao giờ vào sendEmail (cả bản gửi lẫn bản log); trả CHAN", async () => {
    m.chan = true;
    m.ok = false;
    expect(await mkTin()).toBe("CHAN");
    const g = m.gui[0]!;
    expect(JSON.stringify(g)).not.toContain(MK);
    // thư thật sự được dựng với mẫu che (không phải thư rỗng/thiếu trường làm phép «không chứa» xanh giả)
    for (const k of ["bodyText", "bodyHtml", "logBodyText", "logBodyHtml"] as const) {
      expect(typeof g[k]).toBe("string");
      expect(String(g[k])).toContain(MA_CHE_BI_MAT);
    }
  });

  it("[FA2-THU-5] nhà cung cấp lỗi (không bị chặn) ⇒ LOI (nơi gọi xoá tài khoản vừa tạo)", async () => {
    m.ok = false;
    expect(await mkTin()).toBe("LOI");
  });
});
