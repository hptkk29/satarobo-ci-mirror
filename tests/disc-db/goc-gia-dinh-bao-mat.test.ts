// @vitest-environment node
/**
 * [GGD-BM-*] Bảo mật cổng đồng ý (kiểm toán độc lập W13, 30/11/2026), trên DB thật, gọi đúng route:
 *  - F1/F3: yêu cầu từ TRANG KHÁC (hoặc form «đơn giản» text/plain) không được cấp đồng ý, không được nâng bậc lead, không được chia;
 *  - mọi lượt nâng bậc để đủ vết (thời điểm, kênh, IP, User-Agent, mã lượt gửi, subjectVerified=false).
 * Giả lập máy chủ SAU PROXY (như TEST/PROD) và `headers()` trả đúng header của yêu cầu.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const REQ = vi.hoisted(() => ({ h: new Headers() }));
const THU = vi.hoisted(() => ({ gui: vi.fn(async () => undefined) }));
vi.mock("@/lib/email/consult-notification", () => ({ sendConsultLeadNotification: THU.gui }));
vi.mock("next/headers", () => ({ headers: async () => REQ.h, cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/tracking", () => ({ sendMetaCapi: vi.fn(async () => undefined), sendGa4Event: vi.fn(async () => undefined) }));

import { NextRequest } from "next/server";
import { db } from "../../lib/db";
import { POST as guiFormWeb } from "../../app/api/leads/route";
import { POST as nhanQuaRoute } from "../../app/api/goc-gia-dinh/nhan-qua/route";
import { POST as deLaiRoute } from "../../app/api/cong-thong-tin/de-lai/route";
import { POST as discLuuRoute } from "../../app/api/disc/luu/route";
import { taoLeadTuCong, type PhieuLead } from "../../lib/cong-thong-tin/tao-lead";
import type { DongYGhi } from "../../lib/goc-gia-dinh/server/dong-y";
import { clearSettingsCache } from "../../lib/settings/service";
import { CO_NGUON_DAY_DU, damBaoDanhMucGoc, datCoNguon } from "../lead-intake/_nguon-fixture";
import { NOW, P, RUN, assertCiTest, don, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const CUA_MINH = "https://satarobo.vn";
const KE_XAU = "https://ke-xau.example";
const UA = "TrinhDuyetThu/1.0 (GGD-BM)";
let n = 0;
const ma = () => `GGDBM-${Date.now().toString(36)}${(n += 1)}`;

type Nguon = { origin?: string | null; sfs?: string | null; kieu?: string; ip?: string };
/** Header như trình duyệt gửi qua proxy: Host của mình, Origin / Sec-Fetch-Site của trang gửi. */
function dauHeader(o: Nguon) {
  n += 1;
  const h: Record<string, string> = { host: "satarobo.vn", "content-type": o.kieu ?? "application/json", "user-agent": UA, "x-forwarded-for": o.ip ?? `203.0.113.${n % 250}` };
  if (o.origin !== null) h.origin = o.origin ?? CUA_MINH;
  if (o.sfs !== null && o.sfs !== undefined) h["sec-fetch-site"] = o.sfs;
  return h;
}
async function goi(route: (r: NextRequest) => Promise<Response>, duong: string, than: unknown, o: Nguon = {}) {
  const headers = dauHeader(o);
  REQ.h = new Headers(headers);
  const res = await route(new NextRequest(`${CUA_MINH}${duong}`, { method: "POST", headers, body: JSON.stringify(than) }));
  return { status: res.status, than: await res.text(), cookie: res.headers.get("set-cookie") };
}

const formWeb = (sdt: string, o: Nguon = {}, eventId = ma()) =>
  goi(guiFormWeb, "/api/leads", { parentName: `${P} PH BM`, phone: sdt, source: "lien-he", eventId, consentMarketing: false, dongYChinhSachBaoMat: true }, o);
