/** Luật khớp tài khoản của đăng nhập Google (ADR 0001 §2.3). THUẦN, dữ liệu giả. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { docHoSoGoogle, khoaAdapterGoogle, quyetDinhGoogle, type GoogleDeps, type TaiKhoanGoogle } from "./google-ph";

const HO_SO = { sub: "1234567890", email: "Me.Lan@gmail.com", email_verified: true, name: "Nguyễn Thị Lan" };
const PH: TaiKhoanGoogle = { id: "ph1", role: "PARENT", roles: ["PARENT"], isActive: true, deletedAt: null, accountStatus: "ACTIVE", emailVerified: new Date(0) };

const deps = {
  timTheoGoogle: vi.fn<GoogleDeps["timTheoGoogle"]>(),
  timTheoEmail: vi.fn<GoogleDeps["timTheoEmail"]>(),
  lienKet: vi.fn<GoogleDeps["lienKet"]>(),
  taoPhuHuynh: vi.fn<GoogleDeps["taoPhuHuynh"]>(),
};
const khongGhi = () => {
  expect(deps.lienKet).not.toHaveBeenCalled();
  expect(deps.taoPhuHuynh).not.toHaveBeenCalled();
};

beforeEach(() => {
  deps.timTheoGoogle.mockReset().mockResolvedValue(null);
  deps.timTheoEmail.mockReset().mockResolvedValue([]);
  deps.lienKet.mockReset().mockResolvedValue(true);
  deps.taoPhuHuynh.mockReset().mockResolvedValue("moi");
});

/** Mọi tài khoản KHÔNG được vào bằng Google, dù khớp `sub` hay khớp email. */
const BI_CHAN: Array<[string, Partial<TaiKhoanGoogle>]> = [
  ["nhân sự", { role: "SALES_CSM", roles: ["SALES_CSM"] }],
  ["giáo viên kiêm phụ huynh", { role: "PARENT", roles: ["PARENT", "TEACHER"] }],
  ["vai chính nhân sự, có vai phụ huynh", { role: "ADMIN", roles: ["PARENT"] }],
  ["bị khoá", { isActive: false }],
  ["xoá mềm", { deletedAt: new Date(0) }],
  ["DISABLED", { accountStatus: "DISABLED" }],
  ["chờ kích hoạt", { accountStatus: "PENDING_ACTIVATION" }],
];

describe("[GG-01] luật 1 — Google đã liên kết", () => {
  it("phụ huynh đang hoạt động ⇒ vào, không ghi gì, không tra email", async () => {
    deps.timTheoGoogle.mockResolvedValue(PH);
    expect(await quyetDinhGoogle(HO_SO, deps)).toEqual({ ok: true, userId: "ph1" });
    expect(deps.timTheoEmail).not.toHaveBeenCalled();
    khongGhi();
  });
  it.each(BI_CHAN)("🔴 %s ⇒ từ chối dù đã liên kết", async (_t, doi) => {
    deps.timTheoGoogle.mockResolvedValue({ ...PH, ...doi });
    expect(await quyetDinhGoogle(HO_SO, deps)).toEqual({ ok: false });
    khongGhi();
  });
});

