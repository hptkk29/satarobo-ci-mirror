// @vitest-environment node
/**
 * [PP-SV-*] tiến độ lên lead: CHỈ BỔ SUNG chỗ trống, hành trình chỉ đi LÊN, không đụng tên/email/bậc đồng ý. Prisma được giả bằng bộ nhớ.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Lead = { id: string; deletedAt: Date | null; parentName: string; email: string | null; familyConsentStage: string | null; familyRole: string | null; familyJourney: string | null; familyProfileRequestedAt: Date | null; phone: string };
type Bai = { id: string; leadId: string | null; deletedAt: Date | null };

const kho = vi.hoisted(() => ({ leads: new Map<string, unknown>(), bai: new Map<string, unknown>(), kiem: vi.fn() }));
const khop = (row: Record<string, unknown>, where: Record<string, unknown>) => Object.entries(where).every(([k, v]) => row[k] === v);
const db = vi.hoisted(() => {
  const lead = {
    findFirst: async ({ where }: { where: Record<string, unknown> }) => [...kho.leads.values()].find((r) => khop(r as Record<string, unknown>, where)) ?? null,
    updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const hit = [...kho.leads.values()].filter((r) => khop(r as Record<string, unknown>, where)) as Record<string, unknown>[];
      for (const r of hit) Object.assign(r, data);
      return { count: hit.length };
    },
  };
  const discSubmission = {
    findFirst: async ({ where }: { where: Record<string, unknown> }) => [...kho.bai.values()].find((r) => khop(r as Record<string, unknown>, where)) ?? null,
    updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
      const hit = [...kho.bai.values()].filter((r) => khop(r as Record<string, unknown>, where)) as Record<string, unknown>[];
      for (const r of hit) Object.assign(r, data);
      return { count: hit.length };
    },
  };
  const d = { lead, discSubmission, $transaction: async (fn: (tx: unknown) => unknown) => fn(d) };
  return d;
});
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/audit/log", () => ({ logLeadAudit: kho.kiem }));

import { danhDauDaYeuCauHoSo, docLeadIdTuCookie, docPhienLuu, ghiBuocHanhTrinh, ghiDaChonLop, ghiVaiChoLead } from "./server";
import { TEN_COOKIE, kyPhien } from "./phien";

const KHOA = "r".repeat(48);
/** Mốc TUYỆT ĐỐI (lưới đồng hồ: test DISC không đọc giờ thật). */
const MOC = new Date("2026-12-02T01:00:00Z");
const lead = (o: Partial<Lead> = {}): Lead => ({
  id: "lead-1",
  deletedAt: null,
  parentName: "Khách có sẵn",
  email: "co-san@example.com",
  familyConsentStage: "TAI_LIEU",
  familyRole: null,
  familyJourney: null,
  familyProfileRequestedAt: null,
  phone: "84905123456",
  ...o,
});
const dat = (l: Lead) => void kho.leads.set(l.id, l);
const doc = (id = "lead-1") => kho.leads.get(id) as Lead;

beforeEach(() => {
  process.env.NEXTAUTH_SECRET = KHOA;
  process.env.DISC_MOI_ENABLED = "true"; // `docPhienLuu` có cổng cờ DISC MỚI (W14 → W15); ca cờ TẮT ở [PP-SV-06]
  process.env.DISC_ENABLED = "true";
  kho.leads.clear();
  kho.bai.clear();
  kho.kiem.mockReset().mockResolvedValue(undefined);
});

describe("[PP-SV-01] vai trò: chỉ điền chỗ trống", () => {
  it("lead chưa có vai ⇒ ghi vai + đưa hành trình lên DA_CHON_VAI; KHÔNG đụng tên, email, bậc đồng ý", async () => {
    dat(lead());
    expect(await ghiVaiChoLead("lead-1", "ONG")).toBe(true);
    expect(doc()).toMatchObject({ familyRole: "ONG", familyJourney: "DA_CHON_VAI", parentName: "Khách có sẵn", email: "co-san@example.com", familyConsentStage: "TAI_LIEU" });
    expect(kho.kiem).toHaveBeenCalledTimes(1);
  });
  it("lead đã có vai (người khác dùng cùng SĐT) ⇒ KHÔNG ghi đè, trả false; hành trình vẫn không lùi", async () => {
    dat(lead({ familyRole: "ME", familyJourney: "DA_CO_HO_SO" }));
    expect(await ghiVaiChoLead("lead-1", "BO")).toBe(false);
    expect(doc()).toMatchObject({ familyRole: "ME", familyJourney: "DA_CO_HO_SO" });
    expect(kho.kiem).not.toHaveBeenCalled();
  });
  it("lead đã xoá mềm ⇒ không ghi gì", async () => {
    dat(lead({ deletedAt: MOC }));
    expect(await ghiVaiChoLead("lead-1", "BA")).toBe(false);
    expect(doc().familyRole).toBeNull();
    expect(doc().familyJourney).toBeNull();
  });
  it("vai không bao giờ rơi vào parentName", async () => {
    dat(lead({ parentName: "Phụ huynh" }));
    await ghiVaiChoLead("lead-1", "KHAC");
    expect(doc().parentName).toBe("Phụ huynh");
  });
});

