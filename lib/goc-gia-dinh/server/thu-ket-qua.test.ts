// @vitest-environment node
/**
 * [TKQ-*] Lõi gửi thư kết quả (E01–E03): khoá lượt, che nhật ký, thử lại, idempotent, chọn biến thể. THUẦN — cổng được giả; không DB, không mạng.
 */
import { describe, expect, it, vi } from "vitest";
import {
  chonBienTheKetQua,
  guiCoThuLai,
  guiThuKetQua,
  homNayVn,
  jsonDaSapKhoa,
  khoaLuotThuKetQua,
  laLoiTamThoi,
  mauLogKetQua,
  taiKhoanChoThuKetQua,
  thanhCongGuiThuE01,
  type GuiMotLan,
  type KhoaLuot,
} from "./thu-ket-qua";

const MAU = { tieuDe: "Kết quả công cụ Giấc ngủ của gia đình bạn", preheader: "", html: "<p>Bé Nguyễn Minh Khôi ngủ 8 giờ. Mật khẩu khởi tạo MK-BI-MAT-123</p>", text: "Bé Nguyễn Minh Khôi ngủ 8 giờ. Mật khẩu khởi tạo MK-BI-MAT-123" };
const NGAY = new Date("2026-12-03T03:00:00Z");
const nghi = async () => undefined;

/** Khoá lượt giả có ngữ nghĩa NGUYÊN TỬ như hàng UNIQUE: `giu` đồng bộ trong một tick. */
function khoaGia(): KhoaLuot & { da: Map<string, "dang" | "xong">; nhaRa: ReturnType<typeof vi.fn> } {
  const da = new Map<string, "dang" | "xong">();
  return {
    da,
    giu: async (k) => {
      const t = da.get(k);
      if (!t) {
        da.set(k, "dang");
        return "MOI";
      }
      return t === "xong" ? "DA_GUI" : "DANG_GUI";
    },
    nhaRa: vi.fn(async (k: string) => void da.delete(k)),
    danhDauDaGui: async (k) => void da.set(k, "xong"),
  };
}
const guiOk = (): GuiMotLan & ReturnType<typeof vi.fn> => vi.fn(async () => ({ ok: true as const })) as never;

describe("[TKQ-01] khoá lượt", () => {
  it("cùng đầu vào ⇒ cùng khoá; đổi người / email / đáp án / loại ⇒ khoá khác; không chứa email", () => {
    const a = khoaLuotThuKetQua("E02", "u1", "a@x.vn", jsonDaSapKhoa({ ma: "giac-ngu", tl: { b: 1, a: 2 } }));
    expect(a).toBe(khoaLuotThuKetQua("E02", "u1", "a@x.vn", jsonDaSapKhoa({ tl: { a: 2, b: 1 }, ma: "giac-ngu" }))); // thứ tự khoá không đổi khoá
    expect(a).not.toBe(khoaLuotThuKetQua("E02", "u2", "a@x.vn", jsonDaSapKhoa({ ma: "giac-ngu", tl: { b: 1, a: 2 } })));
    expect(a).not.toBe(khoaLuotThuKetQua("E02", "u1", "b@x.vn", jsonDaSapKhoa({ ma: "giac-ngu", tl: { b: 1, a: 2 } })));
    expect(a).not.toBe(khoaLuotThuKetQua("E02", "u1", "a@x.vn", jsonDaSapKhoa({ ma: "giac-ngu", tl: { b: 9, a: 2 } })));
    expect(a).not.toBe(khoaLuotThuKetQua("E03", "u1", "a@x.vn", jsonDaSapKhoa({ ma: "giac-ngu", tl: { b: 1, a: 2 } })));
    expect(a).toMatch(/^[0-9a-f]{40}$/);
  });
  it("homNayVn: 23:00 UTC ngày 02 đã là ngày 03 giờ Việt Nam", () => {
    expect(homNayVn(new Date("2026-12-02T23:00:00Z"))).toBe("2026-12-03");
    expect(homNayVn(new Date("2026-12-03T16:59:00Z"))).toBe("2026-12-03");
  });
});

