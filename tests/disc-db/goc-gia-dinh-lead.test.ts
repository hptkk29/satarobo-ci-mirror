// @vitest-environment node
/**
 * [GGD-DB-*] Góc gia đình V2 trên Postgres THẬT: lead chỉ xin quà không được chia / không chuông / không SLA; đối chứng dương lead có
 * đồng ý tư vấn được chia và SLA thấy; trùng SĐT; nâng bậc sau; lead thường cũ không đổi; đường DISC theo cờ.
 *
 * SLA: mỗi ca ĐẶT SẴN người nhận (adminId) cho lead đang xét — `runSlaCheck` bỏ qua lead không người nhận, nên thiếu bước này ca âm là rỗng.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "../../lib/db";
import { taoLeadTuCong, type PhieuLead } from "../../lib/cong-thong-tin/tao-lead";
import type { DongYGhi } from "../../lib/goc-gia-dinh/server/dong-y";
import { PHIEN_BAN_DONG_Y, VAN_BAN_DONG_Y } from "../../lib/goc-gia-dinh/hop-dong";
import { runSlaCheck } from "../../lib/crm/sla";
import { taoCongCrmThat } from "../../lib/disc/crm-that";
import { layCoSoNhanLead } from "../../lib/lead/chia-theo-phuong-ghi";
import { clearSettingsCache } from "../../lib/settings/service";
import { CO_NGUON_DAY_DU, damBaoDanhMucGoc, datCoNguon } from "../lead-intake/_nguon-fixture";
import { NOW, P, RUN, assertCiTest, dauVao, depLuu, don, luu, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const EMAIL = "ggd-sale-";
const TUONG_LAI = new Date("2027-06-01T00:00:00.000Z");
const envCu = process.env.GOC_GIA_DINH_V2_ENABLED;

const phieu = (sdt: string, hoTen = `${P} PH GGD`): PhieuLead => ({ hoTen, soDienThoai: sdtChuan(sdt), diaChi: null, tiepThi: false, nguon: "tu-sach", nguCanh: null });
const dongY = (o: Partial<DongYGhi> = {}): DongYGhi => ({
  nhanTin: false,
  tuVan: false,
  nguon: "tu-sach",
  boQua: { nguon: "tu-sach", phienBan: "1" },
  vanBan: { phienBan: PHIEN_BAN_DONG_Y, ...VAN_BAN_DONG_Y },
  ...o,
});
const gui = (sdt: string, d?: DongYGhi) => taoLeadTuCong(phieu(sdt), null, () => NOW, d);
const doc = (id: string) =>
  db.lead.findUniqueOrThrow({
    where: { id },
    select: { assignedToId: true, parentName: true, consentMarketing: true, familyConsentStage: true, familyConsultConsentAt: true, familyGifts: true },
  });
const chuong = (leadId: string) => db.staffNotification.count({ where: { entityId: leadId } });
const sla = (leadId: string) => db.staffNotification.count({ where: { dedupeKey: { startsWith: "sla:", endsWith: leadId } } });
const vet = (leadId: string) =>
  db.auditLog.findMany({ where: { entityType: "Lead", entityId: leadId, reason: "Đồng ý ở biểu mẫu Góc gia đình" }, orderBy: { createdAt: "asc" } });
const soLanChia = (leadId: string) => db.auditLog.count({ where: { entityType: "Lead", entityId: leadId, action: "lead.assign" } });

async function donSale(): Promise<void> {
  const us = await db.user.findMany({ where: { email: { startsWith: EMAIL } }, select: { id: true } });
  const uid = us.map((u) => u.id);
  await db.staffNotification.deleteMany({ where: { userId: { in: uid } } });
  await db.lead.updateMany({ where: { OR: [{ assignedToId: { in: uid } }, { adminId: { in: uid } }] }, data: { assignedToId: null, adminId: null } });
  await db.leadAssignmentLog.deleteMany({ where: { assignedToId: { in: uid } } });
  await db.leadRotationTurn.deleteMany({ where: { userId: { in: uid } } });
  await db.user.deleteMany({ where: { id: { in: uid } } });
}

describeDb("[GGD-DB] cổng «không gọi» trên DB thật", () => {
  let nguoiNhan = "";
  /** Đặt người nhận cảnh báo cho lead rồi chạy SLA ở mốc tương lai xa. */
  const chaySlaCho = async (leadId: string) => {
    await db.lead.update({ where: { id: leadId }, data: { adminId: nguoiNhan } });
    await runSlaCheck(TUONG_LAI);
    return sla(leadId);
  };

  beforeAll(async () => {
    await assertCiTest();
    await don();
    await donSale();
    const cs = await layCoSoNhanLead();
    expect(cs.length).toBeGreaterThanOrEqual(1);
    // Một Sale ở MỖI cơ sở nhận lead: đối chứng dương phải chia được dù vòng chia chọn cơ sở nào.
    for (const [i, c] of cs.entries()) {
      const u = await db.user.create({
        data: { name: `${P} Sale GGD ${i}`, email: `${EMAIL}${i}-${Date.now()}@example.test`, role: "SALES_CSM", roles: ["SALES_CSM"], centerId: c.id, isActive: true },
        select: { id: true },
      });
      nguoiNhan ||= u.id;
    }
  });
  beforeEach(async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    process.env.DISC_ENABLED = "true"; // W15: luồng DISC MỚI theo cờ riêng (cần DISC_ENABLED) — ca này là S4 (cả hai bật), y như trước W15
    process.env.DISC_MOI_ENABLED = "true";
    await damBaoDanhMucGoc(db);
    await datCoNguon(CO_NGUON_DAY_DU, {});
    clearSettingsCache();
  });
  afterEach(() => {
    if (envCu === undefined) delete process.env.GOC_GIA_DINH_V2_ENABLED;
    else process.env.GOC_GIA_DINH_V2_ENABLED = envCu;
    delete process.env.DISC_MOI_ENABLED;
  });
  afterAll(async () => {
    await donSale();
    await don();
    await db.$disconnect();
  });

  it.each([
    ["TAI_LIEU", false],
    ["NHAN_TIN", true],
  ])("[GGD-DB-01] lead mới %s ⇒ không chủ, không chuông, SLA không báo; có vết đồng ý", async (bac, nhanTin) => {
    const kq = await gui(sdtMoi(), dongY({ nhanTin }));
    expect(await doc(kq.leadId)).toMatchObject({ assignedToId: null, consentMarketing: false, familyConsentStage: bac, familyConsultConsentAt: null, familyGifts: ["tu-sach"] });
    expect(await chuong(kq.leadId)).toBe(0);
    expect(await soLanChia(kq.leadId)).toBe(0);
    expect(await chaySlaCho(kq.leadId)).toBe(0);
    const v = await vet(kq.leadId);
    expect(v).toHaveLength(1);
    expect(v[0]!.newValues).toMatchObject({ subjectVerified: false, phienBanDongY: PHIEN_BAN_DONG_Y, boQua: "tu-sach", phienBanBoQua: "1", dongY: { nhanTin, tuVan: false } });
  });

  it("[GGD-DB-02] ĐỐI CHỨNG DƯƠNG: có đồng ý tư vấn ⇒ được chia, có chuông, SLA thấy", async () => {
    const kq = await gui(sdtMoi(), dongY({ tuVan: true }));
    const l = await doc(kq.leadId);
    expect(l.familyConsentStage).toBe("TU_VAN");
    expect(l.familyConsultConsentAt).toEqual(NOW);
    expect(l.assignedToId).not.toBeNull();
    expect(await chuong(kq.leadId)).toBeGreaterThan(0);
    expect(await chaySlaCho(kq.leadId)).toBeGreaterThan(0);
  });

  it("[GGD-DB-03] lead thường (không đồng ý V2 — cờ tắt) ⇒ bậc NULL, chia và SLA y như cũ", async () => {
    const kq = await gui(sdtMoi());
    expect(await doc(kq.leadId)).toMatchObject({ familyConsentStage: null, familyGifts: [] });
    expect((await doc(kq.leadId)).assignedToId).not.toBeNull();
    expect(await chaySlaCho(kq.leadId)).toBeGreaterThan(0);
  });

  it("[GGD-DB-04] trùng SĐT: cộng dồn quà không lặp, không hạ bậc, mỗi lượt một vết, không ghi đè tên", async () => {
    const sdt = sdtMoi();
    const a = await gui(sdt, dongY({ nhanTin: true }));
    const b = await taoLeadTuCong(phieu(sdt, `${P} Tên Khác`), null, () => NOW, dongY({ nguon: "disc", boQua: { nguon: "disc", phienBan: "1" } }));
    await gui(sdt, dongY());
    expect(b.leadId).toBe(a.leadId);
    expect(await doc(a.leadId)).toMatchObject({ familyConsentStage: "NHAN_TIN", familyGifts: ["tu-sach", "disc"], parentName: `${P} PH GGD`, assignedToId: null });
    expect(await vet(a.leadId)).toHaveLength(3);
  });

  it("[GGD-DB-05] nâng lên TƯ VẤN sau ⇒ chia ĐÚNG MỘT lần, kể cả hai lượt đua nhau", async () => {
    const sdt = sdtMoi();
    const a = await gui(sdt, dongY());
    await Promise.all([gui(sdt, dongY({ tuVan: true })), gui(sdt, dongY({ tuVan: true }))]);
    const l = await doc(a.leadId);
    expect(l.familyConsentStage).toBe("TU_VAN");
    expect(l.assignedToId).not.toBeNull();
    expect(await soLanChia(a.leadId)).toBe(1);
    expect(await db.leadActivity.count({ where: { leadId: a.leadId, content: { startsWith: "Phụ huynh VỪA đồng ý" } } })).toBe(1);
    await gui(sdt, dongY({ tuVan: true }));
    expect(await soLanChia(a.leadId)).toBe(1);
    expect((await doc(a.leadId)).assignedToId).toBe(l.assignedToId);
  });

  it("[GGD-DB-06] lead đang đi tuyển sinh thường (NULL) giữ NULL dù lượt quà không tích tư vấn", async () => {
    const sdt = sdtMoi();
    const a = await gui(sdt);
    const truoc = await doc(a.leadId);
    await gui(sdt, dongY());
    expect(await doc(a.leadId)).toMatchObject({ familyConsentStage: null, assignedToId: truoc.assignedToId, familyGifts: ["tu-sach"] });
    expect(await vet(a.leadId)).toHaveLength(1);
  });

  it("[GGD-DB-07] phiếu quà không tên, nguồn disc ⇒ «Phụ huynh»", async () => {
    const sdt = sdtMoi();
    const kq = await taoLeadTuCong({ ...phieu(sdt, ""), nguon: "disc" }, null, () => NOW, dongY({ nguon: "disc" }));
    expect((await doc(kq.leadId)).parentName).toBe("Phụ huynh");
  });

  it("[GGD-DB-08] đường DISC, cờ BẬT: lưu bài ⇒ TAI_LIEU, không chia; cờ TẮT: bậc NULL và được chia như cũ", async () => {
    const bat = await luu(dauVao(sdtMoi()), depLuu(taoCongCrmThat(() => NOW)));
    expect(bat.ok).toBe(true);
    const idBat = (await db.discSubmission.findUniqueOrThrow({ where: { id: (bat as { submissionId: string }).submissionId }, select: { leadId: true } })).leadId!;
    expect(await doc(idBat)).toMatchObject({ familyConsentStage: "TAI_LIEU", assignedToId: null });
    expect(await chaySlaCho(idBat)).toBe(0);

    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    delete process.env.DISC_MOI_ENABLED; // W15: S1 (cả hai tắt), y như ca «V2 tắt» trước W15
    const tat = await luu(dauVao(sdtMoi()), depLuu(taoCongCrmThat(() => NOW)));
    const idTat = (await db.discSubmission.findUniqueOrThrow({ where: { id: (tat as { submissionId: string }).submissionId }, select: { leadId: true } })).leadId!;
    const l = await doc(idTat);
    expect(l.familyConsentStage).toBeNull();
    expect(l.assignedToId).not.toBeNull();
  });
});