describe("[PP-SV-02] hành trình chỉ đi LÊN", () => {
  it("BAT_DAU → DA_CHON_VAI → DA_CHON_LOP; gọi lại bước thấp hơn không kéo lùi", async () => {
    dat(lead());
    await ghiBuocHanhTrinh("lead-1", "BAT_DAU");
    expect(doc().familyJourney).toBe("BAT_DAU");
    await ghiVaiChoLead("lead-1", "ME");
    await ghiDaChonLop("lead-1");
    expect(doc().familyJourney).toBe("DA_CHON_LOP");
    await ghiBuocHanhTrinh("lead-1", "BAT_DAU");
    expect(doc().familyJourney).toBe("DA_CHON_LOP");
  });
  it("giá trị CỦA LUỒNG KHÁC (không thuộc danh sách DISC: tài liệu, tài khoản, trải nghiệm…) ⇒ GIỮ NGUYÊN, không ghi đè", async () => {
    for (const khac of ["DA_NHAN_TAI_LIEU", "DA_DANG_KY_TAI_KHOAN", "DA_DANG_KY_TRAI_NGHIEM"]) {
      dat(lead({ familyJourney: khac }));
      await ghiBuocHanhTrinh("lead-1", "DA_CHON_VAI");
      await ghiBuocHanhTrinh("lead-1", "BAT_DAU");
      expect(doc().familyJourney, khac).toBe(khac);
    }
  });
  it("chuỗi rỗng / NULL ⇒ coi như chưa có", async () => {
    dat(lead({ familyJourney: "" }));
    await ghiBuocHanhTrinh("lead-1", "DA_CHON_VAI");
    expect(doc().familyJourney).toBe("DA_CHON_VAI");
  });
});

describe("[PP-SV-03] «đã yêu cầu hồ sơ» (W4 gọi sau khi thư gửi OK)", () => {
  it("bài nối lead ⇒ đóng dấu mốc + DA_YEU_CAU_HO_SO; email KHÔNG vào Lead.email; mốc cũ không bị đè", async () => {
    dat(lead({ email: null, familyJourney: "DA_CO_HO_SO" }));
    kho.bai.set("bai-1", { id: "bai-1", leadId: "lead-1", deletedAt: null } satisfies Bai);
    const t0 = new Date("2026-12-02T01:00:00Z");
    await danhDauDaYeuCauHoSo("bai-1", t0);
    expect(doc()).toMatchObject({ familyJourney: "DA_YEU_CAU_HO_SO", familyProfileRequestedAt: t0, email: null });
    await danhDauDaYeuCauHoSo("bai-1", new Date("2026-12-02T05:00:00Z"));
    expect(doc().familyProfileRequestedAt).toEqual(t0);
  });
  it("bài không nối lead (đường «chỉ làm khảo sát») / không có bài ⇒ không làm gì, không ném", async () => {
    dat(lead());
    kho.bai.set("bai-2", { id: "bai-2", leadId: null, deletedAt: null } satisfies Bai);
    await expect(danhDauDaYeuCauHoSo("bai-2", MOC)).resolves.toBeUndefined();
    await expect(danhDauDaYeuCauHoSo("khong-co", MOC)).resolves.toBeUndefined();
    expect(doc().familyProfileRequestedAt).toBeNull();
  });
  it("lỗi DB ⇒ nuốt (best-effort), log chỉ có MÃ", async () => {
    const goc = db.discSubmission.findFirst;
    db.discSubmission.findFirst = async () => {
      throw new Error("ECONNREFUSED email=a@b.vn");
    };
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(danhDauDaYeuCauHoSo("bai-1", MOC)).resolves.toBeUndefined();
    expect(JSON.stringify(im.mock.calls)).not.toMatch(/a@b\.vn|ECONNREFUSED/);
    im.mockRestore();
    db.discSubmission.findFirst = goc;
  });
});