describe("[TKQ-02] bản LƯU nhật ký là mẫu tĩnh", () => {
  it.each(["E01", "E02", "E03"] as const)("%s: không dữ liệu của lượt, không mật khẩu/liên kết; tiêu đề tĩnh", (loai) => {
    const l = mauLogKetQua(loai);
    const gop = `${l.tieuDe}\n${l.html}\n${l.text}`;
    expect(gop).not.toMatch(/Khôi|giờ|MK-|Mật khẩu khởi tạo|https?:\/\/|điểm|Robot D|cờ đỏ|an toàn quan trọng/i);
    expect(l.tieuDe.length).toBeGreaterThan(5);
  });
});

describe("[TKQ-03] phân loại lỗi nhà cung cấp", () => {
  it.each([
    ["rate_limit_exceeded: Too many requests", true],
    ["application_error: boom", true],
    ["internal_server_error: x", true],
    ["concurrent_idempotent_requests: x", true],
    ["fetch failed", true],
    ["connect ECONNRESET 1.2.3.4:443", true],
    ["validation_error: The `to` field must be a valid email", false],
    ["daily_quota_exceeded: x", false],
    ["monthly_quota_exceeded: x", false],
    ["Email service không khả dụng (thiếu API key)", false],
    ["invalid_api_key", false],
    ["", false],
  ])("%s ⇒ tạm thời=%s", (loi, kq) => expect(laLoiTamThoi(loi)).toBe(kq));
});

describe("[TKQ-04] thử lại", () => {
  it("lỗi tạm thời hai lần rồi OK ⇒ 3 lần gọi, CÙNG khoá nhà cung cấp, kết quả OK", async () => {
    const gui = vi.fn<GuiMotLan>().mockResolvedValueOnce({ ok: false, lyDo: "NHA_CUNG_CAP", tamThoi: true }).mockResolvedValueOnce({ ok: false, lyDo: "NHA_CUNG_CAP", tamThoi: true }).mockResolvedValueOnce({ ok: true });
    const cho: number[] = [];
    const r = await guiCoThuLai(gui, { to: "a@x.vn", mau: MAU, mauLog: mauLogKetQua("E02"), context: { type: "T", id: "i" }, idempotencyKey: "K1" }, async (ms) => void cho.push(ms));
    expect(r).toEqual({ ok: true });
    expect(gui).toHaveBeenCalledTimes(3);
    expect(new Set(gui.mock.calls.map((c) => c[0].idempotencyKey))).toEqual(new Set(["K1"]));
    expect(cho.length).toBe(2);
  });
  it("lỗi vĩnh viễn ⇒ đúng 1 lần gọi; chưa cấu hình ⇒ 1 lần; tạm thời mãi ⇒ dừng ở 3", async () => {
    const vv = vi.fn<GuiMotLan>().mockResolvedValue({ ok: false, lyDo: "NHA_CUNG_CAP", tamThoi: false });
    expect(await guiCoThuLai(vv, { to: "a@x.vn", mau: MAU, mauLog: mauLogKetQua("E02"), context: { type: "T", id: "i" }, idempotencyKey: "K" }, nghi)).toEqual({ ok: false, lyDo: "NHA_CUNG_CAP" });
    expect(vv).toHaveBeenCalledTimes(1);
    const cc = vi.fn<GuiMotLan>().mockResolvedValue({ ok: false, lyDo: "CHUA_CAU_HINH", tamThoi: true });
    expect((await guiCoThuLai(cc, { to: "a@x.vn", mau: MAU, mauLog: mauLogKetQua("E02"), context: { type: "T", id: "i" }, idempotencyKey: "K" }, nghi)).ok).toBe(false);
    expect(cc).toHaveBeenCalledTimes(1);
    const tt = vi.fn<GuiMotLan>().mockResolvedValue({ ok: false, lyDo: "NHA_CUNG_CAP", tamThoi: true });
    await guiCoThuLai(tt, { to: "a@x.vn", mau: MAU, mauLog: mauLogKetQua("E02"), context: { type: "T", id: "i" }, idempotencyKey: "K" }, nghi);
    expect(tt).toHaveBeenCalledTimes(3);
  });
  it("cổng ném ⇒ coi là tạm thời (mạng đứt), không làm sập lượt gọi", async () => {
    const gui = vi.fn<GuiMotLan>().mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce({ ok: true });
    expect(await guiCoThuLai(gui, { to: "a@x.vn", mau: MAU, mauLog: mauLogKetQua("E03"), context: { type: "T", id: "i" }, idempotencyKey: "K" }, nghi)).toEqual({ ok: true });
  });
});

