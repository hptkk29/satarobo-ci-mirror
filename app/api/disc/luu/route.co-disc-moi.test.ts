/**
 * [DISC-LUU-MOI-*] `/api/disc/luu` × cờ DISC MỚI (`DISC_MOI_ENABLED`) × cờ Góc gia đình V2 — ma trận 4 trạng thái (W14 → W15).
 *
 * Cookie `sr_disc_tt` chỉ do đường DISC MỚI cấp, sống ≤ 6 giờ. Cờ DISC MỚI TẮT (V2 bất kỳ) mà trình duyệt còn cookie hợp lệ ⇒ KHÔNG mở luồng DISC mới
 * (nối bài vào lead, đẩy `Lead.familyJourney`, hồ sơ rút gọn không họ tên/năm sinh). Cờ DISC MỚI TẮT ⇒ luồng V1 y như `origin/main`:
 * SĐT trong body + CRM, `tokenTai` THẬT (đổi ở `/api/disc/tai`), KHÔNG cookie `sr_disc_hs`, body thiếu SĐT ⇒ 400.
 *
 * Cờ chạy qua `@/lib/flags` THẬT (đặt env), cookie ký THẬT (`kyPhien`), `docPhienLuu` THẬT; chỉ DB/CRM/store/email/rate-limit là giả ⇒ gỡ cổng thì ĐỎ.
 * Dữ liệu GIẢ; không DB thật, không Upstash thật.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  taoHoacLayTheoKhoa: vi.fn(),
  xoayTokenTai: vi.fn(),
  demTheoPhone: vi.fn(),
  rateLimit: vi.fn(),
  denNguong: vi.fn(),
  crm: vi.fn(),
  guiLinkXacMinh: vi.fn(),
  leadFindFirst: vi.fn(),
  leadUpdateMany: vi.fn(),
  subUpdateMany: vi.fn(),
  danhDau: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: {
    lead: { findFirst: m.leadFindFirst, updateMany: m.leadUpdateMany },
    discSubmission: { updateMany: m.subUpdateMany, findFirst: vi.fn(async () => null) },
  },
}));
vi.mock("@/lib/audit/log", () => ({ logLeadAudit: vi.fn() }));
vi.mock("@/lib/disc/crm-that", () => ({ congCrmThat: m.crm }));
vi.mock("@/lib/disc/email-prisma", () => ({ emailStore: {}, xepThuThat: vi.fn(), gioiHanEmailThat: {} }));
vi.mock("@/lib/disc/email", async (orig) => ({ ...(await orig<typeof import("@/lib/disc/email")>()), guiLinkXacMinh: m.guiLinkXacMinh }));
vi.mock("@/lib/disc/store-prisma", () => ({ discStore: { taoHoacLayTheoKhoa: m.taoHoacLayTheoKhoa, xoayTokenTai: m.xoayTokenTai, demTheoPhone: m.demTheoPhone } }));
vi.mock("@/lib/disc/engine-dang-ky", () => ({ ensureDiscEngine: () => undefined }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/security/dong-deu-thoi-gian", () => ({ phuThuocThoiGianThat: () => ({ now: () => new Date() }), denNguongThoiGian: m.denNguong }));

import { datEngine, type DiscEngine } from "@/lib/disc/engine";
import { kyPhien } from "@/lib/disc/tien-trinh/phien";
import { POST } from "./route";

const KHOA = "r".repeat(48);
const engineGia: DiscEngine = {
  phienBan: "engine-GIA-1",
  chonBoDe: ({ vai }) => ({ ma: vai === "PH" ? "PH" : "TH", phienBan: "g", doiTuong: vai === "PH" ? "PH" : "TH", nguoiLonTraLoiHo: false, cauHoi: [] }),
  layBoDe: () => null,
  cham: (ma, tl) => ({ ok: true, ketQua: { diem: { D: Object.values(tl).reduce((a, b) => a + b, 0), I: 1, S: 2, C: 3 }, maBoDe: ma, phienBanBoDe: "g" } }),
};

const bai = { phuHuynh: { maBoDe: "PH", traLoi: { q1: 3, q2: 4 } }, hocSinh: { maBoDe: "TH", traLoi: { q1: 1, q2: 2, q3: 3 } } };
const BASE = { idempotencyKey: "khoa-gia-0123456789abcdef", dongY: { xuLyHoSo: true, tiepThi: false }, bai }; // gitleaks:allow
/** LUỒNG MỚI: hồ sơ rút gọn (vai + bậc học), KHÔNG SĐT — SĐT lấy từ lead của cookie. */
const luongMoi = () => ({ ...BASE, vai: "ONG", bacHoc: "4" });
/** LUỒNG V1: SĐT trong body + họ tên + năm sinh. */
const luongV1 = () => ({
  ...BASE,
  soDienThoai: "0912 345 678",
  email: null,
  phuHuynh: { hoTen: "Nguyễn Thị Mai", vaiTro: "ME", namSinh: 1988 },
  hocSinh: { hoTen: "Trần Bảo Minh", namSinh: 2016, bacHoc: "4" },
});