describe("[PP-SV-04] phiên của /api/disc/luu", () => {
  const req = (cookie?: string) => new Request("http://localhost/api/disc/luu", { method: "POST", headers: cookie ? { cookie } : {} });
  const cookieTT = (id: string) => `${TEN_COOKIE.tt}=${encodeURIComponent(kyPhien("tt", id, { bayGio: MOC, khoa: KHOA }))}`;

  it("cookie hợp lệ + lead còn sống ⇒ SĐT lấy TỪ LEAD (chuẩn hoá); nối bài vào lead khi bài chưa có lead và đánh dấu DA_CO_HO_SO", async () => {
    dat(lead());
    kho.bai.set("bai-1", { id: "bai-1", leadId: null, deletedAt: null } satisfies Bai);
    const p = await docPhienLuu(req(cookieTT("lead-1")), MOC);
    expect(p).toMatchObject({ leadId: "lead-1", soDienThoai: "84905123456" });
    await p!.lienKetLead("bai-1", "lead-1");
    expect((kho.bai.get("bai-1") as Bai).leadId).toBe("lead-1");
    expect(doc().familyJourney).toBe("DA_CO_HO_SO");
  });
  it("bài đã có lead khác ⇒ KHÔNG đổi lead của bài (lead đầu tiên là lead giữ)", async () => {
    dat(lead());
    kho.bai.set("bai-3", { id: "bai-3", leadId: "lead-khac", deletedAt: null } satisfies Bai);
    const p = await docPhienLuu(req(cookieTT("lead-1")), MOC);
    await p!.lienKetLead("bai-3", "lead-1");
    expect((kho.bai.get("bai-3") as Bai).leadId).toBe("lead-khac");
  });
  it.each([
    ["không cookie", undefined],
    ["cookie rác", `${TEN_COOKIE.tt}=xyz`],
  ])("%s ⇒ null (rơi về đường cũ / PHIEN_KHONG_CO)", async (_t, c) => {
    dat(lead());
    expect(await docPhienLuu(req(c), MOC)).toBeNull();
  });
  it("cookie hợp lệ nhưng lead đã xoá ⇒ null", async () => {
    dat(lead({ deletedAt: MOC }));
    expect(await docPhienLuu(req(cookieTT("lead-1")), MOC)).toBeNull();
  });
});

describe("[PP-SV-05] phiên NHẬN QUYỀN LỢI (Sức khỏe/Tủ sách, `sr_ggd_ql`) KHÔNG mở tiến trình DISC (Coordinator 02/12/2026)", () => {
  const req = (cookie: string) => new Request("http://localhost/api/disc/luu", { method: "POST", headers: { cookie } });
  const ql = (id: string) => encodeURIComponent(kyPhien("ql", id, { bayGio: MOC, khoa: KHOA }));

  it("chỉ có sr_ggd_ql hợp lệ ⇒ /luu và /tien-trinh không thấy phiên: không nối bài, không DA_CO_HO_SO", async () => {
    dat(lead());
    kho.bai.set("bai-ql", { id: "bai-ql", leadId: null, deletedAt: null } satisfies Bai);
    const r = req(`${TEN_COOKIE.ql}=${ql("lead-1")}`);
    expect(await docPhienLuu(r, MOC)).toBeNull();
    expect(await docLeadIdTuCookie(r, MOC)).toBeNull();
    expect((kho.bai.get("bai-ql") as Bai).leadId).toBeNull();
    expect(doc().familyJourney).toBeNull();
  });
  it("giá trị sr_ggd_ql đặt vào tên sr_disc_tt ⇒ vẫn bị từ chối (miền ký riêng)", async () => {
    dat(lead());
    expect(await docPhienLuu(req(`${TEN_COOKIE.tt}=${ql("lead-1")}`), MOC)).toBeNull();
  });
});

describe("[PP-SV-06] cờ DISC MỚI TẮT ⇒ docPhienLuu không mở phiên — BẤT KỂ cờ V2 (W14 → W15: cookie cũ sr_disc_tt)", () => {
  const req = (cookie: string) => new Request("http://localhost/api/disc/luu", { method: "POST", headers: { cookie } });
  const cookieTT = (id: string) => `${TEN_COOKIE.tt}=${encodeURIComponent(kyPhien("tt", id, { bayGio: MOC, khoa: KHOA }))}`;

  it.each([undefined, "false", "TRUE", "1", ""])("cookie sr_disc_tt hợp lệ + lead sống + cờ V2 BẬT + cờ DISC MỚI = %j ⇒ null (không nối bài, không DA_CO_HO_SO)", async (v) => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    if (v === undefined) delete process.env.DISC_MOI_ENABLED;
    else process.env.DISC_MOI_ENABLED = v;
    dat(lead());
    kho.bai.set("bai-off", { id: "bai-off", leadId: null, deletedAt: null } satisfies Bai);
    expect(await docPhienLuu(req(cookieTT("lead-1")), MOC)).toBeNull();
    expect((kho.bai.get("bai-off") as Bai).leadId).toBeNull();
    expect(doc().familyJourney).toBeNull();
  });
  it("cờ DISC MỚI TẮT ⇒ không đọc DB (cổng đứng trước mọi truy vấn)", async () => {
    delete process.env.DISC_MOI_ENABLED;
    dat(lead());
    const t = vi.spyOn(db.lead, "findFirst");
    expect(await docPhienLuu(req(cookieTT("lead-1")), MOC)).toBeNull();
    expect(t).not.toHaveBeenCalled();
    t.mockRestore();
  });
  it("cờ DISC tắt (DISC MỚI bật) ⇒ null", async () => {
    delete process.env.DISC_ENABLED;
    dat(lead());
    expect(await docPhienLuu(req(cookieTT("lead-1")), MOC)).toBeNull();
  });
  it("đối chứng [W15-S2]: cờ DISC MỚI BẬT + cờ V2 TẮT ⇒ cùng cookie mở được phiên (không theo cờ V2)", async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    dat(lead());
    expect(await docPhienLuu(req(cookieTT("lead-1")), MOC)).toMatchObject({ leadId: "lead-1" });
  });
});
