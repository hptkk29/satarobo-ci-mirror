// @vitest-environment node
/**
 * [FA-W5-GD-IDEM] Lưu «Hồ sơ gia đình» KHÔNG tạo con trùng (chỉ thị Owner). Sổ giả CÓ TRẠNG THÁI (mock `docSo`/`taoSo`/`luuThanhVien` ghi vào bộ nhớ) để đo SỐ CON thật:
 *  • Bấm Lưu hai lần liên tiếp (cùng dữ liệu, dòng chưa có id) ⇒ vẫn đúng số con; id trả về giống nhau.
 *  • F5 sau lưu rồi lưu lại (dòng đã mang id nạp từ sổ) ⇒ không nhân đôi.
 *  • Lưu dở (con thứ hai lỗi hạ tầng) rồi lưu lại ⇒ không có bản trùng của con thứ nhất.
 *  • Thêm CÓ CHỦ Ý con trùng tên với con đã có (dòng cũ giữ id) ⇒ vẫn tạo được con mới.
 *  • Action trả `ids` theo khoá dòng để form nạp lại.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  hang: [] as Array<{ id: string; ten: string; vaiTro: string; lop: string | null; namSinh: number | null; thuTu: number; ghiChu: string | null; studentId: string | null }>,
  coSo: { v: false },
  dem: { n: 0 },
  hong: { khiGoiThu: 0, soGoi: 0 },
  hocVienCua: [] as string[],
  auth: vi.fn(),
}));

vi.mock("@/lib/portal/gia-dinh/cong-pin", () => ({ choPhepSoGiaDinh: async () => true }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ auth: h.auth }));
// N1 (L5-D): docPhienMienPhi kiểm phiên còn SỐNG qua checkSessionLiveness (DB) — các ca ở đây không phải ca đó, nên coi là sống.
vi.mock("@/lib/auth/live-session", () => ({ checkSessionLiveness: async () => ({ live: true }) }));
vi.mock("@/lib/flags", () => ({ isGocGiaDinhV2Enabled: () => true }));
vi.mock("@/lib/auth/phai-doi-mat-khau", () => ({ docPhaiDoiMatKhau: async () => false, duongDoiMatKhau: () => "/doi-mat-khau" }));
vi.mock("@/lib/portal/session", () => ({ dangOCheDoHocSinh: async () => false }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }));
vi.mock("@/lib/audit/headers", () => ({ getRequestMetadata: async () => ({ ip: "203.0.113.9" }) }));
vi.mock("@/lib/audit/audit-log", () => ({ writeAudit: async () => undefined }));
vi.mock("@/lib/goc-gia-dinh/server/dong-bo-crm", () => ({ dongBoHoSoGiaDinhVaoCrm: async () => ({ daDongBo: true, lyDo: "OK" }) }));
vi.mock("@/lib/db", () => ({ db: { user: { update: async () => ({}) }, student: { findMany: async (a: { where: { id: { in: string[] } } }) => a.where.id.in.filter((x) => h.hocVienCua.includes(x)).map((id) => ({ id })) } } }));
vi.mock("@/lib/disc/so-gia-dinh/doc", () => ({
  docSo: async () =>
    h.coSo.v
      ? { id: "g1", ten: "G", coPin: false, bai: [], chuSoId: h.hang.find((t) => t.vaiTro !== "con")?.id ?? null, thanhVien: h.hang.map((t) => ({ ...t })) }
      : null,
}));
vi.mock("@/lib/disc/so-gia-dinh/ghi", () => ({
  taoSo: async (_u: string, raw: { tenChuSo: string; vaiTroChuSo: string }) => {
    h.coSo.v = true;
    h.hang.push({ id: "chu", ten: raw.tenChuSo, vaiTro: raw.vaiTroChuSo, lop: null, namSinh: null, thuTu: 0, ghiChu: null, studentId: null });
    return { ok: true, giaDinhId: "g1", soGoiY: 0 };
  },
  luuThanhVien: async (_u: string, raw: { id?: string; ten: string; vaiTro: string; lop: string | null; namSinh: number | null; ghiChu: string | null; studentId: string | null }) => {
    h.hong.soGoi += 1;
    if (h.hong.khiGoiThu === h.hong.soGoi) return { ok: false, loi: "DU_LIEU_KHONG_HOP_LE", thongBao: "lỗi giả" };
    const cu = raw.id ? h.hang.find((t) => t.id === raw.id) : undefined;
    if (cu) {
      Object.assign(cu, { ten: raw.ten, vaiTro: raw.vaiTro, lop: raw.lop, namSinh: raw.namSinh, ghiChu: raw.ghiChu, studentId: raw.studentId });
      return { ok: true, id: cu.id, moi: false };
    }
    h.dem.n += 1;
    const id = `tv${h.dem.n}`;
    h.hang.push({ id, ten: raw.ten, vaiTro: raw.vaiTro, lop: raw.lop, namSinh: raw.namSinh, thuTu: h.hang.length, ghiChu: raw.ghiChu, studentId: raw.studentId });
    return { ok: true, id, moi: true };
  },
}));

import { luuHoSoGiaDinhAction } from "./_actions";

const con = (khoa: string, ten: string, them: Record<string, unknown> = {}) => ({ khoa, ten, tuoi: 8, lop: "3", ...them });
const hop = (c: unknown[]) => ({ hoTen: "Nguyễn Thị Lan", diaChi: "12 Đường A", vaiTro: "me", con: c });
const soCon = () => h.hang.filter((t) => t.vaiTro === "con").length;
const tenCon = () => h.hang.filter((t) => t.vaiTro === "con").map((t) => t.ten);

beforeEach(() => {
  h.hang.length = 0;
  h.coSo.v = false;
  h.dem.n = 0;
  h.hong.khiGoiThu = 0;
  h.hong.soGoi = 0;
  h.hocVienCua = [];
  h.auth.mockReset();
  h.auth.mockResolvedValue({ user: { id: "u1", role: "PARENT", roles: ["PARENT"] } });
});

describe("[FA-W5-GD-IDEM-01] lưu nhiều lần không nhân đôi", () => {
  it("bấm Lưu hai lần liên tiếp với dòng chưa có id ⇒ vẫn 2 con, id trả về giống nhau", async () => {
    const dl = hop([con("moi:0", "Bé An"), con("moi:1", "Bé Bo")]);
    const a = await luuHoSoGiaDinhAction(dl);
    const b = await luuHoSoGiaDinhAction(dl);
    expect(a.ok && b.ok).toBe(true);
    expect(soCon()).toBe(2);
    if (a.ok && b.ok) expect(b.ids).toEqual(a.ids);
  });
  it("bấm Lưu ba lần ⇒ vẫn 2 con", async () => {
    const dl = hop([con("moi:0", "Bé An"), con("moi:1", "Bé Bo")]);
    for (let i = 0; i < 3; i++) await luuHoSoGiaDinhAction(dl);
    expect(soCon()).toBe(2);
  });
  it("action trả ids theo khoá dòng; lưu lại với id đó (F5 nạp từ sổ) ⇒ không nhân đôi", async () => {
    const a = await luuHoSoGiaDinhAction(hop([con("moi:0", "Bé An"), con("moi:1", "Bé Bo")]));
    if (!a.ok) throw new Error("lưu lần 1 phải ok");
    expect(Object.keys(a.ids).sort()).toEqual(["moi:0", "moi:1"]);
    const b = await luuHoSoGiaDinhAction(hop([con("so:a", "Bé An", { id: a.ids["moi:0"] }), con("so:b", "Bé Bo", { id: a.ids["moi:1"] })]));
    expect(b.ok).toBe(true);
    expect(soCon()).toBe(2);
  });
  it("đổi tên sau khi đã có id ⇒ cập nhật đúng người, không tạo thêm", async () => {
    const a = await luuHoSoGiaDinhAction(hop([con("moi:0", "Bé An")]));
    if (!a.ok) throw new Error("x");
    await luuHoSoGiaDinhAction(hop([con("so:a", "Bé Anh", { id: a.ids["moi:0"] })]));
    expect(tenCon()).toEqual(["Bé Anh"]);
  });
  it("tên viết khác hoa/thường/dấu (gõ lại ở dòng mới) vẫn khớp người cũ", async () => {
    await luuHoSoGiaDinhAction(hop([con("moi:0", "Bảo Châu")]));
    await luuHoSoGiaDinhAction(hop([con("moi:0", "  bao chau ")]));
    expect(soCon()).toBe(1);
  });
});

describe("[FA-W5-GD-IDEM-02] lưu dở rồi lưu lại", () => {
  it("con thứ hai lỗi hạ tầng ở lần 1 ⇒ lần 2 chỉ bổ sung con thứ hai, KHÔNG nhân đôi con thứ nhất", async () => {
    const dl = hop([con("moi:0", "Bé An"), con("moi:1", "Bé Bo")]);
    h.hong.khiGoiThu = 2; // lần luuThanhVien thứ 2 (con thứ hai) thất bại
    const a = await luuHoSoGiaDinhAction(dl);
    expect(a.ok).toBe(false);
    expect(tenCon()).toEqual(["Bé An"]);
    h.hong.khiGoiThu = 0;
    const b = await luuHoSoGiaDinhAction(dl);
    expect(b.ok).toBe(true);
    expect(tenCon().sort()).toEqual(["Bé An", "Bé Bo"]);
  });
});

describe("[FA-W5-GD-IDEM-03] thêm con trùng tên CÓ CHỦ Ý vẫn được", () => {
  it("dòng cũ giữ id + dòng mới cùng tên ⇒ 2 con (sinh đôi), và lưu lại không thành 3", async () => {
    const a = await luuHoSoGiaDinhAction(hop([con("moi:0", "Bé An")]));
    if (!a.ok) throw new Error("x");
    const id = a.ids["moi:0"]!;
    const dl = hop([con("so:a", "Bé An", { id }), con("moi:1", "Bé An")]);
    const b = await luuHoSoGiaDinhAction(dl);
    expect(b.ok).toBe(true);
    expect(soCon()).toBe(2);
    if (!b.ok) throw new Error("x");
    const c = await luuHoSoGiaDinhAction(hop([con("so:a", "Bé An", { id }), con("so:b", "Bé An", { id: b.ids["moi:1"] })]));
    expect(c.ok).toBe(true);
    expect(soCon()).toBe(2);
  });
});

describe("[FA-W5-GD-IDEM-04] trần sổ chỉ tính con THẬT SỰ mới; học viên vẫn được kiểm sở hữu", () => {
  it("sổ đầy 8 thành viên (chủ + 7 con), lưu lại đủ 7 dòng đã có ⇒ vẫn thành công (không bị tính là 7 con mới)", async () => {
    const dl = hop(Array.from({ length: 7 }, (_, i) => con(`moi:${i}`, `Bé ${i}`)));
    expect((await luuHoSoGiaDinhAction(dl)).ok).toBe(true);
    expect(soCon()).toBe(7);
    expect((await luuHoSoGiaDinhAction(dl)).ok).toBe(true);
    expect(soCon()).toBe(7);
  });
  it("sổ đầy mà thêm con thứ 8 ⇒ từ chối, không ghi gì thêm", async () => {
    const dl = hop(Array.from({ length: 7 }, (_, i) => con(`moi:${i}`, `Bé ${i}`)));
    await luuHoSoGiaDinhAction(dl);
    const truoc = h.hang.length;
    expect((await luuHoSoGiaDinhAction(hop([...dl.con, con("moi:7", "Bé 7")]))).ok).toBe(false);
    expect(h.hang.length).toBe(truoc);
  });
  it("dòng khớp TÊN với con đã có nhưng gắn học viên KHÔNG phải của tài khoản ⇒ từ chối, không nối", async () => {
    await luuHoSoGiaDinhAction(hop([con("moi:0", "Bé An")]));
    const r = await luuHoSoGiaDinhAction(hop([con("hv:x", "Bé An", { hocVienId: "hv-nguoi-khac" })]));
    expect(r.ok).toBe(false);
    expect(h.hang.find((t) => t.ten === "Bé An")!.studentId).toBeNull();
  });
  it("cùng trường hợp nhưng học viên LÀ của tài khoản ⇒ nối vào con đã có (không tạo thêm)", async () => {
    await luuHoSoGiaDinhAction(hop([con("moi:0", "Bé An")]));
    h.hocVienCua = ["hv1"];
    const r = await luuHoSoGiaDinhAction(hop([con("hv:1", "Bé An", { hocVienId: "hv1" })]));
    expect(r.ok).toBe(true);
    expect(soCon()).toBe(1);
    expect(h.hang.find((t) => t.ten === "Bé An")!.studentId).toBe("hv1");
  });
});
