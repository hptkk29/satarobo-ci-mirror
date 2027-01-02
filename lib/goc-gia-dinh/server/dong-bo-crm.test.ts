// [GD-CRM-S] Luồng `dongBoHoSoGiaDinhVaoCrm` (FA W6b) — DB giả, KHÔNG chạm DB thật.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const tx = {
    $executeRaw: vi.fn(async () => 1),
    lead: { findMany: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    student: { findMany: vi.fn() },
    leadActivity: { findFirst: vi.fn() },
    leadChild: { findMany: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  };
  return {
    tx,
    userFind: vi.fn(),
    rateLimit: vi.fn(),
    logLeadAudit: vi.fn(),
    recordLeadActivity: vi.fn(),
    ghiPh: vi.fn(),
    dongBoTuLead: vi.fn(),
    xetThuaKe: vi.fn(),
    auth: vi.fn(),
    muc: { nguoiLon: ["TU_VAN"] as string[], con: ["TU_VAN"] as string[] },
    sv: { khac: [] as unknown[], hocVien: [] as unknown[], cuaPh: [] as unknown[], leadNguon: [] as unknown[] },
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: { user: { findUnique: h.userFind }, lead: h.tx.lead, student: h.tx.student, $transaction: async (fn: (t: unknown) => unknown) => fn(h.tx) },
}));
vi.mock("@/lib/auth", () => ({ auth: h.auth }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: h.rateLimit }));
vi.mock("@/lib/audit/log", () => ({ logLeadAudit: h.logLeadAudit }));
vi.mock("@/lib/lead/activity-write", () => ({ recordLeadActivity: h.recordLeadActivity }));
vi.mock("@/lib/students/ghi-ho-so", () => ({
  SNAPSHOT_HO_SO: { name: true, leadId: true, leadChildId: true, parentName: true, address: true, ward: true, city: true },
  ghiHoSoTrongTx: h.ghiPh,
}));
vi.mock("@/lib/students/dong-bo-lead-db", () => ({ dongBoTuLead: h.dongBoTuLead }));
vi.mock("@/lib/disc/crm", () => ({ maLoiAnToan: () => "MA_LOI" }));
vi.mock("../dong-bo-crm-thuan", async (importOriginal) => {
  const goc = await importOriginal<typeof import("../dong-bo-crm-thuan")>();
  return {
    ...goc,
    get MUC_GHI_NGUOI_LON() {
      return h.muc.nguoiLon;
    },
    get MUC_GHI_CON() {
      return h.muc.con;
    },
  };
});
vi.mock("./ke-thua-bac", () => ({ xetThuaKeBac: h.xetThuaKe }));

import { dongBoHoSoGiaDinhVaoCrm } from "./dong-bo-crm";

const BAY_GIO = () => new Date("2026-12-03T03:00:00Z"); // năm VN 2026
const USER_OK = {
  role: "PARENT",
  isActive: true,
  deletedAt: null,
  accountStatus: "ACTIVE",
  mustChangePassword: false,
  phone: "84901234567",
  phoneVerifiedAt: new Date("2026-12-01T00:00:00Z"),
};
const LEAD_ROW = (id = "L1", o: Record<string, unknown> = {}) => ({ id, status: "MOI", createdAt: new Date("2026-11-01T00:00:00Z"), familyConsentStage: "TU_VAN", ...o });
const LEAD_TRUOC = { parentName: "Phụ huynh", phone: "84901234567", email: null, facebookUrl: null, parentGender: null, parentDob: null, city: null, ward: null, addressLine: null };
const NGUOI_LON = { hoTen: "Lê Thu An", diaChi: { soNha: "12 Nguyễn Huệ", phuong: "Hải Châu", thanhPho: "Đà Nẵng" } };
const goi = (extra: Record<string, unknown> = {}) => dongBoHoSoGiaDinhVaoCrm({ userId: "u1", nguoiLon: NGUOI_LON, ...extra } as never, BAY_GIO);

