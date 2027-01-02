// Thư sau đăng ký, Resend giả lập (không gửi thật): báo Tổng Giám đốc luôn gửi; thư cảm ơn theo cờ, đúng ngôn ngữ, có tệp đính kèm.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ bat: false, send: vi.fn(), update: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/flags", () => ({ isGuiThuCamOnEnabled: () => m.bat }));
vi.mock("@/lib/email/resend", () => ({ getResendClient: () => ({ emails: { send: m.send } }), getFromEmail: () => "he-thong@example.com" }));
vi.mock("@/lib/db", () => ({ db: { investorLead: { update: m.update } } }));
vi.mock("./tai-lieu", () => ({ tepDangDung: async () => ({ id: "d1", filename: "Sata-Robo-gioi-thieu-V31.pdf", content: Buffer.from("%PDF-gia") }) }));

import { xuLySauDangKy } from "./gui-thu";
import { thuCamOn, type HoSoThu } from "./thu-noi-dung";

const hoSo = (ngonNgu: "vi" | "en"): HoSoThu => ({ id: "h1", hoTen: "Nguyễn Văn Thử", phone: "84905123456", email: "khach@example.com", tinhTen: "Đà Nẵng", donVi: null, ngayGap: "2027-01-10", khungGio: "sang", hinhThuc: "truc-tiep", huongDongHanh: null, noiDung: null, ngonNgu });
const thu = () => m.send.mock.calls.map((c) => c[0] as { to: string; subject: string; attachments?: { filename: string }[] });

beforeEach(() => {
  vi.clearAllMocks();
  m.bat = false;
  m.send.mockResolvedValue({ error: null });
  m.update.mockResolvedValue({});
  vi.stubEnv("DAU_TU_THU_TU", "ir@example.com");
  vi.stubEnv("DAU_TU_EMAIL_BAO", "sep@example.com");
  vi.stubEnv("DAU_TU_ZALO_WEBHOOK", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("thư sau đăng ký đầu tư", () => {
  it("cờ tắt ⇒ chỉ báo Tổng Giám đốc, không gửi gì cho người đăng ký", async () => {
    await xuLySauDangKy(hoSo("vi"), { moi: true, eventId: "e1" });
    expect(thu().map((t) => t.to)).toEqual(["sep@example.com"]);
    expect(m.update.mock.calls[0]![0].data).toMatchObject({ loiGui: null, daBaoCeoLuc: expect.any(Date) });
    expect(m.update.mock.calls[0]![0].data).not.toHaveProperty("daGuiThuLuc");
  });
  it.each(["vi", "en"] as const)("cờ bật, %s ⇒ thư cảm ơn đúng ngôn ngữ, có tệp đính kèm", async (nn) => {
    m.bat = true;
    await xuLySauDangKy(hoSo(nn), { moi: true, eventId: "e1" });
    const camOn = thu().find((t) => t.to === "khach@example.com")!;
    expect(camOn.subject).toBe(thuCamOn(hoSo(nn)).subject);
    expect(camOn.subject).not.toBe(thuCamOn(hoSo(nn === "vi" ? "en" : "vi")).subject);
    expect(camOn.attachments?.[0]?.filename).toMatch(/\.pdf$/);
    expect(m.update.mock.calls[0]![0].data).toHaveProperty("daGuiThuLuc");
  });
  it("gửi lại (hồ sơ cũ) ⇒ không gửi thư cảm ơn lần nữa", async () => {
    m.bat = true;
    await xuLySauDangKy(hoSo("vi"), { moi: false, eventId: "e2" });
    expect(thu().map((t) => t.to)).toEqual(["sep@example.com"]);
  });
});
