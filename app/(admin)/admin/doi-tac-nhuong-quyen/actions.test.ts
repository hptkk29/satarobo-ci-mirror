// @vitest-environment node
// [NQXL] Xử lý hồ sơ đối tác: quyền ở đầu mọi action, luật chuyển giai đoạn, chống ghi đè đồng thời, giao người hợp lệ, giấy tờ (CHỈ franchise:docs — người được giao KHÔNG còn ngoại lệ, hotfix 17/12/2026; kho riêng tư).
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  session: { user: { id: "u1", name: "Sale HO" } } as { user: { id: string; name: string } } | null,
  quyen: new Set<string>(),
  hs: { stage: "MOI", assignedToId: null as string | null } as { stage: string; assignedToId: string | null } | null,
  updateManyCount: 1,
  updateMany: vi.fn(),
  update: vi.fn(),
  logCreate: vi.fn(),
  docCreate: vi.fn(),
  docFind: vi.fn(),
  docUpdate: vi.fn(),
  userFind: vi.fn(),
  nguoi: [] as string[],
  kho: true,
  xacMinh: { ok: true, co: 1234 } as { ok: true; co: number } | { ok: false; thongDiep: string },
  kyLen: vi.fn(async (..._a: unknown[]) => "https://r2.example/put"),
  audit: vi.fn(),
}));

vi.mock("@/lib/auth/live-session", () => ({ requireLiveSession: async () => m.session }));
vi.mock("@/lib/auth/actor", () => ({ resolveActor: async () => ({ id: "u1" }) }));
vi.mock("@/lib/auth/check-permission", () => ({
  assertPermission: async (a: string) => {
    if (!m.quyen.has(a)) throw new Error(`thiếu ${a}`);
  },
  checkPermission: async (a: string) => m.quyen.has(a),
}));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: (x: unknown) => (m.audit(x), Promise.resolve()) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/ai-lead/dich-vu/thong-bao", () => ({ nguoiCoQuyen: async () => m.nguoi }));
vi.mock("@/lib/doi-tac-nhuong-quyen/kho-tep", () => ({
  khoDoiTacDaCauHinh: () => m.kho,
  kyUrlTaiLenDoiTac: m.kyLen,
  xacMinhTepDoiTac: async () => m.xacMinh,
}));
vi.mock("@/lib/db-scope", () => {
  const tx = {
    franchiseProspect: {
      findFirst: async () => m.hs,
      updateMany: async (a: unknown) => (m.updateMany(a), { count: m.updateManyCount }),
      update: async (a: unknown) => m.update(a),
    },
    franchiseProspectLog: { create: async (a: unknown) => m.logCreate(a) },
    franchiseDocument: { create: async (a: unknown) => (m.docCreate(a), { id: "tep1" }), findFirst: async (a: unknown) => m.docFind(a), update: async (a: unknown) => m.docUpdate(a) },
    user: { findFirst: async (a: unknown) => m.userFind(a) },
  };
  return { scopedDb: () => ({ ...tx, $transaction: async (f: (t: typeof tx) => unknown) => f(tx) }) };
});

import { doiGiaiDoanAction, ghiChuAction, giaoNguoiAction, xacNhanTaiLenTepAction, xinTaiLenTepAction, xoaTepAction } from "./actions";

const ID = "ckx1234567890abcdefghij";
const KHOA = `doi-tac-nhuong-quyen/${ID}/0123456789abcdef0123456789abcdef.pdf`;

beforeEach(() => {
  m.session = { user: { id: "u1", name: "Sale HO" } };
  m.quyen = new Set(["franchise:view", "franchise:edit"]);
  m.hs = { stage: "MOI", assignedToId: null };
  m.updateManyCount = 1;
  m.nguoi = ["u2"];
  m.kho = true;
  m.xacMinh = { ok: true, co: 1234 };
  for (const f of [m.updateMany, m.update, m.logCreate, m.docCreate, m.docFind, m.docUpdate, m.userFind, m.kyLen, m.audit]) f.mockClear();
  m.userFind.mockResolvedValue({ name: "Người B", email: null });
  m.docFind.mockResolvedValue({ tenTep: "hd.pdf" });
});