describe("[GG-02] luật 2 + 3 — email trùng tài khoản có sẵn", () => {
  it("một phụ huynh đã xác minh email ⇒ liên kết rồi vào; tra bằng email chữ thường", async () => {
    deps.timTheoEmail.mockResolvedValue([PH]);
    expect(await quyetDinhGoogle(HO_SO, deps)).toEqual({ ok: true, userId: "ph1" });
    expect(deps.timTheoEmail).toHaveBeenCalledWith("me.lan@gmail.com");
    expect(deps.lienKet).toHaveBeenCalledWith("ph1", "1234567890");
    expect(deps.taoPhuHuynh).not.toHaveBeenCalled();
  });
  it.each([...BI_CHAN, ["chưa xác minh email", { emailVerified: null }] as [string, Partial<TaiKhoanGoogle>]])("🔴 %s ⇒ CÙNG một từ chối, không liên kết, không tạo", async (_t, doi) => {
    deps.timTheoEmail.mockResolvedValue([{ ...PH, ...doi }]);
    expect(await quyetDinhGoogle(HO_SO, deps)).toEqual({ ok: false });
    khongGhi();
  });
  it("🔴 hai bản ghi trùng email (khác hoa thường) ⇒ từ chối", async () => {
    deps.timTheoEmail.mockResolvedValue([PH, { ...PH, id: "ph2" }]);
    expect(await quyetDinhGoogle(HO_SO, deps)).toEqual({ ok: false });
    khongGhi();
  });
  it("🔴 email ngoài mà Google không phải bên cấp ⇒ không tự liên kết; Workspace (`hd`) ⇒ được", async () => {
    deps.timTheoEmail.mockResolvedValue([PH]);
    const ngoai = { ...HO_SO, email: "lan@congty.vn" };
    expect(await quyetDinhGoogle(ngoai, deps)).toEqual({ ok: false });
    khongGhi();
    expect(await quyetDinhGoogle({ ...ngoai, hd: "congty.vn" }, deps)).toEqual({ ok: true, userId: "ph1" });
  });
  it("đụng unique khi liên kết ⇒ từ chối", async () => {
    deps.timTheoEmail.mockResolvedValue([PH]);
    deps.lienKet.mockResolvedValue(false);
    expect(await quyetDinhGoogle(HO_SO, deps)).toEqual({ ok: false });
  });
});

describe("[GG-03] luật 4 — phụ huynh mới", () => {
  it("không khớp ai ⇒ tạo; đụng unique (hai lượt cùng lúc) ⇒ từ chối, không cập nhật ai", async () => {
    expect(await quyetDinhGoogle(HO_SO, deps)).toEqual({ ok: true, userId: "moi" });
    expect(deps.taoPhuHuynh).toHaveBeenCalledWith({ sub: "1234567890", email: "me.lan@gmail.com", ten: "Nguyễn Thị Lan", googleCapEmail: true });
    deps.taoPhuHuynh.mockResolvedValue(null);
    expect(await quyetDinhGoogle(HO_SO, deps)).toEqual({ ok: false });
  });
});

describe("[GG-04] hồ sơ Google thô", () => {
  it.each([
    ["email_verified=false", { ...HO_SO, email_verified: false }],
    ["email_verified là chuỗi", { ...HO_SO, email_verified: "true" }],
    ["thiếu email_verified", { sub: HO_SO.sub, email: HO_SO.email }],
    ["thiếu email", { ...HO_SO, email: undefined }],
    ["email hỏng", { ...HO_SO, email: "khong-phai-email" }],
    ["sub lạ", { ...HO_SO, sub: "abc" }],
    ["rỗng", null],
  ])("🔴 %s ⇒ từ chối TRƯỚC khi chạm DB", async (_t, tho) => {
    expect(await quyetDinhGoogle(tho, deps)).toEqual({ ok: false });
    expect(deps.timTheoGoogle).not.toHaveBeenCalled();
  });
  it("tên không hợp lệ ⇒ null (người dùng tự gõ), không chặn đăng nhập", () => {
    expect(docHoSoGoogle({ ...HO_SO, name: "<b>" })?.ten).toBeNull();
  });
});

describe("[GG-05] adapter bị khoá", () => {
  it("createUser / linkAccount ném; getUser luôn null; hàm khác giữ nguyên", async () => {
    const goc = { createUser: vi.fn(), linkAccount: vi.fn(), getUser: vi.fn(async () => ({ id: "x" })), getUserByAccount: vi.fn() };
    const a = khoaAdapterGoogle(goc);
    await expect(a.createUser()).rejects.toThrow();
    await expect(a.linkAccount()).rejects.toThrow();
    expect(await a.getUser()).toBeNull();
    expect(a.getUserByAccount).toBe(goc.getUserByAccount);
    expect(goc.createUser).not.toHaveBeenCalled();
  });
});
