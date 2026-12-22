// @vitest-environment node
/**
 * [GGD-OD4-*] Cổng «không gọi» ở các cửa LÀM TAY / HÀNG LOẠT, trên DB thật, gọi đúng server action và service. Chỉ giả phiên đăng nhập,
 * kiểm quyền và `revalidatePath` — luật đồng ý là thứ đang kiểm.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const PHIEN = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/lib/auth", () => ({
  auth: async () => ({ user: { id: PHIEN.userId, name: "QL thử", email: "ql@example.test", role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"] } }),
}));
vi.mock("@/lib/auth/check-permission", () => ({ checkPermission: async () => true, canViewLeadPii: async () => true }));
vi.mock("@/lib/auth/quyen-tai-co-so", async (goc) => ({ ...(await goc<typeof import("@/lib/auth/quyen-tai-co-so")>()), coQuyenTaiCoSo: async () => true }));
vi.mock("next/cache", async (goc) => ({ ...(await goc<typeof import("next/cache")>()), revalidatePath: () => undefined, revalidateTag: () => undefined, updateTag: () => undefined }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));

import { db } from "../../lib/db";
import {
  addLeadTask,
  assignLeadToSaleAction,
  autoAssignLeadAction,
  autoAssignNewLeadAction,
  chiaLaiLeadAction,
  transferLead,
  updateLeadStatus,
  updateLeadFields,
} from "../../app/(admin)/admin/leads/actions";
import { ghiNhanYeuCauTuVanAction } from "../../app/(admin)/admin/leads/yeu-cau-tu-van-actions";
import { taoLeadTuCong, type PhieuLead } from "../../lib/cong-thong-tin/tao-lead";
import type { DongYGhi } from "../../lib/goc-gia-dinh/server/dong-y";
import { bulkReassignLeads, previewHandover } from "../../lib/lead-handover/service";
import { reassignOpenLeads } from "../../lib/lead/assign";
import { phanBoLaiLeadNguoi } from "../../lib/lead/nguoi-service";
import { assignSale, handoverLead } from "../../lib/crm/handover";
import { getPendingTasks } from "../../lib/pending-tasks";
import { POST as nhapTepSuKien } from "../../app/api/admin/import/leads/route";
import { LEAD_IMPORT_CENTER_HEADER, LEAD_IMPORT_SALE_HEADER } from "../../lib/lead/import";
import { NextRequest } from "next/server";
import { getSaleBoard } from "../../lib/crm/sale-board";
import { enrollLeadChild } from "../../lib/trial/service";
import { searchLopTrialCandidatesAction } from "../../app/(admin)/admin/lop-trial/_actions";
import { gopLead } from "../../lib/lead/gop-lead";
import { dongBoLeadTheoSdt } from "../../lib/portal/ghi-ho-so-ph";
import { dongBoTuHocVien } from "../../lib/students/dong-bo-lead-db";
import { chanSoanTinZalo } from "../../lib/integrations/zalocrm/chan-soan-tin";
import { ghiNguoiMuaHoaDon } from "../../lib/finance/hoa-don/ghi-nguoi-mua";
import { FORM_TRONG } from "../../lib/finance/hoa-don/form-nguoi-mua";
import { taoCongCrmThat } from "../../lib/disc/crm-that";
import { ingestIntakeLead, type IntakeContext } from "../../lib/lead/intake/ingest";
import * as XLSX from "xlsx";
import { POST as nhapDaDangKy } from "../../app/api/admin/import/leads/registered/route";
import { GHI_CHU_GIU_BAC } from "../../lib/goc-gia-dinh/server/ke-thua-bac";
import { resolveActor } from "../../lib/auth/actor";
import { layCoSoNhanLead } from "../../lib/lead/chia-theo-phuong-ghi";
import { KHONG_CO_TIN_HIEU_NGUON } from "../../lib/nguon/tin-hieu";
import { LY_DO_CHUA_VAO_TUYEN_SINH } from "../../lib/lead/cong-tuyen-sinh";
import { clearSettingsCache } from "../../lib/settings/service";
import { CO_NGUON_DAY_DU, damBaoDanhMucGoc, datCoNguon } from "../lead-intake/_nguon-fixture";
import { NOW, P, RUN, assertCiTest, don, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const EMAIL = "ggdod4-";
const phieu = (sdt: string): PhieuLead => ({ hoTen: `${P} PH OD4`, soDienThoai: sdtChuan(sdt), diaChi: null, tiepThi: false, nguon: "tu-sach", nguCanh: null });
const chiQua: DongYGhi = { nhanTin: false, tuVan: false, nguon: "tu-sach", boQua: { nguon: "tu-sach", phienBan: "1" }, vanBan: null };

describeDb("[GGD-OD4] cửa làm tay và hàng loạt", () => {
  let cs: string[] = [];
  let ql = "";
  let saleA = "";
  let saleB = "";
  let saleCs2 = "";
  let i = 0;

  const taoUser = async (role: "SALES_CSM" | "SUPER_ADMIN", centerId: string | null) => {
    i += 1;
    const u = await db.user.create({
      data: { name: `${P} U${i}`, email: `${EMAIL}${i}-${Date.now()}@example.test`, role, roles: [role], centerId, isActive: true },
      select: { id: true },
    });
    return u.id;
  };
  const leadQua = async (centerId: string | null = cs[0]!) => {
    const id = (await taoLeadTuCong(phieu(sdtMoi()), null, () => NOW, chiQua)).leadId;
    if (centerId) await db.lead.update({ where: { id }, data: { centerId } });
    return id;
  };
  const leadThuong = async () => {
    const id = (await taoLeadTuCong(phieu(sdtMoi()), null, () => NOW)).leadId;
    await db.lead.update({ where: { id }, data: { centerId: cs[0]!, assignedToId: saleA } });
    return id;
  };
  const doc = (id: string) =>
    db.lead.findUniqueOrThrow({ where: { id }, select: { assignedToId: true, centerId: true, status: true, familyConsentStage: true, familyGifts: true, deletedAt: true } });
  const chuong = (leadId: string) => db.staffNotification.count({ where: { entityId: leadId } });

  async function donRieng() {
    const uid = (await db.user.findMany({ where: { email: { startsWith: EMAIL } }, select: { id: true } })).map((u) => u.id);
    await db.staffNotification.deleteMany({ where: { userId: { in: uid } } });
    await db.lead.updateMany({ where: { OR: [{ assignedToId: { in: uid } }, { adminId: { in: uid } }] }, data: { assignedToId: null, adminId: null } });
    await db.leadAssignmentLog.deleteMany({ where: { assignedToId: { in: uid } } });
    await db.leadRotationTurn.deleteMany({ where: { userId: { in: uid } } });
    await db.trialClassV2.deleteMany({ where: { code: { startsWith: "GGDOD4" } } });
    await db.userOrgRole.deleteMany({ where: { userId: { in: uid } } });
    await db.user.deleteMany({ where: { id: { in: uid } } });
    // Sau khi lead đã được dọn: dòng quy nguồn của chúng còn trỏ vào nhân viên.
    const nvGia = (await db.employee.findMany({ where: { employeeCode: { startsWith: "GGDOD4NV" } }, select: { id: true } })).map((x) => x.id);
    await db.leadAttribution.deleteMany({ where: { referrerEmployeeId: { in: nvGia } } });
    await db.employee.deleteMany({ where: { id: { in: nvGia } } });
  }

  beforeAll(async () => {
    await assertCiTest();
    await don();
    await donRieng();
    cs = (await layCoSoNhanLead()).map((c) => c.id);
    expect(cs.length).toBeGreaterThanOrEqual(2);
    ql = await taoUser("SUPER_ADMIN", null);
    // Quyền chỉ đến từ UserOrgRole: quản trị tối cao neo ở Hội sở như dữ liệu thật.
    const ho = await db.orgUnit.findFirstOrThrow({ where: { code: "HO" }, select: { id: true } });
    const vai = await db.roleDef.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" }, select: { id: true } });
    await db.userOrgRole.create({ data: { userId: ql, orgUnitId: ho.id, roleId: vai.id, grantedById: ql } });
    saleA = await taoUser("SALES_CSM", cs[0]!);
    saleB = await taoUser("SALES_CSM", cs[0]!);
    saleCs2 = await taoUser("SALES_CSM", cs[1]!);
    PHIEN.userId = ql;
  });
  beforeEach(async () => {
    // CỜ TẮT có chủ đích: cổng đi theo DỮ LIỆU, không theo cờ.
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    await damBaoDanhMucGoc(db);
    await datCoNguon(CO_NGUON_DAY_DU, {});
    clearSettingsCache();
  });
  afterAll(async () => {
    await donRieng();
    await don();
    await db.$disconnect();
  });

  it("[GGD-OD4-01] giao tay / «Chia lại» / hai nút chia tự động / phân Sale CRM đều bị từ chối, nói rõ lý do (cờ TẮT vẫn chặn)", async () => {
    const id = await leadQua();
    expect(await assignLeadToSaleAction(id, saleA)).toMatchObject({ ok: false, error: LY_DO_CHUA_VAO_TUYEN_SINH });
    expect(await chiaLaiLeadAction(id)).toMatchObject({ ok: false, error: LY_DO_CHUA_VAO_TUYEN_SINH });
    expect(await autoAssignNewLeadAction(id)).toMatchObject({ ok: false, error: LY_DO_CHUA_VAO_TUYEN_SINH });
    expect(await autoAssignLeadAction(id)).toMatchObject({ ok: false, error: LY_DO_CHUA_VAO_TUYEN_SINH });
    await expect(assignSale({ actor: { id: ql, name: "QL" }, leadId: id, saleUserId: saleA })).rejects.toMatchObject({ code: "CHUA_DONG_Y_TU_VAN" });
    await expect(handoverLead({ actor: { id: ql, name: "QL" }, leadId: id, toCenterId: cs[1]! })).rejects.toMatchObject({ code: "CHUA_DONG_Y_TU_VAN" });
    expect((await doc(id)).centerId).toBe(cs[0]);
    expect((await doc(id)).assignedToId).toBeNull();
    expect(await chuong(id)).toBe(0);
  });

  it("[GGD-OD4-02] chuyển cơ sở: chỉ định người nhận ⇒ từ chối; chuyển không chỉ định ⇒ vẫn chuyển, chưa phân, nói lý do, không chuông", async () => {
    const id = await leadQua();
    expect(await transferLead({ leadId: id, toCenterId: cs[1]!, toSaleId: saleCs2, handoverNote: "chuyển thử cơ sở hai" })).toMatchObject({ ok: false, code: "CHUA_DONG_Y_TU_VAN" });
    const r = await transferLead({ leadId: id, toCenterId: cs[1]!, handoverNote: "chuyển thử cơ sở hai" });
    expect(r.ok).toBe(true);
    expect(r.ghiChu).toMatch(/CHƯA PHÂN CÔNG/);
    expect(await doc(id)).toMatchObject({ centerId: cs[1], assignedToId: null });
    expect(await chuong(id)).toBe(0);
  });

  it("[GGD-OD4-03] tạo việc và đổi bước phễu bị từ chối; đóng «đã mất» vẫn được; lead thường vẫn tạo việc được", async () => {
    const id = await leadQua();
    const viec = { title: "Gọi tư vấn", dueAt: "2027-01-01T00:00:00.000Z" };
    expect(await addLeadTask({ leadId: id, ...viec })).toMatchObject({ ok: false, error: LY_DO_CHUA_VAO_TUYEN_SINH });
    expect(await db.leadTask.count({ where: { leadId: id } })).toBe(0);
    expect(await updateLeadStatus(id, "DANG_TU_VAN")).toMatchObject({ ok: false, error: LY_DO_CHUA_VAO_TUYEN_SINH });
    expect((await doc(id)).status).toBe("MOI");
    expect((await updateLeadStatus(id, "DA_MAT", "phụ huynh không có nhu cầu")).error).not.toBe(LY_DO_CHUA_VAO_TUYEN_SINH);
    expect((await addLeadTask({ leadId: await leadThuong(), ...viec })).ok).toBe(true);
  });

  it("[GGD-OD4-04] bàn giao hàng loạt, chia lại khi nghỉ việc, phân bổ lại lead nguội: bỏ qua lead quà (kể cả lead đã dính người phụ trách từ trước)", async () => {
    const cu = await taoUser("SALES_CSM", cs[0]!);
    const qua = await leadQua();
    const thuong = await leadThuong();
    // Hiện trường: dữ liệu cũ đã dính người phụ trách (không còn đường nào tạo ra nó).
    await db.lead.updateMany({ where: { id: { in: [qua, thuong] } }, data: { assignedToId: cu, createdAt: new Date("2026-01-01T00:00:00.000Z"), lastActivityAt: null, firstContactAt: null, assignedAt: null } });
    const loc = { statuses: [], onlyActive: false };
    expect(await previewHandover(cu, loc, "ALL")).toBe(1);
    const pb = await phanBoLaiLeadNguoi({ leadIds: [qua], cach: { kieu: "nguoi", nhanId: saleB }, now: new Date("2027-06-01T00:00:00.000Z"), nguongNgay: 7, visibleCenterIds: "ALL", actorId: ql, actorName: "QL", lyDo: "thử phân bổ lại" });
    expect(pb.daChia).toBe(0);
    expect(pb.boQua).toEqual([{ leadId: qua, lyDo: LY_DO_CHUA_VAO_TUYEN_SINH }]);
    await bulkReassignLeads({ fromUserId: cu, toUserId: saleB, filters: loc, actorId: ql, actorName: "QL", visibleCenterIds: "ALL" });
    expect((await doc(thuong)).assignedToId).toBe(saleB);
    expect((await doc(qua)).assignedToId).toBe(cu);
    await db.user.update({ where: { id: cu }, data: { isActive: false } });
    expect((await reassignOpenLeads(cu, { actorId: ql, actorName: "QL" })).reassigned).toBe(0);
    expect((await doc(qua)).assignedToId).toBe(cu);
  });

  it("[GGD-OD4-05] «Việc hôm nay» của Sale không bày lead quà ở CẢ hai phần (việc + khách cần chăm); lead thường vẫn bày", async () => {
    const sale = await taoUser("SALES_CSM", cs[0]!);
    // Quyền nhìn lead đến từ UserOrgRole ở đơn vị của cơ sở — thiếu thì phần «khách cần chăm» rỗng và ca âm vô nghĩa.
    const donVi = await db.orgUnit.findFirstOrThrow({ where: { centerId: cs[0]! }, select: { id: true } });
    const vai = await db.roleDef.findUniqueOrThrow({ where: { code: "CENTER_SALES_CSM" }, select: { id: true } });
    await db.userOrgRole.create({ data: { userId: sale, orgUnitId: donVi.id, roleId: vai.id, grantedById: ql } });
    const qua = await leadQua();
    const thuong = await leadThuong();
    await db.lead.updateMany({ where: { id: { in: [qua, thuong] } }, data: { assignedToId: sale, assignedAt: new Date("2026-01-01T00:00:00.000Z") } });
    await db.leadTask.createMany({ data: [qua, thuong].map((leadId) => ({ leadId, assignedToId: sale, title: "Gọi", dueAt: new Date("2026-01-02T00:00:00.000Z") })) });
    const bang = await getSaleBoard(await resolveActor(sale), sale, new Date("2027-06-01T00:00:00.000Z"));
    const viec = JSON.stringify(bang.viec);
    const khach = JSON.stringify(bang.canCham);
    expect(khach).toContain(thuong);
    expect(khach).not.toContain(qua);
    expect(viec).toContain(thuong);
    expect(viec).not.toContain(qua);
    expect(bang.soKhachDangMo).toBe(1);
  });

  it("[GGD-OD4-06] nhân viên không xếp học thử cho gia đình mới chỉ nhận quà", async () => {
    const id = await leadQua();
    const be = await db.leadChild.create({ data: { leadId: id, fullName: "Bé thử" }, select: { id: true } });
    const lop = await db.trialClassV2.create({ data: { code: `GGDOD4-${Date.now()}`, name: "Lớp thử OD4", centerId: cs[0]!, sessionCount: 1 }, select: { id: true } });
    expect(await enrollLeadChild({ trialClassId: lop.id, leadChildId: be.id, addedById: ql })).toMatchObject({ ok: false, error: LY_DO_CHUA_VAO_TUYEN_SINH });
    expect(await db.trialEnrollment.count({ where: { leadChildId: be.id } })).toBe(0);
    // Ô «Tìm & thêm học viên» nói trước: vẫn hiện nhưng không thêm được. Đối chứng dương: bé của lead thường thêm được.
    const thuong = await leadThuong();
    const beThuong = await db.leadChild.create({ data: { leadId: thuong, fullName: "Bé thường" }, select: { id: true } });
    const khongBe = await leadQua();
    const tim = await searchLopTrialCandidatesAction({ trialClassId: lop.id, query: "PH OD4" });
    if (!tim.ok) throw new Error(tim.error);
    expect(tim.candidates.find((c) => c.leadChildId === be.id)).toMatchObject({ duocThem: false, lyDoKhongThem: LY_DO_CHUA_VAO_TUYEN_SINH });
    expect(tim.candidates.find((c) => c.leadId === khongBe)).toMatchObject({ duocThem: false, lyDoKhongThem: LY_DO_CHUA_VAO_TUYEN_SINH });
    expect(tim.candidates.find((c) => c.leadChildId === beThuong.id)).toMatchObject({ duocThem: true, lyDoKhongThem: null });
  });

  it("[GGD-OD4-07] gộp: lead đang chăm gộp VÀO lead quà ⇒ chặn; lead quà gộp vào lead đang chăm ⇒ giữ người phụ trách + bậc, cộng quà, không nâng ai", async () => {
    const thuong = await leadThuong();
    const sdt = (await db.lead.findUniqueOrThrow({ where: { id: thuong }, select: { phone: true } })).phone;
    const qua = await leadQua();
    await db.lead.update({ where: { id: qua }, data: { phone: sdt } });
    const vao = { apply: true, actorName: "test", actorUserId: null };
    await expect(gopLead(db, { phuId: thuong, chinhId: qua, ...vao })).rejects.toThrow(/gộp ngược lại/);
    expect(await doc(thuong)).toMatchObject({ assignedToId: saleA, deletedAt: null });
    await gopLead(db, { phuId: qua, chinhId: thuong, ...vao });
    expect(await doc(thuong)).toMatchObject({ assignedToId: saleA, familyConsentStage: null, familyGifts: ["tu-sach"] });

    const a = await leadQua();
    const b = (await taoLeadTuCong(phieu(sdtMoi()), null, () => NOW, { ...chiQua, nhanTin: true, boQua: { nguon: "disc", phienBan: "1" } })).leadId;
    await db.lead.update({ where: { id: b }, data: { phone: (await db.lead.findUniqueOrThrow({ where: { id: a }, select: { phone: true } })).phone } });
    await gopLead(db, { phuId: b, chinhId: a, ...vao });
    expect(await doc(a)).toMatchObject({ familyConsentStage: "NHAN_TIN", assignedToId: null });
  });

  it("[GGD-OD4-08] nhân viên khai yêu cầu của phụ huynh: thiếu xác nhận / lý do ngắn / không khai ⇒ không nâng; khai đủ ⇒ nâng, chia một lần, audit đủ", async () => {
    const id = await leadQua(null);
    const sdt = (await db.lead.findUniqueOrThrow({ where: { id }, select: { phone: true } })).phone;
    const du = { phuHuynhTrucTiepYeuCau: true, kenh: "goi-den", lyDo: "Mẹ gọi hỏi lịch học thử cuối tuần" };
    for (const sai of [{ ...du, phuHuynhTrucTiepYeuCau: false }, { ...du, lyDo: "ngắn" }, { ...du, kenh: "khac" }, {}]) {
      expect((await ghiNhanYeuCauTuVanAction(id, sai)).ok).toBe(false);
    }
    // Nhập lại SĐT ở màn nhập khách mà KHÔNG khai ⇒ giữ nguyên, người nhập được báo lý do.
    const mapped = { parentName: `${P} nhập lại`, phone: sdt, email: null, centerHint: null, children: [], childName: null, employeeCode: null, noteLines: [], externalId: null, consentMarketing: false, warnings: [] };
    const nhap = await ingestIntakeLead(mapped, { source: "sale-form-app", chiGhiDauVetKhiTrung: false, createdByUserId: ql, phuHuynhTuLienHe: null, tinHieuNguon: KHONG_CO_TIN_HIEU_NGUON });
    expect(nhap.warnings).toContain(LY_DO_CHUA_VAO_TUYEN_SINH);
    expect(await doc(id)).toMatchObject({ familyConsentStage: "TAI_LIEU", assignedToId: null });

    expect(await ghiNhanYeuCauTuVanAction(id, du)).toEqual({ ok: true });
    const l = await doc(id);
    expect(l.familyConsentStage).toBe("TU_VAN");
    expect(l.assignedToId).not.toBeNull();
    const v = await db.auditLog.findMany({ where: { entityType: "Lead", entityId: id, reason: { startsWith: "Nhân viên ghi nhận" } } });
    expect(v).toHaveLength(1);
    expect(v[0]!.actorId).toBe(ql);
    expect(v[0]!.reason).toContain(du.lyDo);
    expect(v[0]!.newValues).toMatchObject({ nangDo: "NHAN_VIEN_GHI_NHAN", kenh: "goi-den", khaiBoi: ql, phuHuynhTrucTiepYeuCau: true });
    expect((v[0]!.newValues as { khaiLuc: string }).khaiLuc).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect((await ghiNhanYeuCauTuVanAction(id, du)).ok).toBe(false);
    expect((await doc(id)).assignedToId).toBe(l.assignedToId);
  });

  it("[GGD-OD4-09] nhập tệp sự kiện có CỘT SALE, trùng SĐT lead quà ⇒ không gán, không nâng bậc; cùng tệp, lead mới nhận đúng Sale", async () => {
    await datCoNguon({}, {});
    clearSettingsCache();
    const sale = await db.user.findUniqueOrThrow({ where: { id: saleA }, select: { email: true } });
    const maCoSo = (await db.center.findUniqueOrThrow({ where: { id: cs[0]! }, select: { code: true } })).code;
    const qua = await leadQua();
    const sdtQua = (await db.lead.findUniqueOrThrow({ where: { id: qua }, select: { phone: true } })).phone;
    const sdtThuong = sdtMoi();
    const dong = (sdt: string) => ({ "Tên phụ huynh": `${P} nhập tệp`, SĐT: sdt.startsWith("84") ? `0${sdt.slice(2)}` : sdt, [LEAD_IMPORT_SALE_HEADER]: sale.email, [LEAD_IMPORT_CENTER_HEADER]: maCoSo });
    const r = await nhapTepSuKien(
      new NextRequest("http://localhost/api/admin/import/leads", { method: "POST", body: JSON.stringify({ rows: [dong(sdtQua), dong(sdtThuong)] }) }),
    );
    expect([r.status, r.status === 200 ? "" : await r.text()]).toEqual([200, ""]);
    expect(await doc(qua)).toMatchObject({ familyConsentStage: "TAI_LIEU", assignedToId: null });
    expect(await chuong(qua)).toBe(0);
    const moi = await db.lead.findFirstOrThrow({ where: { phone: { in: [sdtThuong, sdtChuan(sdtThuong)] } }, select: { assignedToId: true } });
    expect(moi.assignedToId).toBe(saleA); // đối chứng dương: cột Sale của tệp vẫn chạy với lead thường
  });

  describe("[GGD-OD4-11] tạo lead MỚI cùng SĐT: thừa kế bậc chỉ-nhận-quà của hồ sơ cũ (kể cả đã mất, đã xoá), trừ lượt nâng bậc hợp lệ", () => {
    const sdtCua = async (id: string) => (await db.lead.findUniqueOrThrow({ where: { id }, select: { phone: true } })).phone;
    const noiDia = (s: string) => (s.startsWith("84") ? `0${s.slice(2)}` : s);
    const moiNhat = (sdt: string) =>
      db.lead.findFirstOrThrow({ where: { phone: { in: [sdt, noiDia(sdt)] } }, orderBy: { createdAt: "desc" }, select: { id: true, familyConsentStage: true, familyConsultConsentAt: true, assignedToId: true } });
    const mapped = (sdt: string) => ({ parentName: `${P} nhập lại`, phone: noiDia(sdt), email: null, centerHint: null, children: [], childName: null, employeeCode: null, noteLines: [], externalId: null, consentMarketing: false, warnings: [] as string[] });
    const nhapLai = (sdt: string, them: Partial<IntakeContext> = {}) =>
      ingestIntakeLead(mapped(sdt), { source: "sale-form-app", chiGhiDauVetKhiTrung: false, createdByUserId: ql, phuHuynhTuLienHe: null, tinHieuNguon: KHONG_CO_TIN_HIEU_NGUON, centerId: cs[0]!, ...them });
    /** Đóng «đã mất» bằng ĐÚNG hành động mà cổng cho phép. */
    async function dongDaMat(id: string) {
      expect((await updateLeadStatus(id, "DA_MAT", "phụ huynh không có nhu cầu")).ok).toBe(true);
    }
    async function leadQuaDaMat(bac: Partial<DongYGhi> = {}) {
      const id = (await taoLeadTuCong(phieu(sdtMoi()), null, () => NOW, { ...chiQua, ...bac })).leadId;
      await db.lead.update({ where: { id }, data: { centerId: cs[0]! } });
      await dongDaMat(id);
      return { id, sdt: await sdtCua(id) };
    }

    it.each([
      ["đã mất · chỉ tài liệu", {}, "TAI_LIEU"],
      ["đã mất · có nhận tin", { nhanTin: true }, "NHAN_TIN"],
    ] as const)("%s ⇒ nhập lại tay tạo hồ sơ mới CÙNG bậc, không ai được giao, người nhập được báo", async (_t, bac, mong) => {
      const cu = await leadQuaDaMat(bac);
      const r = await nhapLai(cu.sdt);
      const moi = await moiNhat(cu.sdt);
      expect(moi.id).not.toBe(cu.id);
      expect(moi).toMatchObject({ familyConsentStage: mong, familyConsultConsentAt: null, assignedToId: null });
      expect(r.warnings).toContain(LY_DO_CHUA_VAO_TUYEN_SINH);
      expect(await chuong(moi.id)).toBe(0);
      expect(await db.leadActivity.count({ where: { leadId: moi.id, content: { contains: "giữ mức" } } })).toBe(1);
    });

    it("xoá mềm rồi nhập lại ⇒ vẫn thừa kế", async () => {
      const id = await leadQua();
      const sdt = await sdtCua(id);
      await db.lead.update({ where: { id }, data: { deletedAt: new Date() } });
      await nhapLai(sdt);
      expect(await moiNhat(sdt)).toMatchObject({ familyConsentStage: "TAI_LIEU", assignedToId: null });
    });

    it("đường CŨ gán thẳng người trong câu tạo (webhook cũ, không biết cơ sở, phiếu có mã nhân viên) ⇒ số giữ bậc không được gán", async () => {
      // Mã nhân viên THẬT nối tài khoản Sale — đúng thứ `resolveOwner` đọc.
      const maNv = `GGDOD4NV${Date.now()}`;
      const nv = await db.employee.create({ data: { employeeCode: maNv, fullName: `${P} NV OD4`, jobTitle: "Sale", department: "KINH_DOANH", centerId: cs[0]! }, select: { id: true } });
      await db.user.update({ where: { id: saleA }, data: { employeeId: nv.id } });
      const guiCu = async (sdt: string) => {
        await ingestIntakeLead({ ...mapped(sdt), employeeCode: maNv }, { source: "sale-form-app", chiGhiDauVetKhiTrung: false, createdByUserId: null, phuHuynhTuLienHe: null, tinHieuNguon: KHONG_CO_TIN_HIEU_NGUON, centerId: null, legacyWebhook: true });
        return moiNhat(sdt);
      };
      try {
        const cu = await leadQuaDaMat();
        const moi = await guiCu(cu.sdt);
        expect(moi.id).not.toBe(cu.id);
        expect(moi).toMatchObject({ familyConsentStage: "TAI_LIEU", assignedToId: null });
        expect(await db.leadActivity.count({ where: { leadId: moi.id, content: { startsWith: "Gán theo mã nhân viên" } } })).toBe(0);
        expect((await guiCu(sdtChuan(sdtMoi()))).assignedToId).toBe(saleA); // đối chứng dương: cùng phiếu, số thường ⇒ gán theo mã
      } finally {
        await db.user.update({ where: { id: saleA }, data: { employeeId: null } });
      }
    });

    it("nhập tệp sự kiện có CỘT SALE: hồ sơ đã mất thì gộp (giữ bậc, không gán); đã XOÁ thì hồ sơ mới thừa kế, không gán", async () => {
      await datCoNguon({}, {});
      clearSettingsCache();
      const cu = await leadQuaDaMat();
      const sale = await db.user.findUniqueOrThrow({ where: { id: saleA }, select: { email: true } });
      const maCoSo = (await db.center.findUniqueOrThrow({ where: { id: cs[0]! }, select: { code: true } })).code;
      const nhapTep = async () => {
        const r = await nhapTepSuKien(new NextRequest("http://localhost/api/admin/import/leads", { method: "POST", body: JSON.stringify({ rows: [{ "Tên phụ huynh": `${P} nhập tệp`, SĐT: noiDia(cu.sdt), [LEAD_IMPORT_SALE_HEADER]: sale.email, [LEAD_IMPORT_CENTER_HEADER]: maCoSo }] }) }));
        expect(r.status).toBe(200);
        return (await r.json()) as { warnings: { error: string }[] };
      };
      await nhapTep();
      expect(await moiNhat(cu.sdt)).toMatchObject({ id: cu.id, familyConsentStage: "TAI_LIEU", assignedToId: null });

      await db.lead.update({ where: { id: cu.id }, data: { deletedAt: new Date() } });
      const kq = await nhapTep();
      const moi = await moiNhat(cu.sdt);
      expect(moi.id).not.toBe(cu.id);
      expect(moi).toMatchObject({ familyConsentStage: "TAI_LIEU", assignedToId: null });
      expect(await chuong(moi.id)).toBe(0);
      expect(kq.warnings.map((w) => w.error)).toContain(GHI_CHU_GIU_BAC);
    });

    it("nhập danh sách ĐÃ ĐĂNG KÝ (câu tạo gán thẳng Sale của tệp) ⇒ số có hồ sơ chỉ-quà đã xoá không được gán", async () => {
      await datCoNguon({}, {});
      clearSettingsCache();
      const cu = await leadQuaDaMat();
      await db.lead.update({ where: { id: cu.id }, data: { deletedAt: new Date() } });
      const thuongSdt = sdtMoi();
      const tenSale = (await db.user.findUniqueOrThrow({ where: { id: saleA }, select: { name: true } })).name!;
      const maCoSo = (await db.center.findUniqueOrThrow({ where: { id: cs[0]! }, select: { code: true } })).code;
      const dongTep = (sdt: string, hv: string) => [hv, noiDia(sdt), maCoSo, "Lớp 3", tenSale];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Họ và Tên học viên", "Số điện thoại", "Cơ sở", "Lớp", "Sales"], dongTep(cu.sdt, `${P} HV Một`), dongTep(thuongSdt, `${P} HV Hai`)]), "Tháng 11");
      const fd = new FormData();
      fd.set("file", new File([XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer], "ds.xlsx"));
      fd.set("mode", "confirm");
      const r = await nhapDaDangKy(new NextRequest("http://localhost/api/admin/import/leads/registered", { method: "POST", body: fd }));
      expect([r.status, r.status === 200 ? "" : await r.text()]).toEqual([200, ""]);
      const moi = await moiNhat(cu.sdt);
      expect(moi.id).not.toBe(cu.id);
      expect(moi).toMatchObject({ familyConsentStage: "TAI_LIEU", assignedToId: null });
      expect((await moiNhat(sdtChuan(thuongSdt))).assignedToId).toBe(saleA); // đối chứng dương: cột Sales của tệp vẫn chạy với số thường
    });

    it("hộp để lại thông tin khi cờ TẮT (không có lời đồng ý) ⇒ vẫn thừa kế — cổng đi theo dữ liệu", async () => {
      const cu = await leadQuaDaMat();
      // Ngoài cửa sổ chống trùng 90 ngày: không thì lượt này gộp vào hồ sơ cũ chứ không tạo hồ sơ mới.
      await db.lead.update({ where: { id: cu.id }, data: { createdAt: new Date(Date.now() - 200 * 86_400_000) } });
      const r = await taoLeadTuCong(phieu(noiDia(cu.sdt)), null);
      expect(r.leadId).not.toBe(cu.id);
      expect(await db.lead.findUniqueOrThrow({ where: { id: r.leadId }, select: { familyConsentStage: true, assignedToId: true } })).toEqual({ familyConsentStage: "TAI_LIEU", assignedToId: null });
    });

    it("DISC khi cờ V2 TẮT (lượt lưu không mang lời đồng ý) ⇒ vẫn thừa kế", async () => {
      const cu = await leadQuaDaMat();
      await db.lead.update({ where: { id: cu.id }, data: { deletedAt: new Date() } });
      process.env.GOC_GIA_DINH_V2_ENABLED = "false";
      try {
        const r = await taoCongCrmThat()({ submissionId: `ggdod4-${Date.now()}`, soDienThoai: cu.sdt, tenPhuHuynh: `${P} PH DISC`, chienDich: "DISC", tiepThi: false, diaChi: null } as never);
        const moi = await db.lead.findUniqueOrThrow({ where: { id: r.leadId! }, select: { familyConsentStage: true, assignedToId: true } });
        expect(r.leadId).not.toBe(cu.id);
        expect(moi).toEqual({ familyConsentStage: "TAI_LIEU", assignedToId: null });
        expect(await chuong(r.leadId!)).toBe(0);
      } finally {
        delete process.env.GOC_GIA_DINH_V2_ENABLED;
      }
    });

    /** Hồ sơ «đồng ý tư vấn» cùng số với `sdt`, đã đóng; mốc đồng ý và ngày tạo đặt TƯỜNG MINH. */
    async function hoSoTuVan(sdt: string, them: { dongYLuc: Date | null; taoLuc?: Date; deletedAt?: Date }) {
      const b = (await taoLeadTuCong(phieu(sdtMoi()), null, () => NOW, { ...chiQua, tuVan: true })).leadId;
      await db.lead.update({ where: { id: b }, data: { phone: sdt, status: "DA_MAT", familyConsultConsentAt: them.dongYLuc, ...(them.taoLuc ? { createdAt: them.taoLuc } : {}), deletedAt: them.deletedAt ?? null } });
    }
    const ngayTruoc = (n: number) => new Date(Date.now() - n * 86_400_000);

    it.each([
      ["đồng ý tư vấn CŨ HƠN hồ sơ chỉ-nhận-quà ⇒ không gỡ được", { dongYLuc: ngayTruoc(30), taoLuc: ngayTruoc(30) }, "TAI_LIEU"],
      ["hồ sơ tư vấn tạo SAU nhưng mốc đồng ý lại cũ hơn ⇒ tính theo mốc đồng ý", { dongYLuc: ngayTruoc(30) }, "TAI_LIEU"],
      ["hồ sơ tư vấn tạo TRƯỚC nhưng đồng ý SAU hồ sơ chỉ-nhận-quà ⇒ gỡ", { dongYSauHienTai: true, taoLuc: ngayTruoc(60) }, null],
      ["không có mốc đồng ý ⇒ lấy ngày tạo: cũ hơn thì không gỡ", { dongYLuc: null, taoLuc: ngayTruoc(30) }, "TAI_LIEU"],
    ] as const)("MỨC CHẶT theo thời gian · %s", async (_t, them, mong) => {
      const a = await leadQuaDaMat();
      // Mốc «sau» tính TRONG ca: mảng của it.each được dựng trước khi hồ sơ chỉ-nhận-quà ra đời.
      await hoSoTuVan(a.sdt, "dongYSauHienTai" in them ? { taoLuc: them.taoLuc, dongYLuc: new Date(Date.now() + 1000) } : them);
      await nhapLai(a.sdt);
      expect((await moiNhat(a.sdt)).familyConsentStage).toBe(mong);
    });

    it("«đồng ý tư vấn» nằm ở hồ sơ ĐÃ XOÁ không được tính làm bằng chứng ⇒ vẫn giữ mức chặt", async () => {
      const a = await leadQuaDaMat();
      await hoSoTuVan(a.sdt, { dongYLuc: new Date(Date.now() + 1000), deletedAt: new Date() });
      await nhapLai(a.sdt);
      expect((await moiNhat(a.sdt)).familyConsentStage).toBe("TAI_LIEU");
    });

    it("ĐỐI CHỨNG: chính phụ huynh nhắn (kênh xác minh được) ⇒ hồ sơ mới «đồng ý tư vấn», có vết", async () => {
      const cu = await leadQuaDaMat();
      await nhapLai(cu.sdt, { createdByUserId: null, phuHuynhTuLienHe: "tin-nhan-zalo", eventId: `GGDOD4-EV-${Date.now()}` });
      const moi = await moiNhat(cu.sdt);
      expect(moi.familyConsentStage).toBe("TU_VAN");
      expect(moi.familyConsultConsentAt).not.toBeNull();
      const v = await db.auditLog.findMany({ where: { entityType: "Lead", entityId: moi.id, changedFields: { has: "familyConsentStage" } } });
      expect(v).toHaveLength(1);
      expect(v[0]!.newValues).toMatchObject({ familyConsentStage: "TU_VAN", nangDo: "PHU_HUYNH_TU_LIEN_HE", kenh: "tin-nhan-zalo", subjectVerified: false });
      expect((v[0]!.newValues as { maLuot?: string }).maLuot).toBeTruthy();
    });

    it("ĐỐI CHỨNG: nhân viên khai tường minh yêu cầu của phụ huynh ⇒ «đồng ý tư vấn», vết có người khai", async () => {
      const cu = await leadQuaDaMat();
      await nhapLai(cu.sdt, { nhanVienGhiNhanYeuCau: { khai: { phuHuynhTrucTiepYeuCau: true, kenh: "goi-den", lyDo: "Mẹ gọi lại xin tư vấn lớp cho bé" }, actorId: ql, actorName: "QL" } });
      const moi = await moiNhat(cu.sdt);
      expect(moi.familyConsentStage).toBe("TU_VAN");
      const v = await db.auditLog.findFirstOrThrow({ where: { entityType: "Lead", entityId: moi.id, changedFields: { has: "familyConsentStage" } } });
      expect(v.actorId).toBe(ql);
      expect(v.newValues).toMatchObject({ nangDo: "NHAN_VIEN_GHI_NHAN", khaiBoi: ql, kenh: "goi-den", phuHuynhTrucTiepYeuCau: true, subjectVerified: false });
    });

    it("ĐỐI CHỨNG: lead thường (bậc NULL) đã mất ⇒ hồ sơ mới NULL như cũ và được chia", async () => {
      const id = await leadThuong();
      await dongDaMat(id);
      const sdt = await sdtCua(id);
      await nhapLai(sdt);
      const moi = await moiNhat(sdt);
      expect(moi.id).not.toBe(id);
      expect(moi.familyConsentStage).toBeNull();
      expect(moi.assignedToId).not.toBeNull();
    });

    it("QUY TẮC khi nhiều hồ sơ: đồng ý tư vấn MỚI HƠN hồ sơ chỉ-nhận-quà ⇒ không thừa kế; chỉ có NULL (không phải bằng chứng đồng ý) ⇒ giữ mức chặt", async () => {
      const a = await leadQuaDaMat();
      const b = (await taoLeadTuCong(phieu(sdtMoi()), null, () => NOW, { ...chiQua, tuVan: true })).leadId;
      await db.lead.update({ where: { id: b }, data: { phone: a.sdt, status: "DA_MAT", familyConsultConsentAt: new Date(Date.now() + 1000) } });
      await nhapLai(a.sdt);
      expect((await moiNhat(a.sdt)).familyConsentStage).toBeNull();
      const c = await leadQuaDaMat();
      const thuong = await leadThuong();
      await db.lead.update({ where: { id: thuong }, data: { phone: c.sdt, status: "DA_MAT" } });
      await nhapLai(c.sdt);
      expect((await moiNhat(c.sdt)).familyConsentStage).toBe("TAI_LIEU");
    });
  });

  describe("[GGD-OD4-12] ĐỔI SỐ trên hồ sơ có sẵn sang số đang giữ mức: CHỈ GHI DẤU, không đổi gì trên hồ sơ (N3 còn mở, chờ Owner)", () => {
    const sdtCua = async (id: string) => (await db.lead.findUniqueOrThrow({ where: { id }, select: { phone: true } })).phone;
    const noiDia = (s: string) => (s.startsWith("84") ? `0${s.slice(2)}` : s);
    const anh = (id: string) => db.lead.findUniqueOrThrow({ where: { id }, select: { familyConsentStage: true, familyConsultConsentAt: true, assignedToId: true, assignedAt: true } });
    const dauCua = (leadId: string) => db.auditLog.findMany({ where: { entityType: "Lead", entityId: leadId, changedFields: { has: "mucDangGiu" } } });
    const ghiChu = (leadId: string) => db.leadActivity.count({ where: { leadId, content: { contains: "KHÔNG tự đổi" } } });
    /** Số có một hồ sơ chỉ-quà đã XOÁ MỀM — đúng đường lách kiểm toán nêu. */
    async function soDangGiu() {
      const id = await leadQua();
      await db.lead.update({ where: { id }, data: { deletedAt: new Date() } });
      return { id, sdt: await sdtCua(id) };
    }

    type NhaKhach = { y: string; don: (them: Record<string, unknown>) => Promise<string>; dep: () => Promise<void> };
    /** Hồ sơ đang có Sale phụ trách, dựng thêm theo từng cách một gia đình «đã là khách» có thể hiện trong dữ liệu. */
    async function dungNha(kieu: "thuong" | "hocVien" | "donGanCon" | "hoaHong" | "luiBuoc" | "tuVan"): Promise<NhaKhach> {
      const y = await leadThuong();
      const don: string[] = [];
      const don_ = async (them: Record<string, unknown>) => {
        const d = await db.order.create({ data: { code: `GGDOD4-${Date.now()}-${don.length}`, type: "COURSE", customerName: `${P} PH đơn`, customerPhone: "0900000699", centerId: cs[0]!, ...them }, select: { id: true } });
        don.push(d.id);
        return d.id;
      };
      const dep: (() => Promise<unknown>)[] = [async () => db.order.deleteMany({ where: { id: { in: don } } })];
      await db.lead.update({ where: { id: y }, data: { assignedAt: new Date("2026-03-01T00:00:00.000Z") } });
      if (kieu === "hocVien") {
        const hv = await db.student.create({ data: { name: `${P} HV khách`, leadId: y, centerId: cs[0]! }, select: { id: true } });
        dep.push(() => db.student.delete({ where: { id: hv.id } }));
      }
      if (kieu === "donGanCon") {
        const con = await db.leadChild.create({ data: { leadId: y, fullName: `${P} Con` }, select: { id: true } });
        await don_({ leadChildId: con.id });
      }
      if (kieu === "hoaHong") {
        const kyHh = await db.commissionStatement.create({ data: { period: `GGDOD4-${Date.now()}-${y.slice(-6)}` }, select: { id: true } });
        await db.commissionLine.create({ data: { statementId: kyHh.id, recipientId: saleA, tier: "SALE", amount: 100_000, leadId: y } });
        dep.push(() => db.commissionStatement.delete({ where: { id: kyHh.id } }));
      }
      // Từng ghi danh (nhập danh sách cũ không đặt mốc chuyển đổi) rồi bị kéo lùi bước: không còn dấu ghi danh nào trên lead.
      if (kieu === "luiBuoc") await db.lead.update({ where: { id: y }, data: { status: "DANG_NUOI_DUONG", convertedAt: null } });
      if (kieu === "tuVan") await db.lead.update({ where: { id: y }, data: { familyConsentStage: "TU_VAN", familyConsultConsentAt: new Date("2026-04-01T00:00:00.000Z") } });
      return { y, don: don_, dep: async () => { for (const f of dep) await f(); } };
    }

    const NOI_GOI = {
      "màn sửa hồ sơ lead": async (nha: NhaKhach, soMoi: string) => {
        expect(await updateLeadFields(nha.y, { phone: soMoi })).toEqual({ ok: true });
      },
      "đồng bộ hồ sơ phụ huynh": async (nha: NhaKhach, soMoi: string) => {
        const sdt = await sdtCua(nha.y);
        await db.$transaction((tx) => dongBoLeadTheoSdt({ tx, soDienThoai: sdt, doi: { parentPhone: soMoi }, daXong: new Set(), actor: { id: ql, name: "QL" }, lyDo: "thử đổi số" }));
      },
      "đồng bộ hồ sơ học viên": async (nha: NhaKhach, soMoi: string) => {
        const ph = { parentName: `${P} PH HV`, parentPhone: noiDia(await sdtCua(nha.y)), parentEmail: null, parentDob: null, parentGender: null, city: null, ward: null, address: null };
        const con = { fullName: `${P} HV`, dateOfBirth: null, gender: null, school: null, schoolClass: null, interestedCourseId: null };
        await db.$transaction((tx) =>
          dongBoTuHocVien({ tx, studentId: "ggdod4-khong-co-hv", leadId: nha.y, leadChildId: null, truoc: { ...ph, ...con } as never, sau: { ...ph, ...con, parentPhone: soMoi } as never, actor: { id: ql, name: "QL" } }),
        );
      },
      "khai người mua trên hoá đơn": async (nha: NhaKhach, soMoi: string) => {
        // Khai người mua chỉ ghi về hồ sơ khi đơn đang mở gắn hồ sơ (đơn chỉ gắn con của gia đình vẫn còn đó).
        const orderId = await nha.don({ leadId: nha.y });
        const { updatedAt } = await db.order.findUniqueOrThrow({ where: { id: orderId }, select: { updatedAt: true } });
        const kq = await ghiNguoiMuaHoaDon({
          orderId, expectedUpdatedAt: updatedAt, banDau: { ...FORM_TRONG }, form: { ...FORM_TRONG, phuHuynhSdt: soMoi },
          actor: { id: ql, name: "QL" }, quyen: { suaHoSo: true, cccdHoSo: false, hocVienTrongTam: () => true }, suaMaKhachHang: false,
        });
        expect(kq.stale).toBe(false);
      },
    } as const;
    const KIEU = [
      ["hồ sơ thường", "thuong"],
      ["gia đình đã là khách: có học viên nối hồ sơ", "hocVien"],
      ["gia đình đã là khách: đơn chỉ gắn vào con (không gắn hồ sơ)", "donGanCon"],
      ["gia đình đã là khách: có dòng hoa hồng theo hồ sơ", "hoaHong"],
      ["gia đình đã là khách: đã ghi danh rồi bị lùi bước, mất mốc", "luiBuoc"],
      ["hồ sơ vốn «đồng ý tư vấn»", "tuVan"],
    ] as const;
    const CA = (Object.keys(NOI_GOI) as (keyof typeof NOI_GOI)[]).flatMap((noi) => KIEU.map(([ten, kieu]) => [noi, ten, kieu] as const));

    it.each(CA)("%s · %s ⇒ mức, mốc đồng ý, người phụ trách, mốc giao Y NGUYÊN; có dấu cho quản lý", async (noi, _ten, kieu) => {
      const cu = await soDangGiu();
      const nha = await dungNha(kieu);
      try {
        const truoc = await anh(nha.y);
        expect(truoc.assignedToId).toBe(saleA);
        await NOI_GOI[noi](nha, noiDia(cu.sdt));
        expect(await sdtCua(nha.y)).toBe(cu.sdt); // đối chứng: số THẬT SỰ đã đổi qua nơi gọi này
        expect(await anh(nha.y)).toEqual(truoc);
        const v = await dauCua(nha.y);
        expect(v).toHaveLength(1);
        expect(v[0]!.newValues).toMatchObject({ mucDangGiu: "TAI_LIEU", thuaKeTu: cu.id });
        expect(await ghiChu(nha.y)).toBe(1);
      } finally {
        await nha.dep();
      }
    });

    it.each([
      ["cùng số, khác cách viết", async (y: string) => noiDia(await sdtCua(y))],
      ["đổi sang số chưa từng có hồ sơ", async () => noiDia(sdtMoi())],
    ] as const)("ĐỐI CHỨNG: %s ⇒ không để dấu", async (_t, so) => {
      const y = await leadThuong();
      expect((await updateLeadFields(y, { phone: await so(y) })).ok).toBe(true);
      expect(await dauCua(y)).toEqual([]);
      expect(await ghiChu(y)).toBe(0);
    });

    it("ĐỐI CHỨNG: sửa ô KHÁC trên hồ sơ đã mang số đang giữ ⇒ không để dấu (chỉ lượt ĐỔI số mới xét)", async () => {
      const cu = await soDangGiu();
      const y = await leadThuong();
      await db.lead.update({ where: { id: y }, data: { phone: cu.sdt } });
      expect((await updateLeadFields(y, { parentName: `${P} tên mới`, phone: noiDia(cu.sdt) })).ok).toBe(true);
      expect(await dauCua(y)).toEqual([]);
    });
  });

  it("[GGD-OD4-13] soạn tin Zalo: số đang giữ mức bị chặn dù không kèm mã phiếu, hoặc kèm mã phiếu KHÁC (W13/F7)", async () => {
    const qua = await leadQua(null); // như dữ liệu thật: lead chỉ-quà thường KHÔNG có cơ sở
    const sdtQua = (await db.lead.findUniqueOrThrow({ where: { id: qua }, select: { phone: true } })).phone;
    const thuong = await leadThuong();
    const sdtThuong = (await db.lead.findUniqueOrThrow({ where: { id: thuong }, select: { phone: true } })).phone;
    const noiDia = (s: string) => (s.startsWith("84") ? `0${s.slice(2)}` : s);
    const ds = [
      ["chỉ số đang giữ", { compose: sdtQua }, true],
      ["số đang giữ viết dạng 0…", { compose: noiDia(sdtQua) }, true],
      ["mã phiếu thường ghép số đang giữ", { leadId: thuong, compose: sdtQua }, true],
      ["mã phiếu chỉ-quà, không số", { leadId: qua }, true],
      ["đối chứng: phiếu thường + đúng số của nó", { leadId: thuong, compose: sdtThuong }, false],
      ["số đang giữ kèm «#» (L7-06)", { compose: `${sdtQua}#` }, true],
      ["số đang giữ kèm chữ, viết cách (L7-06)", { compose: `goi ${noiDia(sdtQua).replace(/^(\d{4})(\d{3})/, "$1 $2 ")} nhe` }, true],
      ["đối chứng: chỉ số thường", { compose: sdtThuong }, false],
      ["đối chứng: số thường kèm «#» và chữ", { compose: `${sdtThuong}#abc` }, false],
      ["đối chứng: chuỗi không có số", { compose: "#abc" }, false],
      ["đối chứng: số chưa có hồ sơ", { compose: noiDia(sdtMoi()) }, false],
      ["đối chứng: mở màn không soạn tin", {}, false],
    ] as const;
    for (const [ten, vao, chan] of ds) expect([ten, await chanSoanTinZalo(vao)]).toEqual([ten, chan]);
  });

  it("[GGD-OD4-10] nhắc «đăng ký lâu chưa chốt» bỏ lead mới chỉ nhận quà", async () => {
    const dem = async () =>
      (await getPendingTasks({ id: ql, role: "SUPER_ADMIN", roles: ["SUPER_ADMIN"], centerId: null }, await resolveActor(ql))).find((g) => g.type === "registered_stale")?.count ?? 0;
    const truoc = await dem();
    const qua = await leadQua();
    const thuong = await leadThuong();
    const cuLau = { status: "DA_DANG_KY" as const, convertedAt: null, statusChangedAt: new Date("2026-01-01T00:00:00.000Z") };
    await db.lead.update({ where: { id: qua }, data: cuLau });
    expect(await dem()).toBe(truoc);
    await db.lead.update({ where: { id: thuong }, data: cuLau });
    expect(await dem()).toBe(truoc + 1);
  });
});