describe("[NQXL-01] đổi giai đoạn", () => {
  it("[NQXL-01a] hợp lệ ⇒ cập nhật CÓ ĐIỀU KIỆN theo giai đoạn đang thấy + dòng lịch sử (từ → đến) + audit", async () => {
    expect(await doiGiaiDoanAction({ id: ID, den: "XAC_MINH" })).toEqual({ ok: true });
    expect(m.updateMany.mock.calls[0]![0]).toMatchObject({ where: { id: ID, stage: "MOI", deletedAt: null }, data: { stage: "XAC_MINH", lyDoTuChoi: null } });
    expect(m.logCreate.mock.calls[0]![0].data).toMatchObject({ loai: "DOI_GIAI_DOAN", tuGiaiDoan: "MOI", denGiaiDoan: "XAC_MINH", actorId: "u1" });
    expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({ entityType: "FranchiseProspect", action: "franchise.stage-changed" }));
  });
  it("[NQXL-01b] nhảy cóc / đã ký ⇒ từ chối, không ghi", async () => {
    expect((await doiGiaiDoanAction({ id: ID, den: "DA_KY" })).ok).toBe(false);
    m.hs = { stage: "DA_KY", assignedToId: null };
    expect((await doiGiaiDoanAction({ id: ID, den: "TU_CHOI", lyDo: "Đổi ý rồi" })).ok).toBe(false);
    expect(m.updateMany).not.toHaveBeenCalled();
    expect(m.logCreate).not.toHaveBeenCalled();
  });
  it("[NQXL-01c] từ chối thiếu lý do ⇒ từ chối; có lý do ⇒ lưu lý do vào hồ sơ + lịch sử", async () => {
    expect((await doiGiaiDoanAction({ id: ID, den: "TU_CHOI" })).ok).toBe(false);
    expect(await doiGiaiDoanAction({ id: ID, den: "TU_CHOI", lyDo: "Không đủ vốn" })).toEqual({ ok: true });
    expect(m.updateMany.mock.calls[0]![0].data).toMatchObject({ stage: "TU_CHOI", lyDoTuChoi: "Không đủ vốn" });
    expect(m.logCreate.mock.calls[0]![0].data.noiDung).toBe("Không đủ vốn");
  });
  it("[NQXL-01d] người khác vừa đổi (updateMany 0 dòng) ⇒ từ chối bằng throw — lịch sử KHÔNG được ghi", async () => {
    m.updateManyCount = 0;
    expect(await doiGiaiDoanAction({ id: ID, den: "XAC_MINH" })).toEqual({ ok: false, error: expect.stringContaining("vừa được người khác") });
    expect(m.logCreate).not.toHaveBeenCalled();
  });
  it("[NQXL-01e] chỉ có franchise:view / chưa đăng nhập ⇒ từ chối trước mọi đọc ghi", async () => {
    m.quyen = new Set(["franchise:view"]);
    expect((await doiGiaiDoanAction({ id: ID, den: "XAC_MINH" })).ok).toBe(false);
    expect((await ghiChuAction({ id: ID, noiDung: "x" })).ok).toBe(false);
    expect((await giaoNguoiAction({ id: ID, nguoiId: "u2" })).ok).toBe(false);
    m.session = null;
    m.quyen = new Set(["franchise:edit"]);
    expect((await doiGiaiDoanAction({ id: ID, den: "XAC_MINH" })).ok).toBe(false);
    expect(m.updateMany).not.toHaveBeenCalled();
  });
});

describe("[NQXL-02] giao người, ghi chú", () => {
  it("[NQXL-02a] chỉ giao cho người CÓ franchise:edit; ghi tên chụp lại + lịch sử", async () => {
    expect((await giaoNguoiAction({ id: ID, nguoiId: "u9" })).ok).toBe(false);
    expect(await giaoNguoiAction({ id: ID, nguoiId: "u2" })).toEqual({ ok: true });
    expect(m.update.mock.calls[0]![0]).toMatchObject({ data: { assignedToId: "u2", assignedToName: "Người B" } });
    expect(m.logCreate.mock.calls[0]![0].data).toMatchObject({ loai: "GIAO", noiDung: "Giao cho Người B" });
  });
  it("[NQXL-02b] hồ sơ đã đóng ⇒ không giao", async () => {
    m.hs = { stage: "TU_CHOI", assignedToId: null };
    expect((await giaoNguoiAction({ id: ID, nguoiId: "u2" })).ok).toBe(false);
  });
  it("[NQXL-02c] ghi chú vào dòng thời gian; audit KHÔNG chép nội dung", async () => {
    expect(await ghiChuAction({ id: ID, noiDung: "Đã gọi, hẹn gặp thứ 5" })).toEqual({ ok: true });
    expect(m.logCreate.mock.calls[0]![0].data).toMatchObject({ loai: "GHI_CHU", noiDung: "Đã gọi, hẹn gặp thứ 5" });
    expect(JSON.stringify(m.audit.mock.calls)).not.toContain("hẹn gặp");
  });
});