const phieuQua = (sdt: string, tuVan: boolean, o: Nguon = {}) =>
  goi(nhanQuaRoute, "/api/goc-gia-dinh/nhan-qua", { nguon: "tu-sach", hoTen: `${P} PH BM`, soDienThoai: sdt, dongY: { xuLy: true, nhanTin: false, tuVan }, thanhPho: null, phuong: null, nguCanh: "sau-tro-choi", bay: "" }, o);

const phieu = (sdt: string): PhieuLead => ({ hoTen: `${P} PH BM`, soDienThoai: sdtChuan(sdt), diaChi: null, tiepThi: false, nguon: "tu-sach", nguCanh: null });
const chiQua: DongYGhi = { nhanTin: false, tuVan: false, nguon: "tu-sach", boQua: { nguon: "tu-sach", phienBan: "1" }, vanBan: null };
async function leadChiNhanQua(sdt: string) {
  REQ.h = new Headers();
  return (await taoLeadTuCong(phieu(sdt), null, () => NOW, chiQua)).leadId;
}
const cuaSdt = (sdt: string) => db.lead.findMany({ where: { phone: { in: [sdt, sdtChuan(sdt)] } }, orderBy: { createdAt: "asc" } });
const doc = (id: string) => db.lead.findUniqueOrThrow({ where: { id }, select: { familyConsentStage: true, familyConsultConsentAt: true, assignedToId: true } });
const vetBac = (leadId: string) =>
  db.auditLog.findMany({ where: { entityType: "Lead", entityId: leadId, changedFields: { has: "familyConsentStage" } }, orderBy: { createdAt: "asc" } });