const cookieTT = (id = "lead-song") => `sr_disc_tt=${encodeURIComponent(kyPhien("tt", id, { bayGio: new Date(), khoa: KHOA }))}`;
const req = (body: unknown, cookie?: string, h: Record<string, string> = {}) =>
  new Request("http://localhost/api/disc/luu", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...(cookie ? { cookie } : {}), ...h },
  });

const env0 = { ...process.env };
/** Đặt ma trận cờ: M = DISC_MOI_ENABLED, V2 = GOC_GIA_DINH_V2_ENABLED (undefined = vắng). */
function co(moi: string | undefined, v2: string | undefined) {
  if (moi === undefined) delete process.env.DISC_MOI_ENABLED;
  else process.env.DISC_MOI_ENABLED = moi;
  if (v2 === undefined) delete process.env.GOC_GIA_DINH_V2_ENABLED;
  else process.env.GOC_GIA_DINH_V2_ENABLED = v2;
}
const TAT_V2 = [["V2 tắt (S1)", undefined], ["V2 bật (S3)", "true"]] as const;
beforeEach(() => {
  process.env.DISC_ENABLED = "true";
  process.env.NEXTAUTH_SECRET = KHOA;
  m.rateLimit.mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.taoHoacLayTheoKhoa.mockImplementation(async (d: { phoneKey: string; emailStatus: string; emailTo: string | null }) => ({
    ban: { id: "s1", phoneKey: d.phoneKey, emailStatus: d.emailStatus, emailTo: d.emailTo, claimStatus: "PENDING_CLAIM", payloadHash: "x", deletedAt: null, retainUntil: new Date("2099-01-01T00:00:00Z") },
    taoMoi: true,
  }));
  m.xoayTokenTai.mockResolvedValue(true);
  m.demTheoPhone.mockResolvedValue({ theoCap: 0, theoPhone: 0 });
  m.denNguong.mockResolvedValue(false);
  m.crm.mockResolvedValue({ leadId: "L-V1" });
  m.guiLinkXacMinh.mockResolvedValue({ ok: true });
  // Lead của phiên còn sống (SĐT khác với SĐT của body V1 để phân biệt hai đường).
  m.leadFindFirst.mockResolvedValue({ phone: "0905123456", familyJourney: null });
  m.leadUpdateMany.mockResolvedValue({ count: 1 });
  m.subUpdateMany.mockResolvedValue({ count: 1 });
  for (const k of ["NEXTAUTH_URL", "AUTH_URL", "NEXT_PUBLIC_APP_URL", "DISC_TEST_TRUST_CLIENT_SCORES"]) delete process.env[k];
  datEngine(engineGia);
});
afterEach(() => {
  datEngine(null);
  vi.clearAllMocks();
  process.env = { ...env0 };
});

/** Không có bất kỳ tác dụng phụ nào của luồng MỚI. */
function khongChamLuongMoi() {
  expect(m.leadFindFirst).not.toHaveBeenCalled(); // không đọc lead của phiên
  expect(m.leadUpdateMany).not.toHaveBeenCalled(); // không đẩy familyJourney (danhDauDaCoHoSo)
  expect(m.subUpdateMany).not.toHaveBeenCalled(); // không nối bài vào lead
}

describe("[DISC-LUU-MOI-01] DISC MỚI TẮT + cookie sr_disc_tt HỢP LỆ (cookie cũ) ⇒ KHÔNG chạy luồng mới — bất kể V2", () => {
  it.each([
    ["biến vắng", undefined],
    ["false", "false"],
    ["TRUE (sai hoa/thường)", "TRUE"],
    ["1", "1"],
    ["rỗng", ""],
  ])("hồ sơ rút gọn (không SĐT) + cookie hợp lệ, cờ DISC MỚI %s ⇒ 400 thiếu SĐT (như main); không lưu, không chạm lead/bài", async (_t, v) => {
    for (const [, v2] of TAT_V2) {
      vi.clearAllMocks();
      co(v, v2);
      const r = await POST(req(luongMoi(), cookieTT()));
      expect(r.status, `V2=${v2}`).toBe(400);
      expect(await r.json()).toMatchObject({ ok: false, loi: "DU_LIEU_KHONG_HOP_LE", chiTiet: [{ truong: "soDienThoai" }] });
      expect(m.taoHoacLayTheoKhoa).not.toHaveBeenCalled(); // không ghi DiscSubject (fullName/birthYear NULL)
      expect(r.headers.get("set-cookie")).toBeNull(); // không đặt sr_disc_hs
      khongChamLuongMoi();
    }
  });

  it.each(TAT_V2)("body V1 (SĐT riêng) + cookie hợp lệ của lead KHÁC, %s ⇒ cookie bị bỏ qua: CRM nhận SĐT của BODY, không nối bài, không đẩy hành trình lead", async (_t, v2) => {
    co(undefined, v2);
    const r = await POST(req(luongV1(), cookieTT()));
    expect(r.status).toBe(200);
    expect(m.crm).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(m.crm.mock.calls[0])).toContain("84912345678"); // SĐT của body, KHÔNG phải 84905123456 của lead phiên
    expect(JSON.stringify(m.crm.mock.calls[0])).not.toContain("84905123456");
    khongChamLuongMoi();
  });
});

