// Xác nhận bảo mật: cờ, liên kết dùng một lần + có hạn, mở liên kết không xác nhận, chưa xác nhận thì không có hồ sơ.
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  bat: true,
  nda: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), updateMany: vi.fn(), update: vi.fn(), create: vi.fn() },
  lead: { findUnique: vi.fn(), updateMany: vi.fn() },
  log: vi.fn(),
  gui: vi.fn(),
  tep: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/flags", () => ({ isDauTuNdaEnabled: () => m.bat }));
vi.mock("@/lib/db", () => ({ db: { investorNda: m.nda, investorLead: m.lead, investorLeadLog: { create: m.log } } }));
vi.mock("./gui-thu", () => ({ guiTuHopIr: m.gui }));
vi.mock("./tai-lieu", () => ({ tepDangDung: m.tep }));

import { docLoiMoi, guiHoSoChiTiet, moiKyBaoMat, xacNhanBaoMat } from "./bao-mat";
import { vanBanNda } from "./bao-mat-noi-dung";

const MA = "a".repeat(43);
const bam = (s: string) => createHash("sha256").update(s).digest("hex");
const conHan = () => ({ dongYLuc: null, hetHan: new Date(Date.now() + 3_600_000), lead: { ngonNgu: "vi", hoTen: "Khách Thử" } });
const bamNut = (doi: Record<string, unknown> = {}) => xacNhanBaoMat({ ma: MA, vanBanHash: createHash("sha256").update(vanBanNda("vi")).digest("hex"), hoTenKy: "Khách Thử", dongY: true, ip: "1.1.1.1", userAgent: "t", ...doi });

beforeEach(() => {
  vi.clearAllMocks();
  m.bat = true;
  m.nda.findUnique.mockResolvedValue(conHan());
  m.nda.updateMany.mockResolvedValue({ count: 1 });
  m.nda.findUniqueOrThrow.mockResolvedValue({ id: "n1", leadId: "l1", ndaPhienBan: "p1" });
  m.nda.create.mockResolvedValue({ id: "n1" });
  m.lead.findUnique.mockResolvedValue({ hoTen: "Khách Thử", email: "khach@example.com", ngonNgu: "vi" });
  m.gui.mockResolvedValue(null);
  m.tep.mockResolvedValue({ id: "doc-v31", filename: "ho-so.pdf", content: Buffer.from("x") });
});

describe("liên kết xác nhận bảo mật", () => {
  it("mở liên kết (GET) không xác nhận gì", async () => {
    expect(await docLoiMoi(MA)).toMatchObject({ ngonNgu: "vi", hoTen: "Khách Thử", vanBanHash: bam(vanBanNda("vi")) });
    expect(m.nda.updateMany).not.toHaveBeenCalled();
    expect(m.nda.findUnique.mock.calls[0]![0].where).toEqual({ tokenHash: bam(MA) });
  });
  it.each([
    ["mã lạ", null],
    ["hết hạn", { ...conHan(), hetHan: new Date(Date.now() - 1000) }],
    ["đã dùng", { ...conHan(), dongYLuc: new Date() }],
  ])("%s ⇒ từ chối", async (_t, ban) => {
    m.nda.findUnique.mockResolvedValue(ban);
    expect(await bamNut()).toEqual({ ok: false, loi: "het-han" });
    expect(m.nda.updateMany).not.toHaveBeenCalled();
  });
  it("văn bản đã đổi so với bản người đó đọc ⇒ bắt đọc lại, không ghi", async () => {
    expect(await bamNut({ vanBanHash: "khac" })).toEqual({ ok: false, loi: "doi-van-ban" });
    expect(m.nda.updateMany).not.toHaveBeenCalled();
  });
  it("cờ tắt ⇒ từ chối cả mở lẫn xác nhận", async () => {
    m.bat = false;
    expect(await docLoiMoi(MA)).toBeNull();
    expect((await bamNut()).ok).toBe(false);
  });
  it("chưa tích hoặc chưa ghi tên ⇒ không ghi", async () => {
    expect(await bamNut({ dongY: false })).toEqual({ ok: false, loi: "thieu" });
    expect(await bamNut({ hoTenKy: " " })).toEqual({ ok: false, loi: "thieu" });
    expect(m.nda.updateMany).not.toHaveBeenCalled();
  });
  it("hợp lệ ⇒ ghi một lần, cập nhật trạng thái; lần bấm song song thua", async () => {
    expect(await bamNut()).toEqual({ ok: true, ndaId: "n1" });
    expect(m.nda.updateMany.mock.calls[0]![0].where).toMatchObject({ dongYLuc: null });
    expect(m.lead.updateMany.mock.calls[0]![0].data).toEqual({ trangThai: "DA_KY_BAO_MAT" });
    m.nda.updateMany.mockResolvedValue({ count: 0 });
    expect(await bamNut()).toEqual({ ok: false, loi: "het-han" });
  });
});

describe("mời ký và gửi hồ sơ", () => {
  it("chỉ lưu BĂM của mã, thư chứa liên kết khớp băm", async () => {
    expect(await moiKyBaoMat("l1", { id: "u", ten: "CEO" })).toEqual({ ok: true });
    const ma = /bao-mat\/([\w-]+)/.exec(m.gui.mock.calls[0]![1].text)![1]!;
    expect(m.nda.create.mock.calls[0]![0].data.tokenHash).toBe(bam(ma));
    expect(JSON.stringify(m.nda.create.mock.calls[0]![0].data)).not.toContain(ma);
  });
  it("chưa có hồ sơ chi tiết ⇒ không mời", async () => {
    m.tep.mockResolvedValue(null);
    expect((await moiKyBaoMat("l1", { id: "u", ten: "CEO" })).ok).toBe(false);
    expect(m.gui).not.toHaveBeenCalled();
  });
  it("chưa xác nhận ⇒ KHÔNG gửi hồ sơ", async () => {
    m.nda.findUnique.mockResolvedValue({ dongYLuc: null, lead: {} });
    expect(await guiHoSoChiTiet("n1")).toBe("Chưa có xác nhận bảo mật");
    expect(m.gui).not.toHaveBeenCalled();
  });
  it("đã xác nhận ⇒ gửi bản đang dùng tới email của hồ sơ và ghi phiên bản đã gửi", async () => {
    // Email hồ sơ đã bị đổi sau khi mời (ai đó gửi lại biểu mẫu) ⇒ vẫn chỉ gửi tới email được mời.
    m.nda.findUnique.mockResolvedValue({ dongYLuc: new Date(), emailMoi: "khach@example.com", lead: { hoTen: "Khách Thử", email: "ke-khac@example.com", ngonNgu: "vi" } });
    expect(await guiHoSoChiTiet("n1")).toBeNull();
    expect(m.gui.mock.calls[0]![0]).toBe("khach@example.com");
    expect(m.tep).toHaveBeenCalledWith("HO_SO");
    expect(m.nda.update.mock.calls[0]![0].data).toMatchObject({ documentId: "doc-v31" });
  });
});