describe("[TKQ-05] guiThuKetQua — idempotent", () => {
  const chay = (khoaLuot: KhoaLuot, gui: GuiMotLan, khoa = "K1") => guiThuKetQua({ loai: "E02", to: "a@x.vn", khoa, mau: MAU, gui, khoaLuot, now: NGAY, runId: "r1", nghi });

  it("lượt mới ⇒ gửi đúng 1 lần, đánh dấu đã gửi; bản LƯU là mẫu tĩnh (không tên con, không mật khẩu, tiêu đề tĩnh)", async () => {
    const kl = khoaGia();
    const gui = guiOk();
    expect(await chay(kl, gui)).toEqual({ ok: true, trungLan: false });
    expect(gui).toHaveBeenCalledTimes(1);
    const e = (gui as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0] as Parameters<GuiMotLan>[0];
    expect(e.mau.text).toContain("MK-BI-MAT-123"); // thư thật mang đủ nội dung
    expect(`${e.mauLog.tieuDe}${e.mauLog.html}${e.mauLog.text}`).not.toMatch(/Khôi|MK-BI-MAT|Giấc ngủ|ngủ 8/);
    expect(e.idempotencyKey).toBe("ggd-kq:K1:r1");
    expect(e.context).toEqual({ type: "GGD_KQ_SUC_KHOE", id: "K1" });
    expect(kl.da.get("K1")).toBe("xong");
  });
  it("gửi lại sau khi đã gửi ⇒ KHÔNG gửi thêm, trả OK trùng lần", async () => {
    const kl = khoaGia();
    const gui = guiOk();
    await chay(kl, gui);
    expect(await chay(kl, gui)).toEqual({ ok: true, trungLan: true });
    expect(gui).toHaveBeenCalledTimes(1);
  });
  it("bấm đúp / 5 yêu cầu đồng thời ⇒ đúng 1 lần gọi nhà cung cấp", async () => {
    const kl = khoaGia();
    const gui = guiOk();
    const kq = await Promise.all([1, 2, 3, 4, 5].map(() => chay(kl, gui)));
    expect(gui).toHaveBeenCalledTimes(1);
    expect(kq.filter((r) => r.ok && !r.trungLan)).toHaveLength(1);
    expect(kq.filter((r) => !r.ok && r.loi === "DANG_GUI").length + kq.filter((r) => r.ok && r.trungLan).length).toBe(4);
  });
  it("nhà cung cấp lỗi ⇒ nhả khoá (PH bấm lại được), nói thật `CHUA_GUI_DUOC` + có thể gửi lại; bấm lại thì gửi được", async () => {
    const kl = khoaGia();
    const hong = vi.fn<GuiMotLan>().mockResolvedValue({ ok: false, lyDo: "NHA_CUNG_CAP", tamThoi: false });
    expect(await chay(kl, hong)).toEqual({ ok: false, loi: "CHUA_GUI_DUOC", coTheGuiLai: true, lyDo: "NHA_CUNG_CAP" });
    expect(kl.nhaRa).toHaveBeenCalledWith("K1");
    expect(kl.da.has("K1")).toBe(false);
    const gui = guiOk();
    expect(await chay(kl, gui)).toEqual({ ok: true, trungLan: false });
  });
  it("lượt khác đang giữ ⇒ DANG_GUI, không gọi nhà cung cấp", async () => {
    const kl = khoaGia();
    kl.da.set("K1", "dang");
    const gui = guiOk();
    expect(await chay(kl, gui)).toEqual({ ok: false, loi: "DANG_GUI", coTheGuiLai: true });
    expect(gui).not.toHaveBeenCalled();
  });
  it("hạ tầng khoá lỗi ⇒ KHÔNG gửi (fail-closed)", async () => {
    const gui = guiOk();
    const hong: KhoaLuot = { giu: async () => Promise.reject(new Error("db")), nhaRa: async () => undefined, danhDauDaGui: async () => undefined };
    expect((await chay(hong, gui)).ok).toBe(false);
    expect(gui).not.toHaveBeenCalled();
  });
  it("ghi dấu đã gửi lỗi ⇒ thư đã đi vẫn báo OK (không biến thành «lỗi» rồi gửi đôi)", async () => {
    const kl = { ...khoaGia(), danhDauDaGui: async () => Promise.reject(new Error("db")) };
    expect(await chay(kl, guiOk())).toEqual({ ok: true, trungLan: false });
  });
});

