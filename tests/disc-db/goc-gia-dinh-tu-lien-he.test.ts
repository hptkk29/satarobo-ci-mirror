// @vitest-environment node
/**
 * [GGD-LH-*] Lead chỉ-nhận-quà mà PHỤ HUYNH tự liên hệ ⇒ quay lại tuyển sinh (DB thật). Đối chứng âm: lượt không phải lời đề nghị
 * (import, gửi lại, webhook không rõ nguồn) giữ nguyên «không gọi». Kèm: ưu tiên link Sale của lượt đầu, chuyển cơ sở, lời nhắc gọi.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Mỗi lượt một IP (dải tài liệu RFC 5737) để trần gửi theo IP không chặn ca sau.
const ip = vi.hoisted(() => ({ n: 0 }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": `198.51.100.${(ip.n += 1) % 250}`, "x-real-ip": `198.51.100.${ip.n % 250}` }),
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("@/lib/tracking", () => ({ sendMetaCapi: vi.fn(async () => undefined), sendGa4Event: vi.fn(async () => undefined) }));

import { NextRequest } from "next/server";
import { db } from "../../lib/db";
import { POST as guiFormWeb } from "../../app/api/leads/route";
import { ingestIntakeLead } from "../../lib/lead/intake/ingest";
import { ingestLead } from "../../lib/lead/ingest";
import type { MappedLead } from "../../lib/lead/intake/types";
import { taoLeadTuCong, type PhieuLead } from "../../lib/cong-thong-tin/tao-lead";
import { chiaChoLead } from "../../lib/lead/assign-lead";
import { reassignForCenter } from "../../lib/lead/auto-assign";
import type { DongYGhi } from "../../lib/goc-gia-dinh/server/dong-y";
import { getPendingTasks } from "../../lib/pending-tasks";
import { resolveActor } from "../../lib/auth/actor";
import { runSlaCheck } from "../../lib/crm/sla";
import { layCoSoNhanLead } from "../../lib/lead/chia-theo-phuong-ghi";
import { sinhToken } from "../../lib/affiliate/token";
import { KHONG_CO_TIN_HIEU_NGUON } from "../../lib/nguon/tin-hieu";
import { clearSettingsCache } from "../../lib/settings/service";
import { CO_NGUON_DAY_DU, damBaoDanhMucGoc, datCoNguon } from "../lead-intake/_nguon-fixture";
import { NOW, P, RUN, assertCiTest, don, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const MA = "GGDLH";
const HOST = "ggdlh.example.test";
const ORIGIN = `https://${HOST}`;
let n = 0;
const ma = (t: string) => `${MA}_${t}${Date.now().toString(36).toUpperCase()}${(n += 1)}`;

const phieu = (sdt: string): PhieuLead => ({ hoTen: `${P} PH LH`, soDienThoai: sdtChuan(sdt), diaChi: null, tiepThi: false, nguon: "tu-sach", nguCanh: null });
const chiNhanQua: DongYGhi = { nhanTin: false, tuVan: false, nguon: "tu-sach", boQua: { nguon: "tu-sach", phienBan: "1" }, vanBan: null };
const nhanQua = (sdt: string, cookie: string | null = null) =>
  taoLeadTuCong(phieu(sdt), cookie ? { cookieGioiThieu: cookie, origin: ORIGIN } : null, () => NOW, chiNhanQua);

const doc = (id: string) =>
  db.lead.findUniqueOrThrow({ where: { id }, select: { assignedToId: true, assignmentSource: true, familyConsentStage: true, centerId: true } });
const vetNang = (leadId: string) => db.auditLog.findMany({ where: { entityType: "Lead", entityId: leadId, reason: { startsWith: "Nâng lên tư vấn do phụ huynh liên hệ qua" } } });
const soLanChia = (leadId: string) => db.auditLog.count({ where: { entityType: "Lead", entityId: leadId, action: "lead.assign" } });

const formWeb = (sdt: string, centerId: string | null = null) =>
  guiFormWeb(
    new NextRequest("http://localhost/api/leads", {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: JSON.stringify({
        parentName: `${P} PH tự gửi form`,
        phone: sdt,
        source: "lien-he",
        eventId: ma("EV"),
        consentMarketing: false,
        dongYChinhSachBaoMat: true,
        ...(centerId ? { centerId } : {}),
      }),
    }),
  );

const mapped = (sdt: string): MappedLead => ({
  parentName: `${P} PH intake`,
  phone: sdt,
  email: null,
  centerHint: null,
  children: [],
  childName: null,
  employeeCode: null,
  noteLines: [],
  externalId: null,
  consentMarketing: false,
  warnings: [],
});

describeDb("[GGD-LH] phụ huynh tự liên hệ", () => {
  let cs: string[] = [];
  const saleTheoCoSo = new Map<string, string>();

  async function donRieng(): Promise<void> {
    const parties = (await db.affiliate.findMany({ where: { code: { startsWith: MA } }, select: { id: true } })).map((x) => x.id);
    await db.affiliateReferral.deleteMany({ where: { partyId: { in: parties } } });
    await db.affiliateTrackingAsset.deleteMany({ where: { partyId: { in: parties } } });
    await db.affiliateMembership.deleteMany({ where: { partyId: { in: parties } } });
    const camp = (await db.affiliateCampaign.findMany({ where: { code: { startsWith: MA } }, select: { id: true } })).map((c) => c.id);
    await db.affiliateCampaignSite.deleteMany({ where: { campaignId: { in: camp } } });
    await db.affiliateCampaign.deleteMany({ where: { id: { in: camp } } });
    const sites = (await db.affiliateSite.findMany({ where: { code: { startsWith: MA } }, select: { id: true } })).map((s) => s.id);
    await db.affiliateLandingPage.deleteMany({ where: { siteId: { in: sites } } });
    await db.affiliateSite.deleteMany({ where: { id: { in: sites } } });
    await db.affiliate.deleteMany({ where: { id: { in: parties } } });
    await db.leadSourceGroup.deleteMany({ where: { code: { startsWith: MA } } });
    const uid = (await db.user.findMany({ where: { email: { startsWith: "ggdlh-" } }, select: { id: true } })).map((u) => u.id);
    await db.staffNotification.deleteMany({ where: { userId: { in: uid } } });
    await db.lead.updateMany({ where: { OR: [{ assignedToId: { in: uid } }, { adminId: { in: uid } }] }, data: { assignedToId: null, adminId: null } });
    await db.leadAssignmentLog.deleteMany({ where: { assignedToId: { in: uid } } });
    await db.leadRotationTurn.deleteMany({ where: { userId: { in: uid } } });
    await db.user.deleteMany({ where: { id: { in: uid } } });
    await db.employee.deleteMany({ where: { employeeCode: { startsWith: "GGDLH-" } } });
  }

  async function taoSale(centerId: string, employeeId: string | null = null): Promise<string> {
    const h = ma("U");
    const u = await db.user.create({
      data: { name: `${P} ${h}`, email: `ggdlh-${h.toLowerCase()}@example.test`, role: "SALES_CSM", roles: ["SALES_CSM"], centerId, employeeId, isActive: true },
      select: { id: true },
    });
    return u.id;
  }

  /** Sale có link giới thiệu hợp lệ trên website fixture. */
  async function dungLinkSale(centerId: string) {
    const h = ma("X");
    const emp = await db.employee.create({ data: { employeeCode: `GGDLH-${h}`, fullName: `${P} NV ${h}`, jobTitle: "SALES_CSM", department: "KINH_DOANH" } });
    const userId = await taoSale(centerId, emp.id);
    const nhom = await db.leadSourceGroup.create({
      data: { code: ma("S"), name: `Nguồn ${h}`, sourceType: "REFERRAL", referrerRequirement: "NONE", sortOrder: 900, status: "ACTIVE", selectable: true },
    });
    const site = await db.affiliateSite.create({
      data: { code: ma("W"), name: `Web ${h}`, baseUrl: ORIGIN, allowedDomains: [HOST], status: "ACTIVE", trackingEnabled: true, landingPages: { create: { pathPattern: "/tu-sach", isActive: true } } },
    });
    const campaign = await db.affiliateCampaign.create({
      data: { code: ma("C"), name: `Campaign ${h}`, status: "ACTIVE", cookieWindowDays: 30, protectWindowDays: 90, allowSelfReferral: false, defaultSourceGroupId: nhom.id, sites: { create: { siteId: site.id } } },
    });
    const doiTac = await db.affiliate.create({ data: { code: ma("D"), name: `Đối tác ${h}`, status: "ACTIVE", isActive: true, employeeId: emp.id } });
    const mem = await db.affiliateMembership.create({ data: { partyId: doiTac.id, campaignId: campaign.id, status: "ACTIVE", effectiveFrom: new Date("2026-01-01T00:00:00.000Z") } });
    const token = sinhToken();
    await db.affiliateTrackingAsset.create({
      data: { partyId: doiTac.id, membershipId: mem.id, campaignId: campaign.id, siteId: site.id, landingPath: "/tu-sach", publicToken: token, type: "LINK", status: "ACTIVE" },
    });
    return { userId, cookie: `${token}.${NOW.getTime()}` };
  }

  beforeAll(async () => {
    await assertCiTest();
    await don();
    await donRieng();
    cs = (await layCoSoNhanLead()).map((c) => c.id);
    expect(cs.length).toBeGreaterThanOrEqual(2);
    for (const c of cs) saleTheoCoSo.set(c, await taoSale(c));
  });
  beforeEach(async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    await damBaoDanhMucGoc(db);
    await datCoNguon(CO_NGUON_DAY_DU, {});
    await db.systemSetting.deleteMany({ where: { key: "affiliate.enabled" } });
    await db.systemSetting.create({ data: { key: "affiliate.enabled", valueJson: true } });
    clearSettingsCache();
  });
  afterAll(async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    await don();
    await donRieng();
    await db.$disconnect();
  });

  it("[GGD-LH-01] phiếu quà rồi gửi form /api/leads ⇒ được chia đúng một lần, SLA thấy, vết ghi đúng kênh, không mượn văn bản phiếu quà", async () => {
    const sdt = sdtMoi();
    const { leadId } = await nhanQua(sdt);
    expect((await doc(leadId)).assignedToId).toBeNull();

    expect((await formWeb(sdt, cs[0]!)).status).toBe(200);
    const l = await doc(leadId);
    expect(l.familyConsentStage).toBe("TU_VAN");
    expect(l.assignedToId).not.toBeNull();
    expect(l.centerId).toBe(cs[0]);
    const v = await vetNang(leadId);
    expect(v).toHaveLength(1);
    // Đúng bộ khoá này: không mượn phiên bản / hash văn bản của phiếu quà.
    expect(v[0]!.newValues).toEqual({ familyConsentStage: "TU_VAN", nangDo: "PHU_HUYNH_TU_LIEN_HE", kenh: "form-web", maLuot: expect.any(String), luc: expect.any(String), subjectVerified: false });
    await db.lead.update({ where: { id: leadId }, data: { adminId: l.assignedToId } });
    await runSlaCheck(new Date("2027-06-01T00:00:00.000Z"));
    expect(await db.staffNotification.count({ where: { dedupeKey: { startsWith: "sla:", endsWith: leadId } } })).toBeGreaterThan(0);

    const lanChia = await db.leadAssignmentLog.count({ where: { leadId } });
    await formWeb(sdt);
    expect((await doc(leadId)).assignedToId).toBe(l.assignedToId);
    expect(await db.leadAssignmentLog.count({ where: { leadId } })).toBe(lanChia);
    expect(await vetNang(leadId)).toHaveLength(1);
  });

  it("[GGD-LH-02] vượt trần dấu vết trùng (5/ngày) vẫn không bỏ rơi lời đề nghị", async () => {
    const sdt = sdtMoi();
    const thuong = sdtMoi();
    await formWeb(thuong);
    const { leadId } = await nhanQua(sdt);
    const rl = await import("../../lib/rate-limit");
    for (let i = 0; i < 5; i += 1) await rl.rateLimit({ key: `leads-dup:${leadId}`, max: 5, windowMs: 86_400_000 });
    await formWeb(sdt);
    expect((await doc(leadId)).familyConsentStage).toBe("TU_VAN");
  });

  it("[GGD-LH-03] intake CÓ lời đề nghị (quảng cáo Facebook; tin nhắn Messenger, kể cả đường chỉ ghi dấu vết) ⇒ được chia", async () => {
    const a = sdtMoi();
    const la = (await nhanQua(a)).leadId;
    await ingestIntakeLead(mapped(sdtChuan(a)), { source: "sale-form-app", chiGhiDauVetKhiTrung: false, phuHuynhTuLienHe: "quang-cao-facebook", tinHieuNguon: KHONG_CO_TIN_HIEU_NGUON });
    expect((await doc(la)).assignedToId).not.toBeNull();

    const b = sdtMoi();
    const lb = (await nhanQua(b)).leadId;
    await ingestIntakeLead(mapped(sdtChuan(b)), { source: "messenger-ai", chiGhiDauVetKhiTrung: true, phuHuynhTuLienHe: "tin-nhan-messenger", tinHieuNguon: KHONG_CO_TIN_HIEU_NGUON });
    expect((await doc(lb)).familyConsentStage).toBe("TU_VAN");
  });

  it("[GGD-LH-04] ÂM: gửi lại hệ thống / webhook không rõ nguồn / nhập tệp không cột Sale ⇒ vẫn không chia, SLA im", async () => {
    const sdt = sdtMoi();
    const { leadId } = await nhanQua(sdt);
    await ingestIntakeLead(mapped(sdtChuan(sdt)), { source: "sale-form", chiGhiDauVetKhiTrung: false, phuHuynhTuLienHe: null, tinHieuNguon: KHONG_CO_TIN_HIEU_NGUON });
    await ingestLead({ parentName: `${P} x`, phone: sdtChuan(sdt), source: "google-form", phuHuynhTuLienHe: null, tinHieuNguon: KHONG_CO_TIN_HIEU_NGUON });
    await chiaChoLead(leadId, { targetCenterId: cs[0]!, createdById: null, entryPoint: "IMPORT", explicitOwnerId: null });
    expect(await doc(leadId)).toMatchObject({ familyConsentStage: "TAI_LIEU", assignedToId: null });
    expect(await vetNang(leadId)).toHaveLength(0);
    expect(await soLanChia(leadId)).toBe(0);
    await db.lead.update({ where: { id: leadId }, data: { adminId: saleTheoCoSo.get(cs[0]!)! } });
    await runSlaCheck(new Date("2027-06-01T00:00:00.000Z"));
    expect(await db.staffNotification.count({ where: { dedupeKey: { startsWith: "sla:", endsWith: leadId } } })).toBe(0);
  });

  it("[GGD-LH-05] lượt đầu qua link Sale ⇒ khi nâng bậc lead về ĐÚNG Sale đó (AFFILIATE, không tiêu lượt); link ở lượt sau không cướp được", async () => {
    const chu = await dungLinkSale(cs[0]!);
    const sdt = sdtMoi();
    const { leadId } = await nhanQua(sdt, chu.cookie);
    expect((await doc(leadId)).assignedToId).toBeNull();
    const den_sau = await dungLinkSale(cs[0]!);
    await nhanQua(sdt, den_sau.cookie);
    const tong = async () => (await db.leadRotationTurn.aggregate({ _sum: { turns: true } }))._sum.turns ?? 0;
    const truoc = await tong();
    await formWeb(sdt);
    expect(await doc(leadId)).toMatchObject({ assignedToId: chu.userId, assignmentSource: "AFFILIATE", centerId: cs[0] });
    expect(await tong()).toBe(truoc);

    // Đường tích ô tư vấn ở phiếu quà đi cùng một lối chia.
    const sdt2 = sdtMoi();
    const l2 = (await nhanQua(sdt2, chu.cookie)).leadId;
    await taoLeadTuCong(phieu(sdt2), null, () => NOW, { ...chiNhanQua, tuVan: true });
    expect((await doc(l2)).assignedToId).toBe(chu.userId);
  });

  it("[GGD-LH-06] chuyển cơ sở: lead chỉ nhận quà không được tự chọn Sale; lead thường vẫn chọn được", async () => {
    const qua = (await nhanQua(sdtMoi())).leadId;
    expect(await reassignForCenter(cs[1]!, null, qua)).toBeNull();
    const thuong = (await taoLeadTuCong(phieu(sdtMoi()), null, () => NOW)).leadId;
    expect(await reassignForCenter(cs[1]!, null, thuong)).not.toBeNull();
  });

  it("[GGD-LH-07] lời nhắc gọi (getPendingTasks thật): bỏ lead chỉ nhận quà, GIỮ lead thường (NULL) và lead tư vấn", async () => {
    const qlId = await taoSale(cs[0]!);
    await db.user.update({ where: { id: qlId }, data: { role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] } });
    const dem = async () => {
      const nhom = await getPendingTasks({ id: qlId, role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"], centerId: null }, await resolveActor(qlId));
      return nhom.find((g) => g.type === "lead_followup")!.count;
    };
    const truoc = await dem();
    await nhanQua(sdtMoi());
    await taoLeadTuCong(phieu(sdtMoi()), null, () => NOW, { ...chiNhanQua, nhanTin: true });
    expect(await dem()).toBe(truoc);
    await taoLeadTuCong(phieu(sdtMoi()), null, () => NOW);
    await taoLeadTuCong(phieu(sdtMoi()), null, () => NOW, { ...chiNhanQua, tuVan: true });
    expect(await dem()).toBe(truoc + 2);
  });
});
