import { describe, expect, it, vi } from "vitest";
import { guiYeuCauTaoTaiKhoan, TB_CHUA_TICK, TB_LOI_CHUNG, TB_THIEU_THONG_TIN, type DauVaoGuiYeuCau } from "./gui-yeu-cau-tao-tai-khoan";

const co = (o: Partial<DauVaoGuiYeuCau> = {}): DauVaoGuiYeuCau => ({
  sdt: "0900000401",
  email: "ba@example.com",
  dongY: true,
  bay: "",
  khoa: { current: false },
  goi: vi.fn(async () => ({ ok: true as const })),
  ...o,
});

describe("[FA2-GUI] lõi gửi yêu cầu tạo tài khoản gia đình", () => {
  it("[FA2-GUI-01] hợp lệ ⇒ gọi máy chủ đúng một lần với đúng dữ liệu, kết quả `da-nhan`", async () => {
    const d = co();
    expect(await guiYeuCauTaoTaiKhoan(d)).toEqual({ k: "da-nhan" });
    expect(d.goi).toHaveBeenCalledTimes(1);
    expect(d.goi).toHaveBeenCalledWith({ sdt: "0900000401", email: "ba@example.com", dongY: true, bay: "" });
  });
  it("[FA2-GUI-02] chưa tích đồng ý ⇒ lỗi tại chỗ, KHÔNG gọi máy chủ, KHÔNG giữ khoá", async () => {
    const d = co({ dongY: false });
    expect(await guiYeuCauTaoTaiKhoan(d)).toEqual({ k: "loi", loi: TB_CHUA_TICK });
    expect(d.goi).not.toHaveBeenCalled();
    expect(d.khoa.current).toBe(false);
  });
  it("[FA2-GUI-03] thiếu SĐT hoặc email (kể cả chỉ khoảng trắng) ⇒ lỗi tại chỗ, không gọi", async () => {
    for (const x of [{ sdt: "" }, { sdt: "   " }, { email: "" }, { email: "  " }]) {
      const d = co(x);
      expect(await guiYeuCauTaoTaiKhoan(d)).toEqual({ k: "loi", loi: TB_THIEU_THONG_TIN });
      expect(d.goi).not.toHaveBeenCalled();
    }
  });
  it("[FA2-GUI-04] BẤM ĐÚP: hai lượt chồng nhau ⇒ máy chủ chỉ được gọi MỘT lần, lượt hai trả null", async () => {
    let xong!: (v: { ok: true }) => void;
    const goi = vi.fn(() => new Promise<{ ok: true }>((r) => (xong = r)));
    const d = co({ goi });
    const l1 = guiYeuCauTaoTaiKhoan(d);
    const l2 = guiYeuCauTaoTaiKhoan(d);
    const l3 = guiYeuCauTaoTaiKhoan(d);
    expect(await l2).toBeNull();
    expect(await l3).toBeNull();
    xong({ ok: true });
    expect(await l1).toEqual({ k: "da-nhan" });
    expect(goi).toHaveBeenCalledTimes(1);
    expect(d.khoa.current).toBe(false); // nhả khoá ⇒ gửi lại được sau
  });
  it("[FA2-GUI-05] máy chủ từ chối ⇒ hiện đúng lời máy chủ; khoá được nhả (thử lại được)", async () => {
    const goi = vi.fn(async () => ({ ok: false as const, loi: "CHUA_THE_GUI" as const, thongBao: "Chưa thể gửi email lúc này. Vui lòng thử lại sau." }));
    const d = co({ goi });
    expect(await guiYeuCauTaoTaiKhoan(d)).toEqual({ k: "loi", loi: "Chưa thể gửi email lúc này. Vui lòng thử lại sau." });
    expect(d.khoa.current).toBe(false);
    await guiYeuCauTaoTaiKhoan(d);
    expect(goi).toHaveBeenCalledTimes(2);
  });
  it("[FA2-GUI-06] máy chủ ném lỗi ⇒ lời chung, KHÔNG lộ nội dung lỗi, nhả khoá", async () => {
    const d = co({ goi: async () => Promise.reject(new Error("PrismaClientKnownRequestError secret")) });
    const kq = await guiYeuCauTaoTaiKhoan(d);
    expect(kq).toEqual({ k: "loi", loi: TB_LOI_CHUNG });
    expect(JSON.stringify(kq)).not.toContain("secret");
    expect(d.khoa.current).toBe(false);
  });
  it("[FA2-GUI-07] ô bẫy được chuyển NGUYÊN cho máy chủ (máy chủ quyết định, client không tự nuốt)", async () => {
    const d = co({ bay: "http://spam.example" });
    await guiYeuCauTaoTaiKhoan(d);
    expect(vi.mocked(d.goi).mock.calls[0]![0].bay).toBe("http://spam.example");
  });
});