describeDb("[GGD-BM] bảo mật cổng đồng ý", () => {
  beforeAll(async () => {
    await assertCiTest();
    await don();
  });
  beforeEach(async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CI", "");
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    process.env.DISC_ENABLED = "true"; // W15: luồng DISC MỚI theo cờ riêng (cần DISC_ENABLED) — ca này là S4 (cả hai bật), y như trước W15
    process.env.DISC_MOI_ENABLED = "true";
    process.env.TU_SACH_ENABLED = "true";
    process.env.SUC_KHOE_ENABLED = "true";
    process.env.DISC_ENABLED = "true";
    await damBaoDanhMucGoc(db);
    await datCoNguon(CO_NGUON_DAY_DU, {});
    clearSettingsCache();
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await don();
    await db.$disconnect();
  });

  describe("[GGD-BM-01] /api/leads: chỉ yêu cầu từ trang của mình mới nâng bậc", () => {
    it.each([
      ["Origin lạ + cross-site", { origin: KE_XAU, sfs: "cross-site" }],
      ["Origin lạ, trình duyệt cũ không gửi Sec-Fetch-Site", { origin: KE_XAU }],
      ["subdomain anh em (same-site)", { origin: "https://cdn.satarobo.vn", sfs: "same-site" }],
      ["thiếu Origin", { origin: null }],
      ["Origin «null» (khung cách ly)", { origin: "null" }],
      ["cross-site kèm form text/plain", { origin: KE_XAU, sfs: "cross-site", kieu: "text/plain" }],
    ] as const)("%s ⇒ giữ bậc, không chia, ghi vết «không xác minh được»; phản hồi y hệt lượt hợp lệ", async (_t, o) => {
      const sdt = sdtMoi();
      const id = await leadChiNhanQua(sdt);
      const xau = await formWeb(sdt, o);
      expect(await doc(id)).toEqual({ familyConsentStage: "TAI_LIEU", familyConsultConsentAt: null, assignedToId: null });
      const ghiChu = await db.leadActivity.findMany({ where: { leadId: id, content: { contains: "không xác minh được" } } });
      expect(ghiChu).toHaveLength(1);
      const doiChung = await formWeb(sdtMoi());
      expect([xau.status, xau.than]).toEqual([doiChung.status, doiChung.than]);
    });

    it("vết «không xác minh được» có trần: gửi dồn không làm ngập hồ sơ", async () => {
      const sdt = sdtMoi();
      const id = await leadChiNhanQua(sdt);
      for (let i = 0; i < 8; i++) await formWeb(sdt, { origin: KE_XAU, sfs: "cross-site" });
      expect(await db.leadActivity.count({ where: { leadId: id, content: { contains: "không xác minh được" } } })).toBe(1);
    });

    it.each([
      ["Sec-Fetch-Site same-origin", { sfs: "same-origin" }],
      ["trình duyệt cũ: chỉ có Origin trùng Host", {}],
    ] as const)("ĐỐI CHỨNG DƯƠNG %s ⇒ nâng bậc, vết đủ IP / User-Agent / mã lượt / kênh", async (_t, o) => {
      const sdt = sdtMoi();
      const id = await leadChiNhanQua(sdt);
      const eventId = ma();
      await formWeb(sdt, { ...o, ip: "203.0.113.77" }, eventId);
      expect((await doc(id)).familyConsentStage).toBe("TU_VAN");
      const vet = (await vetBac(id)).at(-1)!;
      expect(vet.ip).toBe("203.0.113.77");
      expect(vet.userAgent).toBe(UA);
      expect(vet.newValues).toMatchObject({ familyConsentStage: "TU_VAN", kenh: "form-web", maLuot: eventId, subjectVerified: false });
      expect(JSON.stringify(vet.newValues)).toMatch(/"luc":"\d{4}-/);
    });
  });

  describe("[GGD-BM-04] cờ V2 TẮT: de-lai và disc/luu nhận yêu cầu y như cũ, nhưng không đường nào nâng bậc", () => {
    const CU = [
      ["không Origin (client ngoài trình duyệt)", { origin: null }],
      ["form text/plain cross-site", { origin: KE_XAU, sfs: "cross-site", kieu: "text/plain" }],
    ] as const;
    const deLai = (sdt: string, o: Nguon) =>
      goi(deLaiRoute as never, "/api/cong-thong-tin/de-lai", { hoTen: `${P} PH BM`, soDienThoai: sdt, thanhPho: "Tp Đà Nẵng", phuong: "Phường Hải Châu", soNha: null, dongY: { xuLyHoSo: true, tiepThi: true, tuVan: true }, nguon: "tu-sach", nguCanh: null }, o);
    beforeEach(() => {
      process.env.GOC_GIA_DINH_V2_ENABLED = "false";
      delete process.env.DISC_MOI_ENABLED; // W15: S1 (cả hai tắt), y như ca «V2 tắt» trước W15
    });
    afterAll(() => {
      process.env.GOC_GIA_DINH_V2_ENABLED = "true";
      process.env.DISC_ENABLED = "true"; // W15: luồng DISC MỚI theo cờ riêng (cần DISC_ENABLED) — ca này là S4 (cả hai bật), y như trước W15
      process.env.DISC_MOI_ENABLED = "true";
    });

    it.each(CU)("%s ⇒ không có 415/403 mới; lead chỉ-nhận-quà giữ bậc, không chia — kể cả khi thân tự khai «đồng ý tư vấn»", async (_t, o) => {
      const sdt = sdtMoi();
      const id = await leadChiNhanQua(sdt);
      expect((await deLai(sdt, o)).status).toBe(200);
      expect(await doc(id)).toEqual({ familyConsentStage: "TAI_LIEU", familyConsultConsentAt: null, assignedToId: null });
      // disc/luu: nguồn gửi không làm phản hồi khác đi — y hệt lượt từ chính trang.
      const [la, cuaMinh] = [await goi(discLuuRoute as never, "/api/disc/luu", {}, o), await goi(discLuuRoute as never, "/api/disc/luu", {}, { sfs: "same-origin" })];
      expect([la.status, la.than]).toEqual([cuaMinh.status, cuaMinh.than]);
      expect([403, 415]).not.toContain(la.status);
      expect(await vetBac(id)).toHaveLength(1); // chỉ dòng đồng ý lúc nhận quà
    });

    it("số có hồ sơ chỉ-quà đã xoá ⇒ lead mới vẫn thừa kế bậc, không chia", async () => {
      const sdt = sdtMoi();
      const cu = await leadChiNhanQua(sdt);
      await db.lead.update({ where: { id: cu }, data: { deletedAt: new Date() } });
      expect((await deLai(sdt, CU[0][1])).status).toBe(200);
      const moi = (await cuaSdt(sdt)).filter((l) => l.id !== cu);
      expect(moi).toHaveLength(1);
      expect(moi[0]).toMatchObject({ familyConsentStage: "TAI_LIEU", assignedToId: null });
    });

    it("nhan-qua: cờ tắt vẫn 404 như trước", async () => {
      expect((await phieuQua(sdtMoi(), true, { origin: null })).status).toBe(404);
    });
  });

  describe("[GGD-BM-03] /api/leads tạo hồ sơ MỚI cho số có hồ sơ chỉ-quà đã đóng", () => {
    async function soCoHoSoDaXoa() {
      const sdt = sdtMoi();
      const id = await leadChiNhanQua(sdt);
      await db.lead.update({ where: { id }, data: { deletedAt: new Date() } });
      return { sdt, id };
    }
    const dangKyKhoa = (sdt: string, o: Nguon = {}, eventId = ma()) =>
      goi(guiFormWeb, "/api/leads", { parentName: `${P} PH BM`, phone: sdt, source: "sata4", eventId, consentMarketing: false, dongYChinhSachBaoMat: true }, o);
    const hoSoMoi = async (sdt: string, cuId: string) => (await cuaSdt(sdt)).filter((l) => l.id !== cuId);

    it("gửi từ trang lạ ⇒ lead vẫn được TẠO (không đổi hành vi) nhưng giữ bậc, không chia, KHÔNG gửi thư báo mang số điện thoại", async () => {
      const cu = await soCoHoSoDaXoa();
      THU.gui.mockClear();
      const r = await dangKyKhoa(cu.sdt, { origin: KE_XAU, sfs: "cross-site" });
      expect(r.status).toBe(200);
      const moi = await hoSoMoi(cu.sdt, cu.id);
      expect(moi).toHaveLength(1);
      expect(moi[0]).toMatchObject({ familyConsentStage: "TAI_LIEU", familyConsultConsentAt: null, assignedToId: null });
      expect(await db.staffNotification.count({ where: { entityId: moi[0]!.id } })).toBe(0);
      expect(THU.gui).not.toHaveBeenCalled();
    });

    it("ĐỐI CHỨNG DƯƠNG: gửi từ chính trang ⇒ hồ sơ mới «đồng ý tư vấn», vết đủ, thư báo vẫn gửi", async () => {
      const cu = await soCoHoSoDaXoa();
      THU.gui.mockClear();
      const eventId = ma();
      await dangKyKhoa(cu.sdt, { sfs: "same-origin", ip: "203.0.113.88" }, eventId);
      const [moi] = await hoSoMoi(cu.sdt, cu.id);
      expect(moi!.familyConsentStage).toBe("TU_VAN");
      const vet = (await vetBac(moi!.id))[0]!;
      expect([vet.ip, vet.userAgent]).toEqual(["203.0.113.88", UA]);
      expect(vet.newValues).toMatchObject({ familyConsentStage: "TU_VAN", kenh: "form-web", maLuot: eventId, subjectVerified: false, thuaKeTu: cu.id });
      expect(THU.gui).toHaveBeenCalledTimes(1);
    });

    it("ĐỐI CHỨNG: số chưa từng có hồ sơ, gửi từ trang lạ (đối tác gọi) ⇒ lead thường y như trước", async () => {
      const sdt = sdtMoi();
      THU.gui.mockClear();
      await dangKyKhoa(sdt, { origin: KE_XAU, sfs: "cross-site" });
      const [moi] = await cuaSdt(sdt);
      expect(moi!.familyConsentStage).toBeNull();
      expect(THU.gui).toHaveBeenCalledTimes(1);
    });
  });

  describe("[GGD-BM-02] phiếu nhận quà · hộp để lại thông tin · lưu DISC: từ chối yêu cầu không phải của mình TRƯỚC mọi việc", () => {
    const XAU = [
      ["form text/plain cross-site", { origin: KE_XAU, sfs: "cross-site", kieu: "text/plain" }, 415],
      ["urlencoded", { kieu: "application/x-www-form-urlencoded" }, 415],
      ["JSON từ trang lạ", { origin: KE_XAU, sfs: "cross-site" }, 403],
      ["trình duyệt cũ, Origin lạ", { origin: KE_XAU }, 403],
      ["subdomain anh em", { origin: "https://cdn.satarobo.vn", sfs: "same-site" }, 403],
      ["thiếu Origin", { origin: null }, 403],
    ] as const;

    it.each(XAU)("nhan-qua · %s ⇒ không lead, không đổi bậc, không thẻ quà", async (_t, o, status) => {
      const sdtCu = sdtMoi();
      const id = await leadChiNhanQua(sdtCu);
      const sdtMoiTinh = sdtMoi();
      for (const sdt of [sdtCu, sdtMoiTinh]) {
        const r = await phieuQua(sdt, true, o);
        expect(r.status).toBe(status);
        expect(r.cookie).toBeNull();
      }
      expect(await doc(id)).toEqual({ familyConsentStage: "TAI_LIEU", familyConsultConsentAt: null, assignedToId: null });
      expect(await cuaSdt(sdtMoiTinh)).toEqual([]);
    });

    it.each(XAU)("de-lai và disc/luu · %s ⇒ từ chối", async (_t, o, status) => {
      expect((await goi(deLaiRoute as never, "/api/cong-thong-tin/de-lai", {}, o)).status).toBe(status);
      expect((await goi(discLuuRoute as never, "/api/disc/luu", {}, o)).status).toBe(status);
    });

    it.each([
      ["Sec-Fetch-Site same-origin", { sfs: "same-origin" }],
      ["chỉ Origin trùng Host", {}],
      ["JSON có charset", { kieu: "application/json; charset=utf-8" }],
      ["host TEST", { origin: "https://test.satarobo.vn" }],
    ] as const)("ĐỐI CHỨNG DƯƠNG %s ⇒ cấp quà, đồng ý tư vấn được ghi kèm vết đủ", async (_t, o) => {
      const sdt = sdtMoi();
      const headers = o && "origin" in o && o.origin === "https://test.satarobo.vn" ? { ...o } : o;
      const res = await (async () => {
        if ((headers as Nguon).origin === "https://test.satarobo.vn") {
          // Cùng nguồn gốc ở host khác: Host đi theo Origin (proxy chuyển đúng Host khách gọi).
          const h = { ...dauHeader(headers as Nguon), host: "test.satarobo.vn" };
          REQ.h = new Headers(h);
          const r = await nhanQuaRoute(new NextRequest("https://test.satarobo.vn/api/goc-gia-dinh/nhan-qua", { method: "POST", headers: h, body: JSON.stringify({ nguon: "tu-sach", hoTen: `${P} PH BM`, soDienThoai: sdt, dongY: { xuLy: true, nhanTin: false, tuVan: true }, thanhPho: null, phuong: null, nguCanh: null, bay: "" }) }));
          return { status: r.status, cookie: r.headers.get("set-cookie") };
        }
        return phieuQua(sdt, true, headers as Nguon);
      })();
      expect(res.status).toBe(200);
      expect(res.cookie).toContain("sr_qua=");
      const [lead] = await cuaSdt(sdt);
      expect(lead!.familyConsentStage).toBe("TU_VAN");
      const vet = (await vetBac(lead!.id))[0]!;
      expect(vet.userAgent).toBe(UA);
      expect(vet.ip).toMatch(/^203\.0\.113\./);
      expect(vet.newValues).toMatchObject({ kenh: "phieu-nhan-qua", subjectVerified: false });
      expect((vet.newValues as { maLuot?: string }).maLuot).toBeTruthy();
    });
  });
});
