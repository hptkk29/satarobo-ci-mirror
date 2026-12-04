// @vitest-environment node
/**
 * [FA-W5-GD-ACT] `luuHoSoGiaDinhAction` — bước 2 onboarding PH (dữ liệu giả; mock `@/lib/auth`, `@/lib/db`).
 *  • Cờ V2 TẮT ⇒ từ chối trước khi chạm phiên/DB/CRM (y như chưa có tính năng).
 *  • Cổng: chưa đăng nhập / không PARENT / còn buộc đổi mật khẩu / chế độ học sinh / rate-limit ⇒ KHÔNG phép ghi nào, KHÔNG đồng bộ CRM.
 *  • Đầu vào: > 7 con, ô lạ (`userId`…), id thành viên của NGƯỜI KHÁC, học viên không phải của mình ⇒ từ chối TRƯỚC phép ghi đầu tiên.
 *  • Không tạo Student/Lead/LeadChild/Order/consent: `db` chỉ có `user.update` + `student.findMany`; chạm model khác ⇒ test đỏ.
 *  • Đồng bộ CRM gọi SAU các phép ghi, với userId từ PHIÊN; CRM ném cũng không làm hỏng việc lưu.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  const nhatKy: string[] = [];
  const cham = new Set<string>();
  return {
    nhatKy,
    cham,
    co: { bat: true },
    auth: vi.fn(),
    phaiDoi: vi.fn(async (_u: string) => false),
    hocSinh: vi.fn(async () => false),
    rateLimit: vi.fn(async (_a: unknown) => ({ success: true })),
    docSo: vi.fn(),
    taoSo: vi.fn(async (..._a: unknown[]) => {
      nhatKy.push("taoSo");
      return { ok: true, giaDinhId: "g1", soGoiY: 0 };
    }),
    luuThanhVien: vi.fn(async (..._a: unknown[]) => {
      nhatKy.push("luuThanhVien");
      return { ok: true, id: "tv", moi: true };
    }),
    userUpdate: vi.fn(async (..._a: unknown[]) => {
      nhatKy.push("user.update");
      return {};
    }),
    studentFindMany: vi.fn(async (_a: unknown) => [] as { id: string }[]),
    dongBo: vi.fn(async (_i: unknown) => {
      nhatKy.push("dongBoCrm");
      return { daDongBo: true, lyDo: "OK" };
    }),
    audit: vi.fn(async (_a: unknown) => {
      nhatKy.push("audit");
    }),
    revalidate: vi.fn(),
    congPin: vi.fn(async (..._a: unknown[]) => true),
  };
});

vi.mock("@/lib/portal/gia-dinh/cong-pin", () => ({ choPhepSoGiaDinh: h.congPin }));
vi.mock("next/cache", () => ({ revalidatePath: h.revalidate }));
vi.mock("@/lib/auth", () => ({ auth: h.auth }));
// N1 (L5-D): docPhienMienPhi kiểm phiên còn SỐNG qua checkSessionLiveness (DB) — các ca ở đây không phải ca đó, nên coi là sống.
vi.mock("@/lib/auth/live-session", () => ({ checkSessionLiveness: async () => ({ live: true }) }));
vi.mock("@/lib/flags", () => ({ isGocGiaDinhV2Enabled: () => h.co.bat }));
vi.mock("@/lib/auth/phai-doi-mat-khau", () => ({ docPhaiDoiMatKhau: h.phaiDoi, duongDoiMatKhau: () => "/doi-mat-khau" }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: h.hocSinh }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: h.rateLimit }));
vi.mock("@/lib/audit/headers", () => ({ getRequestMetadata: async () => ({ ip: "203.0.113.9" }) }));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: h.audit }));
vi.mock("@/lib/disc/so-gia-dinh/doc", () => ({ docSo: h.docSo }));
vi.mock("@/lib/disc/so-gia-dinh/ghi", () => ({ taoSo: h.taoSo, luuThanhVien: h.luuThanhVien }));
vi.mock("@/lib/goc-gia-dinh/server/dong-bo-crm", () => ({ dongBoHoSoGiaDinhVaoCrm: h.dongBo }));
vi.mock("@/lib/db", () => ({
  db: new Proxy({ user: { update: h.userUpdate }, student: { findMany: h.studentFindMany } } as Record<string, unknown>, {
    get: (t, k: string) => {
      h.cham.add(String(k));
      if (!(k in t)) throw new Error(`db.${String(k)} KHÔNG được chạm trong «Hồ sơ gia đình»`);
      return t[k];
    },
  }),
}));

import { luuHoSoGiaDinhAction } from "./_actions";

const phien = (role = "PARENT") => ({ user: { id: "u1", role, roles: [role] } });
const con = (i: number, them: Record<string, unknown> = {}) => ({ khoa: `moi:${i}`, ten: `Bé ${i}`, tuoi: 8, lop: "3", ...them });
const hop = (c: unknown[] = [con(1)], them: Record<string, unknown> = {}) => ({ hoTen: "Nguyễn Thị Lan", diaChi: "12 Đường A", vaiTro: "me", con: c, ...them });
const thanhVien = (id: string, vaiTro: string, over: Record<string, unknown> = {}) => ({ id, ten: id, vaiTro, lop: null, namSinh: null, thuTu: 0, ghiChu: null, studentId: null, ...over });
const so = (tv: ReturnType<typeof thanhVien>[], chuSoId = "chu") => ({ id: "g1", ten: "Gia đình", coPin: false, thanhVien: tv, chuSoId, bai: [] });
const khongGhi = () => {
  expect(h.userUpdate).not.toHaveBeenCalled();
  expect(h.taoSo).not.toHaveBeenCalled();
  expect(h.luuThanhVien).not.toHaveBeenCalled();
  expect(h.dongBo).not.toHaveBeenCalled();
};

beforeEach(() => {
  h.nhatKy.length = 0;
  h.cham.clear();
  h.co.bat = true;
  for (const m of [h.auth, h.phaiDoi, h.hocSinh, h.rateLimit, h.docSo, h.taoSo, h.luuThanhVien, h.userUpdate, h.studentFindMany, h.dongBo, h.audit, h.revalidate, h.congPin]) m.mockReset();
  h.congPin.mockResolvedValue(true);
  h.auth.mockResolvedValue(phien());
  h.phaiDoi.mockResolvedValue(false);
  h.hocSinh.mockResolvedValue(false);
  h.rateLimit.mockResolvedValue({ success: true });
  // Lần 1 (kiểm tra): chưa có sổ. Các lần sau (sau `taoSo`): sổ chỉ có chủ sổ.
  h.docSo.mockResolvedValueOnce(null).mockResolvedValue(so([thanhVien("chu", "me")]));
  h.studentFindMany.mockResolvedValue([]);
  h.taoSo.mockImplementation(async () => {
    h.nhatKy.push("taoSo");
    return { ok: true, giaDinhId: "g1", soGoiY: 0 };
  });
  h.luuThanhVien.mockImplementation(async () => {
    h.nhatKy.push("luuThanhVien");
    return { ok: true, id: "tv", moi: true };
  });
  h.userUpdate.mockImplementation(async () => {
    h.nhatKy.push("user.update");
    return {};
  });
  h.dongBo.mockImplementation(async () => {
    h.nhatKy.push("dongBoCrm");
    return { daDongBo: true, lyDo: "OK" };
  });
  h.audit.mockImplementation(async () => {
    h.nhatKy.push("audit");
  });
});

describe("[FA-W5-GD-ACT-01] cổng", () => {
  it("cờ V2 tắt ⇒ từ chối, không chạm phiên/DB/CRM", async () => {
    h.co.bat = false;
    const r = await luuHoSoGiaDinhAction(hop());
    expect(r.ok).toBe(false);
    expect(h.auth).not.toHaveBeenCalled();
    expect(h.cham.size).toBe(0);
    khongGhi();
  });
  it("chưa đăng nhập ⇒ từ chối", async () => {
    h.auth.mockResolvedValue(null);
    expect((await luuHoSoGiaDinhAction(hop())).ok).toBe(false);
    khongGhi();
  });
  it("không phải PARENT (nhân sự) ⇒ từ chối", async () => {
    h.auth.mockResolvedValue(phien("SALES_CSM"));
    expect((await luuHoSoGiaDinhAction(hop())).ok).toBe(false);
    khongGhi();
  });
  it("còn buộc đổi mật khẩu (cổng DB) ⇒ từ chối", async () => {
    h.phaiDoi.mockResolvedValue(true);
    const r = await luuHoSoGiaDinhAction(hop());
    expect(r.ok).toBe(false);
    khongGhi();
  });
  it("chế độ học sinh ⇒ từ chối", async () => {
    h.hocSinh.mockResolvedValue(true);
    expect((await luuHoSoGiaDinhAction(hop())).ok).toBe(false);
    khongGhi();
  });
  it("vượt rate-limit (theo người hoặc theo IP) ⇒ từ chối", async () => {
    h.rateLimit.mockResolvedValueOnce({ success: false }).mockResolvedValue({ success: true });
    expect((await luuHoSoGiaDinhAction(hop())).ok).toBe(false);
    khongGhi();
  });
});

describe("[FA-W5-GD-ACT-02] đầu vào và sở hữu — từ chối TRƯỚC phép ghi đầu tiên", () => {
  it("8 con ⇒ từ chối", async () => {
    expect((await luuHoSoGiaDinhAction(hop(Array.from({ length: 8 }, (_, i) => con(i))))).ok).toBe(false);
    khongGhi();
  });
  it("tên con 31 ký tự ⇒ từ chối", async () => {
    expect((await luuHoSoGiaDinhAction(hop([con(1, { ten: "x".repeat(31) })]))).ok).toBe(false);
    khongGhi();
  });
  it("ô lạ `userId` từ máy khách ⇒ từ chối (userId chỉ từ phiên)", async () => {
    expect((await luuHoSoGiaDinhAction(hop([con(1)], { userId: "nguoi-khac" }))).ok).toBe(false);
    khongGhi();
  });
  it("id thành viên KHÔNG thuộc sổ của mình (IDOR) ⇒ từ chối, không ghi gì", async () => {
    h.docSo.mockReset();
    h.docSo.mockResolvedValue(so([thanhVien("chu", "me"), thanhVien("con-cua-minh", "con")]));
    const r = await luuHoSoGiaDinhAction(hop([con(1, { id: "con-cua-NGUOI-KHAC" })]));
    expect(r.ok).toBe(false);
    khongGhi();
  });
  it("id thành viên là chủ sổ/người lớn (không phải «con») ⇒ từ chối", async () => {
    h.docSo.mockReset();
    h.docSo.mockResolvedValue(so([thanhVien("chu", "me")]));
    expect((await luuHoSoGiaDinhAction(hop([con(1, { id: "chu" })]))).ok).toBe(false);
    khongGhi();
  });
  it("học viên không phải của tài khoản này ⇒ từ chối", async () => {
    h.studentFindMany.mockResolvedValue([]);
    expect((await luuHoSoGiaDinhAction(hop([con(1, { hocVienId: "hv-cua-nguoi-khac" })]))).ok).toBe(false);
    expect(JSON.stringify(h.studentFindMany.mock.calls[0])).toContain("parentUserId");
    khongGhi();
  });
  it("sổ đã 8 thành viên mà thêm con mới ⇒ từ chối", async () => {
    h.docSo.mockReset();
    h.docSo.mockResolvedValue(so([thanhVien("chu", "me"), ...Array.from({ length: 7 }, (_, i) => thanhVien(`c${i}`, "con"))]));
    expect((await luuHoSoGiaDinhAction(hop([con(1)]))).ok).toBe(false);
    khongGhi();
  });
});

describe("[FA-W5-GD-ACT-03] lưu thành công", () => {
  it("chưa có sổ: ghi User → tạo sổ → lưu từng con → audit → đồng bộ CRM SAU CÙNG; chỉ chạm user + student(đọc)", async () => {
    const r = await luuHoSoGiaDinhAction(hop([con(1), con(2)]));
    expect(r).toEqual({ ok: true, soCon: 2, ids: { "moi:1": "tv", "moi:2": "tv" } });
    expect(h.nhatKy).toEqual(["user.update", "taoSo", "luuThanhVien", "luuThanhVien", "audit", "dongBoCrm"]);
    for (const m of h.cham) expect(["user", "student"]).toContain(m);
    expect(h.userUpdate.mock.calls[0]![0]).toMatchObject({ where: { id: "u1" }, data: { name: "Nguyễn Thị Lan", address: "12 Đường A" } });
    expect(h.taoSo.mock.calls[0]![1]).toMatchObject({ vaiTroChuSo: "me", goiYHocVien: false });
  });
  it("tên chủ sổ dài hơn 30 ký tự được rút gọn khi tạo sổ", async () => {
    await luuHoSoGiaDinhAction(hop([], { hoTen: "N".repeat(50) }));
    expect((h.taoSo.mock.calls[0]![1] as { tenChuSo: string }).tenChuSo.length).toBeLessThanOrEqual(30);
  });
  it("đồng bộ CRM nhận userId từ PHIÊN và dữ liệu tối thiểu (không SĐT/email)", async () => {
    await luuHoSoGiaDinhAction(hop([con(1)]));
    const v = h.dongBo.mock.calls[0]![0] as { userId: string };
    expect(v.userId).toBe("u1");
    expect(JSON.stringify(v)).not.toMatch(/phone|email/i);
  });
  it("địa chỉ trống ⇒ KHÔNG ghi đè địa chỉ đã có", async () => {
    await luuHoSoGiaDinhAction(hop([], { diaChi: "" }));
    expect((h.userUpdate.mock.calls[0]![0] as { data: Record<string, unknown> }).data).not.toHaveProperty("address");
  });
  it("sửa con đã có: giữ nguyên ghiChu và studentId của thành viên (luuThanhVien ghi đè)", async () => {
    h.docSo.mockReset();
    h.docSo.mockResolvedValue(so([thanhVien("chu", "me", { ten: "Nguyễn Thị Lan" }), thanhVien("c1", "con", { ghiChu: "dị ứng", studentId: "hv1" })]));
    const r = await luuHoSoGiaDinhAction(hop([con(1, { id: "c1", ten: "Bé An" })]));
    expect(r.ok).toBe(true);
    expect(h.taoSo).not.toHaveBeenCalled();
    expect(h.luuThanhVien.mock.calls[0]![1]).toMatchObject({ id: "c1", ten: "Bé An", ghiChu: "dị ứng", studentId: "hv1" });
  });
  it("sửa con đã có mà KHÔNG khai tuổi (form để trống vì ngoài 3–18) ⇒ giữ năm sinh cũ, không ghi null", async () => {
    h.docSo.mockReset();
    h.docSo.mockResolvedValue(so([thanhVien("chu", "me", { ten: "Nguyễn Thị Lan" }), thanhVien("c1", "con", { namSinh: 2005 })]));
    await luuHoSoGiaDinhAction(hop([con(1, { id: "c1", tuoi: null })]));
    expect(h.luuThanhVien.mock.calls[0]![1]).toMatchObject({ id: "c1", namSinh: 2005 });
  });
  it("con MỚI không khai tuổi ⇒ năm sinh null", async () => {
    await luuHoSoGiaDinhAction(hop([con(1, { tuoi: null })]));
    expect(h.luuThanhVien.mock.calls[0]![1]).toMatchObject({ namSinh: null });
  });
  it("nối học viên của mình khi lưu lần đầu", async () => {
    h.studentFindMany.mockResolvedValue([{ id: "hv1" }]);
    const r = await luuHoSoGiaDinhAction(hop([con(1, { hocVienId: "hv1" })]));
    expect(r.ok).toBe(true);
    expect(h.luuThanhVien.mock.calls[0]![1]).toMatchObject({ studentId: "hv1" });
  });
  it("CRM ném lỗi ⇒ việc lưu vẫn thành công", async () => {
    h.dongBo.mockRejectedValueOnce(new Error("boom"));
    expect((await luuHoSoGiaDinhAction(hop())).ok).toBe(true);
  });
  it("kết quả trả về không lộ lý do đồng bộ CRM", async () => {
    h.dongBo.mockResolvedValueOnce({ daDongBo: false, lyDo: "XUNG_DOT" });
    const r = await luuHoSoGiaDinhAction(hop());
    expect(JSON.stringify(r)).not.toMatch(/XUNG_DOT|lyDo|daDongBo/);
  });
});

describe("[PQN-04-GD-ACT] cổng PIN máy chủ của «Hồ sơ gia đình»", () => {
  it("sổ chưa có PIN (cổng cho qua) ⇒ lưu đầy đủ như cũ, cổng được hỏi với phạm vi GHI", async () => {
    const r = await luuHoSoGiaDinhAction(hop());
    expect(r.ok).toBe(true);
    expect(h.congPin).toHaveBeenCalledWith("u1", "GHI");
    expect(h.taoSo).toHaveBeenCalled();
  });
  it("sổ đã đặt PIN, chưa mở khoá + có khai con ⇒ từ chối, KHÔNG đọc/ghi sổ, không ghi gì", async () => {
    h.congPin.mockResolvedValue(false);
    const r = await luuHoSoGiaDinhAction(hop());
    expect(r.ok).toBe(false);
    expect(h.docSo).not.toHaveBeenCalled();
    khongGhi();
  });
  it("sổ đã đặt PIN, chưa mở khoá + không khai con ⇒ chỉ lưu tên/địa chỉ ba mẹ, KHÔNG chạm sổ", async () => {
    h.congPin.mockResolvedValue(false);
    const r = await luuHoSoGiaDinhAction(hop([]));
    expect(r.ok).toBe(true);
    expect(h.userUpdate).toHaveBeenCalledTimes(1);
    expect(h.docSo).not.toHaveBeenCalled();
    expect(h.taoSo).not.toHaveBeenCalled();
    expect(h.luuThanhVien).not.toHaveBeenCalled();
  });
});
