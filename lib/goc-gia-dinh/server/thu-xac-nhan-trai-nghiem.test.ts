// @vitest-environment node
/** [TKQ-E05] Hàm gửi thư xác nhận buổi trải nghiệm (CHƯA gắn vào luồng nào — chờ Owner). Cổng được giả. */
import { describe, expect, it, vi } from "vitest";
import { dinhDangGioTraiNghiem, guiThuXacNhanTraiNghiem, type DauVaoThuTraiNghiem } from "./thu-xac-nhan-trai-nghiem";
import type { GuiMotLan, KhoaLuot } from "./thu-ket-qua";

const khoaGia = (): KhoaLuot => {
  const da = new Map<string, string>();
  return {
    giu: async (k) => (da.has(k) ? (da.get(k) === "xong" ? "DA_GUI" : "DANG_GUI") : (da.set(k, "dang"), "MOI")),
    nhaRa: async (k) => void da.delete(k),
    danhDauDaGui: async (k) => void da.set(k, "xong"),
  };
};
const DAU: DauVaoThuTraiNghiem = { maGhiDanh: "te1", maBuoi: null, emailPh: " Phu.Huynh@Example.com ", tenPhuHuynh: "Trần Minh Anh", batDauLuc: new Date("2026-12-05T02:30:00Z"), diaDiem: "Cơ sở 1 - 211 Nguyễn Hữu Thọ, Đà Nẵng", duocLienHeTuyenSinh: true };
const mk = (gui: GuiMotLan, khoaLuot = khoaGia()) => ({ gui, khoaLuot, now: new Date("2026-12-03T00:00:00Z"), runId: "r", nghi: async () => undefined });
const guiOk = () => vi.fn<GuiMotLan>(async () => ({ ok: true }));

describe("[TKQ-E05]", () => {
  it("giờ theo múi Việt Nam: 02:30Z thứ Bảy 05/12 = 09:30", () => expect(dinhDangGioTraiNghiem(DAU.batDauLuc)).toBe("09:30, Thứ Bảy 05/12/2026"));

  it("đủ điều kiện ⇒ 1 thư tới ĐÚNG email (đã chuẩn hoá), đúng giờ/địa điểm, không dữ liệu trẻ/mật khẩu; nhật ký tĩnh", async () => {
    const gui = guiOk();
    expect(await guiThuXacNhanTraiNghiem(DAU, mk(gui))).toEqual({ ok: true, trungLan: false });
    const e = gui.mock.calls[0]![0];
    expect(e.to).toBe("phu.huynh@example.com");
    expect(e.mau.text).toContain("09:30, Thứ Bảy 05/12/2026");
    expect(e.mau.text).toContain("211 Nguyễn Hữu Thọ");
    expect(e.mau.html).not.toMatch(/<script|<svg/i);
    expect(e.mau.text).not.toMatch(/Mật khẩu|MK-|token/i);
    expect(e.context.type).toBe("GGD_TRAI_NGHIEM");
    expect(`${e.mauLog.tieuDe}${e.mauLog.html}${e.mauLog.text}`).not.toMatch(/Trần Minh Anh|09:30|Nguyễn Hữu Thọ|Thứ Bảy/);
  });
  it("chưa được liên hệ tuyển sinh (OD-04) / thiếu cờ ⇒ KHÔNG gửi", async () => {
    const gui = guiOk();
    expect(await guiThuXacNhanTraiNghiem({ ...DAU, duocLienHeTuyenSinh: false }, mk(gui))).toMatchObject({ ok: false, loi: "CHUA_DONG_Y_LIEN_HE" });
    expect(await guiThuXacNhanTraiNghiem({ ...DAU, duocLienHeTuyenSinh: undefined as unknown as boolean }, mk(gui))).toMatchObject({ ok: false, loi: "CHUA_DONG_Y_LIEN_HE" });
    expect(gui).not.toHaveBeenCalled();
  });
  it("email hỏng / thiếu địa điểm / giờ không hợp lệ ⇒ KHÔNG gửi", async () => {
    const gui = guiOk();
    expect(await guiThuXacNhanTraiNghiem({ ...DAU, emailPh: "khong-phai-email" }, mk(gui))).toMatchObject({ loi: "EMAIL_KHONG_HOP_LE" });
    expect(await guiThuXacNhanTraiNghiem({ ...DAU, diaDiem: "  " }, mk(gui))).toMatchObject({ loi: "THIEU_THONG_TIN" });
    expect(await guiThuXacNhanTraiNghiem({ ...DAU, batDauLuc: new Date("x") }, mk(gui))).toMatchObject({ loi: "THIEU_THONG_TIN" });
    expect(gui).not.toHaveBeenCalled();
  });
  it("retry job / bấm lại ⇒ 1 thư; DỜI LỊCH (giờ đổi) ⇒ thư xác nhận mới", async () => {
    const gui = guiOk();
    const kl = khoaGia();
    await guiThuXacNhanTraiNghiem(DAU, mk(gui, kl));
    expect(await guiThuXacNhanTraiNghiem(DAU, mk(gui, kl))).toEqual({ ok: true, trungLan: true });
    expect(gui).toHaveBeenCalledTimes(1);
    await guiThuXacNhanTraiNghiem({ ...DAU, batDauLuc: new Date("2026-12-12T02:30:00Z") }, mk(gui, kl));
    expect(gui).toHaveBeenCalledTimes(2);
  });
  it("lỗi nhà cung cấp ⇒ nói thật + nhả khoá để thử lại", async () => {
    const kl = khoaGia();
    const hong = vi.fn<GuiMotLan>(async () => ({ ok: false, lyDo: "NHA_CUNG_CAP", tamThoi: false }));
    expect(await guiThuXacNhanTraiNghiem(DAU, mk(hong, kl))).toMatchObject({ ok: false, loi: "CHUA_GUI_DUOC" });
    expect(await guiThuXacNhanTraiNghiem(DAU, mk(guiOk(), kl))).toEqual({ ok: true, trungLan: false });
  });
});
