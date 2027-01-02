import { beforeEach, describe, expect, it, vi } from "vitest";

const guiThu = vi.fn();
const khoaDaDung = vi.fn();
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: guiThu };
    constructor(khoa: string) {
      khoaDaDung(khoa);
    }
  },
}));

const DU: Record<string, string> = {
  VERCEL_ENV: "preview",
  OTP_KIEM_THU_SDT: "0905 123 456, 0900000451",
  OTP_KIEM_THU_EMAIL: "nguoi-thu@example.com",
  OTP_KIEM_THU_EMAIL_GUI_TU: "TEST <test@example.com>",
  OTP_KIEM_THU_RESEND_API_KEY: "khoa-rieng",
  RESEND_API_KEY: "khoa-chung",
};
const dat = (them: Record<string, string> = {}) => {
  for (const [k, v] of Object.entries({ ...DU, ...them })) vi.stubEnv(k, v);
};
const goi = async (target = "84905123456") => (await import("./ban-sao-ma-kiem-thu")).guiBanSaoMaKiemThu({ target, code: "424242", minutesValid: 5 });

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.restoreAllMocks();
  guiThu.mockReset().mockResolvedValue({ data: { id: "1" }, error: null });
  khoaDaDung.mockReset();
});

describe("[OTP-KT] bản sao mã cho người kiểm thử, chỉ TEST", () => {
  it("[OTP-KT-01] đủ điều kiện → gửi đúng hộp thư, bằng khoá RIÊNG; tiêu đề không chứa mã", async () => {
    dat();
    await goi();
    expect(khoaDaDung).toHaveBeenCalledWith("khoa-rieng");
    const thu = guiThu.mock.calls[0]![0];
    expect(thu.to).toBe("nguoi-thu@example.com");
    expect(thu.text).toContain("424242");
    expect(thu.subject).not.toContain("424242");
    expect(thu.text).not.toContain("905123456");
  });

  it("[OTP-KT-02] số ngoài danh sách → không gửi", async () => {
    dat();
    await goi("84905123457");
    expect(guiThu).not.toHaveBeenCalled();
  });

  it.each(["", "development", "Preview", "test"])("[OTP-KT-03] VERCEL_ENV=%j (không đúng «preview») → không gửi", async (v) => {
    dat({ VERCEL_ENV: v, NODE_ENV: "test" });
    await goi();
    expect(guiThu).not.toHaveBeenCalled();
  });

  it.each(["OTP_KIEM_THU_SDT", "OTP_KIEM_THU_EMAIL", "OTP_KIEM_THU_EMAIL_GUI_TU", "OTP_KIEM_THU_RESEND_API_KEY"])("[OTP-KT-04] thiếu %s → không gửi, không mượn khoá chung", async (k) => {
    dat({ [k]: "" });
    await goi();
    expect(guiThu).not.toHaveBeenCalled();
    expect(khoaDaDung).not.toHaveBeenCalled();
  });

  it("[OTP-KT-05] production thật mà có biến → nổ ngay lúc nạp; không có biến thì nạp bình thường", async () => {
    dat({ VERCEL_ENV: "production" });
    await expect(import("./ban-sao-ma-kiem-thu")).rejects.toThrow(/OTP_KIEM_THU/);
    vi.resetModules();
    dat({ VERCEL_ENV: "production", OTP_KIEM_THU_SDT: "", OTP_KIEM_THU_EMAIL: "", OTP_KIEM_THU_EMAIL_GUI_TU: "", OTP_KIEM_THU_RESEND_API_KEY: "" });
    await expect(goi()).resolves.toBeUndefined();
    expect(guiThu).not.toHaveBeenCalled();
  });

  const goiEmail = async (target: string) => (await import("./ban-sao-ma-kiem-thu")).guiMaToiHopThuThu({ target, code: "424242", minutesValid: 5 });

  it.each(["nguoi-thu@example.com", "Nguoi-Thu@example.com", "nguoi-thu+ph1@example.com"])("[OTP-KT-07] email %s thuộc hộp thư thử → gửi tới đúng người nhận bằng khoá riêng", async (t) => {
    dat();
    expect(await goiEmail(t)).toBe(true);
    expect(khoaDaDung).toHaveBeenCalledWith("khoa-rieng");
    expect(guiThu.mock.calls[0]![0].to).toBe(t);
  });

  it.each(["khach@example.com", "nguoi-thu@example.org", "nguoi-thu+x@evil.com", "xnguoi-thu@example.com", "", "84905123456"])("[OTP-KT-08] %j không phải hộp thư thử → không gửi", async (t) => {
    dat();
    expect(await goiEmail(t)).toBe(false);
    expect(guiThu).not.toHaveBeenCalled();
  });

  it("[OTP-KT-09] ngoài TEST, thiếu biến, hoặc gửi hỏng → false để nơi gọi đi đường thường", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    dat();
    guiThu.mockResolvedValueOnce({ data: null, error: { name: "validation_error", message: "x" } });
    expect(await goiEmail("nguoi-thu@example.com")).toBe(false);
    guiThu.mockClear();
    dat({ VERCEL_ENV: "development" });
    expect(await goiEmail("nguoi-thu@example.com")).toBe(false);
    dat({ OTP_KIEM_THU_EMAIL: "" });
    expect(await goiEmail("")).toBe(false);
    dat({ OTP_KIEM_THU_RESEND_API_KEY: "" });
    expect(await goiEmail("nguoi-thu@example.com")).toBe(false);
    expect(guiThu).not.toHaveBeenCalled();
  });

  it("[OTP-KT-06] gửi hỏng → không ném, log không có mã/số/email", async () => {
    dat();
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    guiThu.mockResolvedValueOnce({ data: null, error: { name: "validation_error", message: "to nguoi-thu@example.com" } });
    await expect(goi()).resolves.toBeUndefined();
    guiThu.mockRejectedValueOnce(new Error("424242 nguoi-thu@example.com"));
    await expect(goi()).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/424242|905123456|nguoi-thu/);
  });
});