describe("[DISC-LUU-MOI-02] DISC MỚI TẮT + KHÔNG cookie ⇒ V1 nguyên như origin/main (PROD DISC V1 đang sống)", () => {
  it.each(TAT_V2)("%s: body V1 ⇒ 200, CRM một lần với SĐT body, tokenTai THẬT (không rỗng), KHÔNG cookie sr_disc_hs, không chạm lead phiên", async (_t, v2) => {
    co(undefined, v2);
    const r = await POST(req(luongV1()));
    expect(r.status).toBe(200);
    const j = (await r.json()) as { ok: boolean; submissionId: string; tokenTai: unknown };
    expect(j).toMatchObject({ ok: true, submissionId: "s1" });
    expect(typeof j.tokenTai).toBe("string");
    expect((j.tokenTai as string).length).toBeGreaterThanOrEqual(32); // 24 byte base64url — như main
    expect(m.crm).toHaveBeenCalledTimes(1);
    expect(m.taoHoacLayTheoKhoa).toHaveBeenCalledTimes(1);
    expect(r.headers.get("set-cookie")).toBeNull();
    khongChamLuongMoi();
  });
  it("S1 (cả hai TẮT): yêu cầu khác nguồn vẫn được nhận như main (CURRENT_COMPAT); S3 (V2 bật): bị chặn 403 như trước W15", async () => {
    co(undefined, undefined);
    expect((await POST(req(luongV1(), undefined, { "sec-fetch-site": "cross-site" }))).status).toBe(200);
    vi.clearAllMocks();
    co(undefined, "true");
    expect((await POST(req(luongV1(), undefined, { "sec-fetch-site": "cross-site" }))).status).toBe(403);
    expect(m.taoHoacLayTheoKhoa).not.toHaveBeenCalled();
  });
  it("cookie rác + body V1 ⇒ như không cookie (V1 nguyên)", async () => {
    co(undefined, undefined);
    const r = await POST(req(luongV1(), "sr_disc_tt=abc.def"));
    expect(r.status).toBe(200);
    expect(m.crm).toHaveBeenCalledTimes(1);
    khongChamLuongMoi();
  });
});

describe("[DISC-LUU-MOI-03] DISC MỚI BẬT (S2: V2 tắt · S4: V2 bật) + cookie hợp lệ ⇒ luồng mới (HF5: tokenTai rỗng, có sr_disc_hs)", () => {
  it.each([["S2 (V2 tắt)", undefined], ["S4 (V2 bật)", "true"]] as const)(
    "%s: hồ sơ rút gọn ⇒ 200; KHÔNG gọi CRM (lead đã có); store nhận hoTen/namSinh = null; bài nối vào lead; hành trình lead lên DA_CO_HO_SO; tokenTai rỗng; cookie sr_disc_hs",
    async (_t, v2) => {
      co("true", v2);
      const r = await POST(req(luongMoi(), cookieTT()));
      expect(r.status).toBe(200);
      expect(((await r.json()) as { tokenTai: unknown }).tokenTai).toBe("");
      expect(r.headers.get("set-cookie")).toContain("sr_disc_hs=");
      expect(m.crm).not.toHaveBeenCalled();
      const goi = m.taoHoacLayTheoKhoa.mock.calls[0]![0] as { nguoi: { hoTen: string | null; namSinh: number | null }[] };
      expect(goi.nguoi.every((n) => n.hoTen === null && n.namSinh === null)).toBe(true);
      expect(m.subUpdateMany).toHaveBeenCalledWith({ where: { id: "s1", leadId: null }, data: { leadId: "lead-song" } });
      expect(m.leadUpdateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { familyJourney: "DA_CO_HO_SO" } }));
    },
  );
  it("DISC MỚI bật + body V1 ⇒ tokenTai vẫn RỖNG (HF5 F4 khi cờ bật), có sr_disc_hs; khác nguồn ⇒ 403", async () => {
    co("true", undefined);
    const r = await POST(req(luongV1()));
    expect(r.status).toBe(200);
    expect(((await r.json()) as { tokenTai: unknown }).tokenTai).toBe("");
    expect(r.headers.get("set-cookie")).toContain("sr_disc_hs=");
    expect((await POST(req(luongV1(), undefined, { "sec-fetch-site": "cross-site" }))).status).toBe(403);
  });
  it("DISC MỚI bật + không cookie + hồ sơ rút gọn ⇒ 401 PHIEN_KHONG_CO (như trước)", async () => {
    co("true", "true");
    const r = await POST(req(luongMoi()));
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({ ok: false, loi: "PHIEN_KHONG_CO" });
  });
});