beforeEach(() => {
  vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  for (const f of [h.tx.lead.findMany, h.tx.lead.findFirst, h.tx.lead.update, h.tx.student.findMany, h.tx.leadActivity.findFirst, h.tx.leadChild.findMany, h.tx.leadChild.create, h.tx.leadChild.updateMany, h.tx.$executeRaw, h.userFind, h.rateLimit, h.logLeadAudit, h.recordLeadActivity, h.ghiPh, h.dongBoTuLead, h.xetThuaKe, h.auth]) f.mockReset();
  h.auth.mockResolvedValue({ user: { id: "u1" } });
  h.tx.$executeRaw.mockResolvedValue(1);
  h.rateLimit.mockResolvedValue({ success: true });
  h.userFind.mockResolvedValue({ ...USER_OK });
  h.tx.lead.findMany.mockResolvedValue([LEAD_ROW()]);
  h.tx.lead.findFirst.mockResolvedValue({ ...LEAD_TRUOC });
  h.tx.lead.update.mockResolvedValue({});
  h.muc.nguoiLon = ["TU_VAN"];
  h.muc.con = ["TU_VAN"];
  h.sv.khac = [];
  h.sv.hocVien = [];
  h.sv.cuaPh = [];
  h.sv.leadNguon = [];
  h.tx.student.findMany.mockImplementation(async (a: { select: Record<string, boolean> }) =>
    "parentName" in a.select ? h.sv.cuaPh : "leadId" in a.select ? h.sv.khac : h.sv.hocVien,
  );
  // `lead.findMany` có hai nơi gọi: ứng viên theo SĐT (`phone`) và bậc lead NGUỒN của học viên (`id: { in }` — F-W6-1).
  h.tx.lead.findMany.mockImplementation(async (a: { where: { id?: { in: string[] } } }) => (a.where.id?.in ? h.sv.leadNguon : [LEAD_ROW()]));
  h.tx.leadActivity.findFirst.mockResolvedValue(null);
  h.tx.leadChild.findMany.mockResolvedValue([]);
  h.tx.leadChild.create.mockResolvedValue({ id: "c-moi", createdAt: new Date() });
  h.tx.leadChild.updateMany.mockResolvedValue({ count: 1 });
  h.ghiPh.mockResolvedValue({ leadIds: [], studentIds: [] });
  h.dongBoTuLead.mockResolvedValue({ leadIds: [], studentIds: [] });
  h.xetThuaKe.mockResolvedValue({ kieu: "KHONG" });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const khongGhiLead = () => {
  expect(h.tx.lead.update).not.toHaveBeenCalled();
  expect(h.tx.leadChild.create).not.toHaveBeenCalled();
  expect(h.tx.leadChild.updateMany).not.toHaveBeenCalled();
  expect(h.dongBoTuLead).not.toHaveBeenCalled();
};

describe("[GD-CRM-S1] cổng đầu vào", () => {
  it("cờ V2 tắt ⇒ CO_TAT, không đọc gì", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    expect(await goi()).toEqual({ daDongBo: false, lyDo: "CO_TAT" });
    expect(h.userFind).not.toHaveBeenCalled();
    expect(h.rateLimit).not.toHaveBeenCalled();
  });
  it("ô lạ (điểm DISC, kết quả sức khỏe, studentId) ⇒ từ chối, không đọc DB", async () => {
    for (const extra of [{ diemDisc: { D: 3 } }, { ketQuaSucKhoe: { bmi: 20 } }, { leadId: "L1" }, { con: [{ khoa: "k", hoTen: "Bé", studentId: "s1" }] }]) {
      expect((await goi(extra)).lyDo).toBe("DAU_VAO_KHONG_HOP_LE");
    }
    expect(h.userFind).not.toHaveBeenCalled();
  });
  it("userId KHÔNG phải người đang đăng nhập (hoặc không có phiên) ⇒ KHONG_DUOC_PHEP, không đọc tài khoản/lead (chống IDOR từ bên gọi)", async () => {
    h.auth.mockResolvedValueOnce({ user: { id: "nguoi-khac" } });
    expect(await goi()).toEqual({ daDongBo: false, lyDo: "KHONG_DUOC_PHEP" });
    h.auth.mockResolvedValueOnce(null);
    expect((await goi()).lyDo).toBe("KHONG_DUOC_PHEP");
    h.auth.mockResolvedValueOnce({ user: {} });
    expect((await goi()).lyDo).toBe("KHONG_DUOC_PHEP");
    expect(h.userFind).not.toHaveBeenCalled();
    expect(h.rateLimit).not.toHaveBeenCalled();
    expect(h.tx.lead.findMany).not.toHaveBeenCalled();
    expect(h.ghiPh).not.toHaveBeenCalled();
  });
  it("vượt trần ⇒ QUA_TRAN; hạ tầng giới hạn LỖI ⇒ cũng không ghi (fail-closed)", async () => {
    h.rateLimit.mockResolvedValueOnce({ success: false });
    expect((await goi()).lyDo).toBe("QUA_TRAN");
    h.rateLimit.mockRejectedValueOnce(new Error("redis down"));
    expect((await goi()).lyDo).toBe("QUA_TRAN");
    expect(h.userFind).not.toHaveBeenCalled();
  });
  it.each([
    ["không tồn tại", null],
    ["vai khác PARENT", { ...USER_OK, role: "SALES_CSM" }],
    ["chưa đổi mật khẩu khởi tạo", { ...USER_OK, mustChangePassword: true }],
    ["đã xoá", { ...USER_OK, deletedAt: new Date() }],
    ["chưa kích hoạt", { ...USER_OK, accountStatus: "PENDING_ACTIVATION" }],
  ])("tài khoản %s ⇒ KHONG_DUOC_PHEP, không chạm lead/học viên", async (_t, u) => {
    h.userFind.mockResolvedValue(u);
    expect((await goi()).lyDo).toBe("KHONG_DUOC_PHEP");
    expect(h.tx.lead.findMany).not.toHaveBeenCalled();
    expect(h.ghiPh).not.toHaveBeenCalled();
  });
});

describe("[GD-CRM-S2] SĐT chưa xác minh KHÔNG hợp nhất", () => {
  it("phoneVerifiedAt = null ⇒ CHUA_XAC_MINH_SDT; không khớp lead, không ghi học viên", async () => {
    h.userFind.mockResolvedValue({ ...USER_OK, phoneVerifiedAt: null });
    expect(await goi()).toEqual({ daDongBo: false, lyDo: "CHUA_XAC_MINH_SDT" });
    expect(h.tx.lead.findMany).not.toHaveBeenCalled();
    expect(h.ghiPh).not.toHaveBeenCalled();
    khongGhiLead();
  });
  it("chỉ có email (chưa có SĐT) ⇒ CHUA_XAC_MINH_SDT (email không phải khoá hợp nhất)", async () => {
    h.userFind.mockResolvedValue({ ...USER_OK, phone: null, phoneVerifiedAt: null });
    expect((await goi()).lyDo).toBe("CHUA_XAC_MINH_SDT");
    expect(h.tx.lead.findMany).not.toHaveBeenCalled();
  });
  it("truy vấn lead dùng SĐT của TÀI KHOẢN (đọc lại từ DB), không dùng chữ nào từ đầu vào", async () => {
    await goi();
    const where = h.tx.lead.findMany.mock.calls[0]![0].where;
    expect(JSON.stringify(where.phone.in)).toContain("901234567");
    expect(h.userFind.mock.calls[0]![0].where).toEqual({ id: "u1" });
  });
});

describe("[GD-CRM-S3] không tạo lead, xung đột ⇒ không hợp nhất", () => {
  it("không có lead ⇒ KHONG_CO_HO_SO, không có đường tạo lead", async () => {
    h.tx.lead.findMany.mockResolvedValue([]);
    expect((await goi()).lyDo).toBe("KHONG_CO_HO_SO");
    khongGhiLead();
  });
  it("hai lead mở ⇒ XUNG_DOT: KHÔNG ghi gì vào DB (không NOTE, không lastActivityAt), không mở giao dịch, chỉ MỘT cảnh báo mã cố định", async () => {
    h.tx.lead.findMany.mockResolvedValue([LEAD_ROW("L2", { createdAt: new Date("2026-11-20T00:00:00Z") }), LEAD_ROW("L1")]);
    expect(await goi()).toEqual({ daDongBo: false, lyDo: "XUNG_DOT" });
    khongGhiLead();
    expect(h.recordLeadActivity).not.toHaveBeenCalled();
    expect(h.tx.leadActivity.findFirst).not.toHaveBeenCalled();
    expect(h.tx.$executeRaw).not.toHaveBeenCalled();
    expect((console.warn as unknown as { mock: { calls: unknown[][] } }).mock.calls).toEqual([["[goc-gia-dinh:dong-bo-crm] XUNG_DOT_LEAD"]]);
  });
  it("lead nối học viên của tài khoản KHÁC ⇒ XUNG_DOT", async () => {
    h.sv.khac = [{ leadId: "L1" }];
    expect((await goi()).lyDo).toBe("XUNG_DOT");
    khongGhiLead();
  });
  it("truy vấn «của tài khoản khác» loại học viên của chính mình và học viên không có chủ", async () => {
    await goi();
    const w = h.tx.student.findMany.mock.calls.map((c) => c[0]).find((a) => "leadId" in a.select && !("parentName" in a.select))!.where;
    expect(w.AND).toEqual([{ parentUserId: { not: null } }, { parentUserId: { not: "u1" } }]);
  });
  it("giữa chừng xuất hiện lead thứ hai (đua) ⇒ THAY_DOI_GIUA_CHUNG, không ghi", async () => {
    h.tx.lead.findMany.mockResolvedValueOnce([LEAD_ROW()]).mockResolvedValueOnce([LEAD_ROW(), LEAD_ROW("L9")]);
    expect((await goi()).lyDo).toBe("THAY_DOI_GIUA_CHUNG");
    khongGhiLead();
  });
  it("giữa chừng bậc đồng ý đổi ⇒ THAY_DOI_GIUA_CHUNG", async () => {
    h.tx.lead.findMany.mockResolvedValueOnce([LEAD_ROW()]).mockResolvedValueOnce([LEAD_ROW("L1", { familyConsentStage: "TAI_LIEU" })]);
    expect((await goi()).lyDo).toBe("THAY_DOI_GIUA_CHUNG");
    khongGhiLead();
  });
});

describe("[GD-CRM-S4] mục đích: không tự nâng quyền", () => {
  it.each(["TAI_LIEU", "NHAN_TIN"])("lead bậc %s ⇒ CHUA_DONG_Y_MUC_DICH, 0 ghi (kể cả LeadChild)", async (bac) => {
    h.tx.lead.findMany.mockResolvedValue([LEAD_ROW("L1", { familyConsentStage: bac })]);
    expect((await goi({ con: [{ khoa: "k", hoTen: "Bé An", namSinh: 2018, lop: "2" }] })).lyDo).toBe("CHUA_DONG_Y_MUC_DICH");
    khongGhiLead();
  });
  it("bậc NULL + hồ sơ khác cùng số đang giữ mức chưa đồng ý (GIU) ⇒ KHÔNG ghi", async () => {
    h.tx.lead.findMany.mockResolvedValue([LEAD_ROW("L1", { familyConsentStage: null })]);
    h.xetThuaKe.mockResolvedValue({ kieu: "GIU", bac: "TAI_LIEU", tuLeadId: "X" });
    expect((await goi()).lyDo).toBe("CHUA_DONG_Y_MUC_DICH");
    khongGhiLead();
  });
  it("bậc NULL + không bị giữ ⇒ được ghi; xetThuaKeBac nhận SĐT TÀI KHOẢN và loại chính lead đó", async () => {
    h.tx.lead.findMany.mockResolvedValue([LEAD_ROW("L1", { familyConsentStage: null })]);
    expect((await goi()).lyDo).toBe("OK");
    expect(h.xetThuaKe).toHaveBeenCalledWith("84901234567", null, "L1");
  });
  it("Owner mở RIÊNG người lớn cho bậc TAI_LIEU ⇒ ghi họ tên/địa chỉ nhưng KHÔNG tạo/điền con (dữ liệu trẻ em vẫn chặt)", async () => {
    h.muc.nguoiLon = ["TU_VAN", "TAI_LIEU"];
    h.tx.lead.findMany.mockResolvedValue([LEAD_ROW("L1", { familyConsentStage: "TAI_LIEU" })]);
    expect((await goi({ con: [{ khoa: "k", hoTen: "Bé An", namSinh: 2018, lop: "2" }] })).lyDo).toBe("OK");
    expect(h.tx.lead.update).toHaveBeenCalledTimes(1);
    expect(Object.keys(h.tx.lead.update.mock.calls[0]![0].data).sort()).toEqual(["addressLine", "city", "parentName", "ward"]);
    expect(h.tx.leadChild.findMany).not.toHaveBeenCalled();
    expect(h.tx.leadChild.create).not.toHaveBeenCalled();
    expect(h.tx.leadChild.updateMany).not.toHaveBeenCalled();
  });
  it("mở RIÊNG con cho bậc TAI_LIEU ⇒ ghi con nhưng KHÔNG ghi họ tên/địa chỉ người lớn", async () => {
    h.muc.con = ["TU_VAN", "TAI_LIEU"];
    h.tx.lead.findMany.mockResolvedValue([LEAD_ROW("L1", { familyConsentStage: "TAI_LIEU" })]);
    expect((await goi({ con: [{ khoa: "k", hoTen: "Bé An", namSinh: 2018, lop: "2" }] })).lyDo).toBe("OK");
    expect(h.tx.lead.update).not.toHaveBeenCalled();
    expect(h.dongBoTuLead).not.toHaveBeenCalled();
    expect(h.tx.leadChild.create).toHaveBeenCalledTimes(1);
  });
  it("lead TU_VAN: mọi `data` ghi vào Lead chỉ gồm cột trong danh sách trắng — KHÔNG có cột đồng ý/phân công/trạng thái", async () => {
    expect((await goi()).lyDo).toBe("OK");
    expect(h.tx.lead.update).toHaveBeenCalledTimes(1);
    const data = h.tx.lead.update.mock.calls[0]![0].data as Record<string, unknown>;
    expect(Object.keys(data).sort()).toEqual(["addressLine", "city", "parentName", "ward"]);
    for (const cam of ["familyConsentStage", "familyConsultConsentAt", "familyGifts", "consentMarketing", "status", "assignedToId", "centerId", "phone", "email"]) {
      expect(data).not.toHaveProperty(cam);
    }
    expect(h.dongBoTuLead).toHaveBeenCalledTimes(1);
    expect(h.recordLeadActivity).not.toHaveBeenCalled();
  });
});

describe("[GD-CRM-S5] ghi người lớn: chỉ ô đổi thật, idempotent", () => {
  it("lần hai cùng dữ liệu (lead đã mang đúng giá trị) ⇒ 0 ghi, 0 audit", async () => {
    h.tx.lead.findFirst.mockResolvedValue({ ...LEAD_TRUOC, parentName: "Lê Thu An", addressLine: "12 Nguyễn Huệ", ward: "Hải Châu", city: "Đà Nẵng" });
    expect((await goi()).lyDo).toBe("OK");
    khongGhiLead();
    expect(h.logLeadAudit).not.toHaveBeenCalled();
  });
  it("ô trắng ở đầu vào không xoá hồ sơ", async () => {
    h.tx.lead.findFirst.mockResolvedValue({ ...LEAD_TRUOC, parentName: "Tên cũ", addressLine: "Địa chỉ cũ" });
    await dongBoHoSoGiaDinhVaoCrm({ userId: "u1", nguoiLon: { hoTen: "  ", diaChi: { soNha: "", phuong: null } } }, BAY_GIO);
    khongGhiLead();
  });
  it("chỉ ô đổi đi vào data; audit ghi đúng tên cột + lý do cố định", async () => {
    h.tx.lead.findFirst.mockResolvedValue({ ...LEAD_TRUOC, parentName: "Lê Thu An", city: "Đà Nẵng" });
    await goi();
    const data = h.tx.lead.update.mock.calls[0]![0].data;
    expect(Object.keys(data).sort()).toEqual(["addressLine", "ward"]);
    expect(h.logLeadAudit.mock.calls[0]![0]).toMatchObject({ leadId: "L1", changedFields: expect.arrayContaining(["addressLine", "ward"]) });
  });
});

describe("[GD-CRM-S6] nhánh học viên chính thức (F-W6-1: dội sang lead NGUỒN chỉ khi bậc được phép)", () => {
  const HV = (id: string, o: Record<string, unknown> = {}) => ({ id, name: "Bé", leadId: "LN", leadChildId: null, parentName: "Tên cũ", address: null, ward: null, city: null, ...o });
  const HV_DA_DONG_BO = { parentName: "Lê Thu An", address: "12 Nguyễn Huệ", ward: "Hải Châu", city: "Đà Nẵng" };
  const NGUON = (bac: string | null) => [{ id: "LN", familyConsentStage: bac }];
  it("lead nguồn TƯ VẤN ⇒ gọi `ghiHoSoTrongTx` cho học viên đang khác (hợp đồng CRM-02), data chỉ 4 ô PH, KHÔNG parentPhone", async () => {
    h.sv.cuaPh = [HV("s1")];
    h.sv.leadNguon = NGUON("TU_VAN");
    await goi();
    expect(h.ghiPh).toHaveBeenCalledTimes(1);
    const a = h.ghiPh.mock.calls[0]![0];
    expect(a.studentId).toBe("s1");
    expect(Object.keys(a.data).sort()).toEqual(["address", "city", "parentName", "ward"]);
    expect(a.data).not.toHaveProperty("parentPhone");
    expect(a.truoc).not.toHaveProperty("id");
  });
  it.each(["TAI_LIEU", "NHAN_TIN", null])("F-W6-1: lead nguồn bậc %s ⇒ KHÔNG ghi học viên, KHÔNG dội sang lead (Owner #4: chỉ lead TƯ VẤN)", async (bac) => {
    h.sv.cuaPh = [HV("s1")];
    h.sv.leadNguon = NGUON(bac);
    await goi();
    expect(h.ghiPh).not.toHaveBeenCalled();
  });
  it("F-W6-1: lead nguồn KHÔNG đọc được (bị xoá cứng) ⇒ cũng không ghi (chặt)", async () => {
    h.sv.cuaPh = [HV("s1")];
    h.sv.leadNguon = [];
    await goi();
    expect(h.ghiPh).not.toHaveBeenCalled();
  });
  it("học viên KHÔNG có lead nguồn ⇒ được ghi (không có gì để dội sang CRM) và không đọc bậc lead", async () => {
    h.sv.cuaPh = [HV("s1", { leadId: null })];
    await goi();
    expect(h.ghiPh).toHaveBeenCalledTimes(1);
    expect(h.tx.lead.findMany.mock.calls.some((c) => (c[0] as { where: { id?: unknown } }).where.id !== undefined)).toBe(false);
  });
  it("hai học viên: một lead nguồn TƯ VẤN, một TÀI LIỆU ⇒ chỉ ghi em có lead TƯ VẤN", async () => {
    h.sv.cuaPh = [HV("s1", { leadId: "LA" }), HV("s2", { leadId: "LB" })];
    h.sv.leadNguon = [{ id: "LA", familyConsentStage: "TU_VAN" }, { id: "LB", familyConsentStage: "TAI_LIEU" }];
    await goi();
    expect(h.ghiPh.mock.calls.map((c) => c[0].studentId)).toEqual(["s1"]);
  });
  it("học viên ĐÃ mang đúng giá trị ⇒ KHÔNG gọi lõi (lõi luôn update + audit dù không đổi) — lưu lại nhiều lần không sinh ghi rỗng", async () => {
    h.sv.cuaPh = [HV("s1", HV_DA_DONG_BO), HV("s2", HV_DA_DONG_BO)];
    h.sv.leadNguon = NGUON("TU_VAN");
    await goi();
    expect(h.ghiPh).not.toHaveBeenCalled();
  });
  it("chỉ MỘT trong hai học viên còn khác ⇒ gọi lõi đúng một lần cho em đó", async () => {
    h.sv.cuaPh = [HV("s1", HV_DA_DONG_BO), HV("s2")];
    h.sv.leadNguon = NGUON("TU_VAN");
    await goi();
    expect(h.ghiPh.mock.calls.map((c) => c[0].studentId)).toEqual(["s2"]);
  });
  it("tài khoản chưa có học viên ⇒ không gọi lõi", async () => {
    await goi();
    expect(h.ghiPh).not.toHaveBeenCalled();
  });
  it("SĐT chưa xác minh ⇒ nhánh học viên cũng KHÔNG chạy (chặt hơn thiết kế)", async () => {
    h.userFind.mockResolvedValue({ ...USER_OK, phoneVerifiedAt: null });
    h.sv.cuaPh = [HV("s1")];
    h.sv.leadNguon = NGUON("TU_VAN");
    await goi();
    expect(h.ghiPh).not.toHaveBeenCalled();
  });
  it("không có ô người lớn ⇒ không gọi nhánh học viên", async () => {
    await dongBoHoSoGiaDinhVaoCrm({ userId: "u1", con: [{ khoa: "k", hoTen: "Bé An", namSinh: 2018, lop: "2" }] }, BAY_GIO);
    expect(h.ghiPh).not.toHaveBeenCalled();
  });
});

describe("[GD-CRM-S7] con → LeadChild", () => {
  const be = { khoa: "k1", hoTen: "Nguyễn Bảo Châu", namSinh: 2018, lop: "2" };
  const dong = (o: Record<string, unknown> = {}) => ({ id: "c1", fullName: "Nguyễn Bảo Châu", ageYears: null, gradeLevel: null, createdAt: new Date("2026-11-01T00:00:00Z"), sourceStudents: [], ...o });

  it("con mới ⇒ tạo đúng một dòng: tên, tuổi, lớp theo nhãn phiếu, KHÔNG ngày sinh, KHÔNG khoá học", async () => {
    await goi({ con: [be] });
    expect(h.tx.leadChild.create).toHaveBeenCalledTimes(1);
    const d = h.tx.leadChild.create.mock.calls[0]![0].data;
    expect(d).toMatchObject({ leadId: "L1", fullName: "Nguyễn Bảo Châu", ageYears: 8, gradeLevel: "Lớp 2" });
    for (const cam of ["dob", "interestedCourseId", "status", "gender", "schoolName"]) expect(d).not.toHaveProperty(cam);
  });
  it("khai hai lần cùng một con trong một lượt (khác hoa/dấu) ⇒ chỉ MỘT dòng", async () => {
    await goi({ con: [be, { ...be, khoa: "k2", hoTen: "nguyen bao chau" }] });
    expect(h.tx.leadChild.create).toHaveBeenCalledTimes(1);
  });
  it("gọi lần hai (con đã có, đã đủ ô) ⇒ 0 ghi, không audit con", async () => {
    h.tx.leadChild.findMany.mockResolvedValue([dong({ ageYears: 8, gradeLevel: "Lớp 2" })]);
    await goi({ con: [be] });
    expect(h.tx.leadChild.create).not.toHaveBeenCalled();
    expect(h.tx.leadChild.updateMany).not.toHaveBeenCalled();
  });
  it("con có sẵn thiếu ô ⇒ chỉ điền ô trống bằng updateMany có điều kiện «còn trống»; không đổi tên", async () => {
    h.tx.leadChild.findMany.mockResolvedValue([dong({ fullName: "NGUYEN BAO CHAU" })]);
    await goi({ con: [be] });
    expect(h.tx.leadChild.create).not.toHaveBeenCalled();
    const goiUpdate = h.tx.leadChild.updateMany.mock.calls.map((c) => c[0]);
    expect(goiUpdate).toHaveLength(2);
    expect(goiUpdate[0]).toEqual({ where: { id: "c1", ageYears: null }, data: { ageYears: 8 } });
    expect(goiUpdate[1].where).toMatchObject({ id: "c1" });
    for (const u of goiUpdate) expect(u.data).not.toHaveProperty("fullName");
  });
  it("anh chị em khác tên ⇒ hai dòng", async () => {
    await goi({ con: [be, { khoa: "k2", hoTen: "Nguyễn Bảo Minh", namSinh: 2020, lop: "mam-non" }] });
    expect(h.tx.leadChild.create).toHaveBeenCalledTimes(2);
    expect(h.tx.leadChild.create.mock.calls[1]![0].data.gradeLevel).toBe("Mầm non");
  });
  it("con đã nối học viên (học viên là chủ) ⇒ không đụng", async () => {
    h.tx.leadChild.findMany.mockResolvedValue([dong({ sourceStudents: [{ id: "s1" }] })]);
    await goi({ con: [be] });
    expect(h.tx.leadChild.create).not.toHaveBeenCalled();
    expect(h.tx.leadChild.updateMany).not.toHaveBeenCalled();
  });
  it("con trùng tên học viên chính thức của tài khoản ⇒ không tạo bản «tiềm năng»", async () => {
    h.sv.hocVien = [{ name: "Nguyễn Bảo Châu" }];
    await goi({ con: [be] });
    expect(h.tx.leadChild.create).not.toHaveBeenCalled();
  });
  it("cùng tên nhưng năm sinh mâu thuẫn ⇒ không tạo, không gộp, KHÔNG ghi NOTE; chỉ một cảnh báo mã cố định", async () => {
    h.tx.leadChild.findMany.mockResolvedValue([dong({ ageYears: 14 })]);
    await goi({ con: [be] });
    expect(h.tx.leadChild.create).not.toHaveBeenCalled();
    expect(h.tx.leadChild.updateMany).not.toHaveBeenCalled();
    expect(h.recordLeadActivity).not.toHaveBeenCalled();
    expect(h.tx.leadActivity.findFirst).not.toHaveBeenCalled();
    expect((console.warn as unknown as { mock: { calls: unknown[][] } }).mock.calls).toEqual([["[goc-gia-dinh:dong-bo-crm] XUNG_DOT_CON"]]);
  });
  it("đủ 8 con trên phiếu ⇒ không tạo thêm", async () => {
    h.tx.leadChild.findMany.mockResolvedValue(Array.from({ length: 8 }, (_, i) => dong({ id: `c${i}`, fullName: `Bé số ${i}` })));
    await goi({ con: [be] });
    expect(h.tx.leadChild.create).not.toHaveBeenCalled();
  });
  it("audit về con CHỈ có số đếm — không có tên con", async () => {
    await goi({ con: [be], nguoiLon: undefined });
    const tatCa = JSON.stringify(h.logLeadAudit.mock.calls);
    expect(tatCa).toContain("leadChild");
    expect(tatCa).not.toMatch(/Bảo Châu/);
  });
  it("mọi ghi vào CRM không chứa dữ liệu ngoài danh mục (không điểm DISC/sức khỏe/ghi chú riêng)", async () => {
    await goi({ con: [be] });
    const ghi = JSON.stringify([h.tx.lead.update.mock.calls, h.tx.leadChild.create.mock.calls, h.logLeadAudit.mock.calls]);
    expect(ghi).not.toMatch(/disc|suc-khoe|sucKhoe|bmi|diem/i);
  });
});

describe("[GD-CRM-S8] lỗi không lộ PII, không ném ra UI", () => {
  it("lỗi DB mang giá trị cột ⇒ trả LOI; console chỉ có MÃ", async () => {
    h.tx.lead.update.mockRejectedValue(Object.assign(new Error("Unique failed on phone=84901234567 name=Lê Thu An"), { code: "P2002" }));
    expect(await goi()).toEqual({ daDongBo: false, lyDo: "LOI" });
    const log = JSON.stringify((console.error as unknown as { mock: { calls: unknown[] } }).mock.calls);
    expect(log).toContain("MA_LOI");
    expect(log).not.toMatch(/901234567|Lê Thu An|Unique failed/);
  });
  it("lỗi khi đọc tài khoản ⇒ LOI, không ném", async () => {
    h.userFind.mockRejectedValue(new Error("db"));
    await expect(goi()).resolves.toEqual({ daDongBo: false, lyDo: "LOI" });
  });
});

describe("[GD-CRM-S9] lưới văn bản: tệp không có đường nguy hiểm", () => {
  const ma = readFileSync(resolve(process.cwd(), "lib/goc-gia-dinh/server/dong-bo-crm.ts"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/[^\n]*/g, "$1");
  const dem = (re: RegExp) => (ma.match(new RegExp(re.source, "g")) ?? []).length;

  it("không tạo/xoá lead; đúng MỘT chỗ `lead.update`; không đổi/xoá LeadChild ngoài `updateMany` điền ô trống", () => {
    expect(dem(/\.lead\.(create|createMany|delete|deleteMany|updateMany|upsert)\(/)).toBe(0);
    expect(dem(/\.lead\.update\(/)).toBe(1);
    expect(dem(/\.leadChild\.(delete|deleteMany|update|upsert|createMany)\(/)).toBe(0);
  });
  it("không đọc/ghi bảng DISC hay sức khỏe; không tracking", () => {
    expect(dem(/\.disc[A-Z]\w*\./)).toBe(0);
    expect(dem(/sucKhoe|suc-khoe|lib\/tracking|capi|ga4/i)).toBe(0);
  });
  it("không có cột đồng ý/phân công làm khoá ghi", () => {
    expect(dem(/(familyConsentStage|familyConsultConsentAt|familyGifts|consentMarketing|assignedToId)\s*:\s*(?!true\b)\S/)).toBe(0);
  });
  it("lỗi chỉ ghi qua maLoiAnToan; không console.log dữ liệu; console.warn đúng MỘT chỗ với mã cố định", () => {
    expect(dem(/console\.(log|info|debug)/)).toBe(0);
    expect(dem(/console\.error\(/)).toBe(1);
    expect(dem(/console\.warn\(/)).toBe(1);
    expect(dem(/console\.warn\(`\[goc-gia-dinh:dong-bo-crm\] XUNG_DOT_\$\{loai\}`\)/)).toBe(1);
  });
  it("KHÔNG ghi nhật ký hoạt động lead — XUNG_DOT không làm mới lastActivityAt", () => {
    expect(dem(/recordLeadActivity|\.leadActivity\.|lastActivityAt|firstContactAt/)).toBe(0);
  });
});