describe("[NQXL-03] giấy tờ", () => {
  const xin = { id: ID, tenTep: "hd.pdf", loai: "pdf", kichThuoc: 1000 };
  it("[NQXL-03a] Sale HO KHÔNG được giao, không có franchise:docs ⇒ không xin / xác nhận / gỡ được", async () => {
    m.hs = { stage: "MOI", assignedToId: "u2" };
    expect((await xinTaiLenTepAction(xin)).ok).toBe(false);
    expect((await xacNhanTaiLenTepAction({ id: ID, khoa: KHOA, tenTep: "hd.pdf", loai: "pdf" })).ok).toBe(false);
    expect((await xoaTepAction({ id: ID, tepId: "t1" })).ok).toBe(false);
    expect(m.kyLen).not.toHaveBeenCalled();
  });
  it("[NQXL-03b] người ĐƯỢC GIAO (kể cả tự giao) nhưng THIẾU franchise:docs ⇒ không xin / xác nhận / gỡ được; có docs ⇒ xin URL ký đúng hồ sơ", async () => {
    m.hs = { stage: "MOI", assignedToId: "u1" };
    expect((await xinTaiLenTepAction(xin)).ok).toBe(false);
    expect((await xacNhanTaiLenTepAction({ id: ID, khoa: KHOA, tenTep: "hd.pdf", loai: "pdf" })).ok).toBe(false);
    expect((await xoaTepAction({ id: ID, tepId: "t1" })).ok).toBe(false);
    expect(m.kyLen).not.toHaveBeenCalled();
    expect(m.docCreate).not.toHaveBeenCalled();
    m.quyen.add("franchise:docs");
    const r = await xinTaiLenTepAction(xin);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.khoa).toMatch(new RegExp(`^doi-tac-nhuong-quyen/${ID}/[a-f0-9]{32}\\.pdf$`));
  });
  it("[NQXL-03c] kho CHƯA cấu hình ⇒ báo «chưa cấu hình», không ký URL (không lùi bucket công khai)", async () => {
    m.quyen.add("franchise:docs");
    m.kho = false;
    const r = await xinTaiLenTepAction(xin);
    expect(r).toEqual({ ok: false, error: expect.stringContaining("chưa cấu hình") });
    expect(m.kyLen).not.toHaveBeenCalled();
  });
  it("[NQXL-03d] xác nhận: khoá của HỒ SƠ KHÁC / sai đuôi ⇒ từ chối; tệp sai vân tay ⇒ từ chối; hợp lệ ⇒ ghi giấy tờ + lịch sử", async () => {
    m.quyen.add("franchise:docs");
    const khac = KHOA.replace(ID, "ckxkhackhackhackhackhac1");
    expect((await xacNhanTaiLenTepAction({ id: ID, khoa: khac, tenTep: "a.pdf", loai: "pdf" })).ok).toBe(false);
    expect((await xacNhanTaiLenTepAction({ id: ID, khoa: KHOA, tenTep: "a.png", loai: "png" })).ok).toBe(false);
    m.xacMinh = { ok: false, thongDiep: "Nội dung tệp không đúng loại đã khai" };
    expect((await xacNhanTaiLenTepAction({ id: ID, khoa: KHOA, tenTep: "a.pdf", loai: "pdf" })).ok).toBe(false);
    expect(m.docCreate).not.toHaveBeenCalled();
    m.xacMinh = { ok: true, co: 1234 };
    expect(await xacNhanTaiLenTepAction({ id: ID, khoa: KHOA, tenTep: "../../hd.pdf", loai: "pdf" })).toEqual({ ok: true });
    expect(m.docCreate.mock.calls[0]![0].data).toMatchObject({ prospectId: ID, khoaTep: KHOA, tenTep: "hd.pdf", kichThuoc: 1234 });
    expect(m.logCreate.mock.calls[0]![0].data).toMatchObject({ loai: "TAI_LEN_TEP" });
  });
  it("[NQXL-03e] gỡ = xoá MỀM + lịch sử", async () => {
    m.quyen.add("franchise:docs");
    expect(await xoaTepAction({ id: ID, tepId: "t1" })).toEqual({ ok: true });
    expect(m.docUpdate.mock.calls[0]![0]).toMatchObject({ where: { id: "t1" }, data: { deletedAt: expect.any(Date) } });
    expect(m.logCreate.mock.calls[0]![0].data).toMatchObject({ loai: "XOA_TEP" });
  });
});