describe("[TKQ-06] E01: bọc CongGuiThu", () => {
  it("bản lưu luôn là mẫu tĩnh dù guiHoSo đưa mauLog thế nào; giữ khoá nhà cung cấp của guiHoSo; có thử lại", async () => {
    const gui = vi.fn<GuiMotLan>().mockResolvedValueOnce({ ok: false, lyDo: "NHA_CUNG_CAP", tamThoi: true }).mockResolvedValueOnce({ ok: true });
    const cong = thanhCongGuiThuE01(gui, nghi);
    const r = await cong({ to: "a@x.vn", mau: MAU, context: { type: "DISC_PROFILE_LINK", id: "bai1" }, idempotencyKey: "disc-ho-so:bai1:abc" });
    expect(r).toEqual({ ok: true });
    expect(gui).toHaveBeenCalledTimes(2);
    for (const c of gui.mock.calls) {
      expect(c[0].idempotencyKey).toBe("disc-ho-so:bai1:abc");
      expect(`${c[0].mauLog.tieuDe}${c[0].mauLog.html}${c[0].mauLog.text}`).not.toMatch(/Khôi|MK-BI-MAT/);
    }
  });
});

describe("[TKQ-07] chọn biến thể (cổng «email đã xác minh»)", () => {
  const OK = { userId: "u1", vaiTro: "PARENT" };
  const chon = (o: Partial<Parameters<typeof chonBienTheKetQua>[0]> = {}) =>
    chonBienTheKetQua({ emailDich: "a@x.vn", phien: async () => OK, phaiDoiMatKhau: async () => false, emailDaXacMinh: async () => true, ...o });

  it("PH + không bị buộc đổi MK + email đã xác minh ⇒ kết quả, biến thể `da-co` (KHÔNG BAO GIỜ `moi`)", async () => {
    const r = await chon();
    expect(r).toEqual({ ketQua: true, userId: "u1", taiKhoan: { loai: "da-co" } });
    expect(taiKhoanChoThuKetQua().loai).toBe("da-co");
  });
  it.each([
    ["không phiên", { phien: async () => null }, "khong-phien"],
    ["không phải PH (nhân viên đăng nhập)", { phien: async () => ({ userId: "u9", vaiTro: "SALES_CSM" }) }, "khong-phai-ph"],
    ["PH còn bị buộc đổi mật khẩu khởi tạo", { phaiDoiMatKhau: async () => true }, "phai-doi-mat-khau"],
    ["email đích CHƯA xác minh / không khớp tài khoản", { emailDaXacMinh: async () => false }, "email-chua-xac-minh"],
    ["phiên ném", { phien: async () => Promise.reject(new Error("x")) }, "loi-ha-tang"],
    ["tra xác minh ném", { emailDaXacMinh: async () => Promise.reject(new Error("x")) }, "loi-ha-tang"],
    ["tra buộc đổi MK ném", { phaiDoiMatKhau: async () => Promise.reject(new Error("x")) }, "loi-ha-tang"],
  ])("%s ⇒ KHÔNG kết quả (%s)", async (_ten, o, lyDo) => {
    expect(await chon(o as never)).toEqual({ ketQua: false, lyDo });
  });
  it("hàm xác minh nhận ĐÚNG (userId của phiên, email đích) — không phải email do bên khác khai", async () => {
    const xm = vi.fn(async () => true);
    await chon({ emailDaXacMinh: xm });
    expect(xm).toHaveBeenCalledWith("u1", "a@x.vn");
  });
});
