// tests/cham-cong/huy-truc-theo-nghi.spec.ts — duyệt đơn nghỉ ⇒ HUỶ ca trực trùng giờ nghỉ (chủ dự án chốt 18/12/2026).
// Đi trọn đường thật: nộp đơn → QLCS duyệt (`decideRequest`) → đọc OperationsDutyAssignment / ô lưới / audit. Mỗi ca dùng NGÀY riêng và NGƯỜI riêng (luật 18).
//
// Hình dạng lấy từ prod 18/12/2026: khung ca SR.QD.238 S 07:45–11:30 · C 13:45–17:30 · T 17:15–21:00; ô lưới nhập từ Excel (nguồn IMPORT);
// dòng trực do «áp khung» (AP_KHUNG). Ca gây ra việc này: nghỉ theo giờ 17:30–21:00 mà ca trực T (17:15–21:00) vẫn sống, tiền trực vẫn tính.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { laDbCucBo, laTenDbTest } from "../../lib/security/url-db-cuc-bo";
import { seedShiftTemplates } from "../../lib/cham-cong/seed-core";
import { docDanhSachCap, dongDauRaHuyTruc, lapKeHoachMotDon } from "../../lib/cham-cong/don/huy-truc-don-cu";
import { huyTrucTheoDonNghi } from "../../lib/cham-cong/don/huy-truc-theo-nghi";

const DB_URL = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? "";
const isLocal = laDbCucBo(DB_URL) && laTenDbTest(DB_URL);
const d = isLocal ? describe : describe.skip;
if (!isLocal) console.warn(`[cham-cong/huy-truc-theo-nghi] SKIP: DATABASE_URL không trỏ Postgres local satarobo_test`);

const TAG = "cc-httn";
const utc = (y: number, m: number, dd: number) => new Date(Date.UTC(y, m - 1, dd));
const NOW_TEST = new Date("2026-10-20T03:00:00Z");
const SONG = ["PROPOSED", "WAITING_ACCEPTANCE", "ACCEPTED", "ACTIVE", "COMPLETED"] as const;

d("[HTTN-DB] duyệt đơn nghỉ huỷ ca trực trùng giờ", () => {
  const db = new PrismaClient({ datasourceUrl: DB_URL });
  let requests: typeof import("../../lib/cham-cong/requests");
  let huy: typeof import("../../lib/cham-cong/huy-don");
  let cs = "";
  let cs2 = ""; // cơ sở thứ hai: kỳ khoá / không có quyền ghi
  let cs3 = "";
  let policyId = "";
  let ltCoLuong = "";
  const actor = { id: "", name: "QL httn" };
  // Ô lưới như prod: nhập từ Excel, hai cụm quét (soCapQuetKyVong 2).
  const SEG_SC = [
    { start: "07:45", end: "11:30", kind: "WORK", orgUnitIds: [] },
    { start: "13:45", end: "17:30", kind: "WORK", orgUnitIds: [] },
  ];
  const SEG_CT = [
    { start: "13:45", end: "17:30", kind: "WORK", orgUnitIds: [] },
    { start: "17:30", end: "21:00", kind: "WORK", orgUnitIds: [] },
  ];
  const base = {
    hours: null, className: null, classId: null, targetUserId: null, requesterNewTemplateId: null, targetNewTemplateId: null,
    leaveTypeId: null, requestedInAt: null, requestedOutAt: null, requestedIn2At: null, requestedOut2At: null,
    chosenCenterId: null, detail: null, reason: "test", startTime: null, endTime: null, toDate: null,
  };

  async function damBaoChinhSach() {
    const sql = readFileSync(resolve(process.cwd(), "prisma/migrations/20261026090000_cong_parttime_nen/migration.sql"), "utf8");
    const m = /'(\{"loai":"SR_QD_238".*?\})'::jsonb/.exec(sql);
    if (!m) throw new Error("không thấy paramsJson SR.QD.238 trong migration");
    await db.compensationPolicyVersion.upsert({
      where: { code: "LEGACY" },
      update: {},
      create: { id: "cpv_legacy_truoc_15_10_2026", code: "LEGACY", name: "Cách tính cũ (trước SR.QD.238)", documentNo: "SR.QD.230", appliesTo: "PARTTIME", effectiveFrom: new Date("2000-01-01T00:00:00Z"), effectiveTo: new Date("2026-10-14T00:00:00Z"), paramsJson: { loai: "LEGACY" } },
    });
    const p = await db.compensationPolicyVersion.upsert({
      where: { code: "SR.QD.238" },
      update: {},
      create: { id: "cpv_sr_qd_238", code: "SR.QD.238", name: "Chính sách thù lao Nhân sự Parttime", documentNo: "SR.QD.238", appliesTo: "PARTTIME", effectiveFrom: new Date("2026-10-15T00:00:00Z"), paramsJson: JSON.parse(m[1]) },
      select: { id: true },
    });
    policyId = p.id;
  }

  async function cleanup() {
    const users = await db.user.findMany({ where: { email: { endsWith: `@${TAG}.test` } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    const reqs = await db.workRequest.findMany({ where: { requesterId: { in: ids } }, select: { id: true } });
    const duties = await db.operationsDutyAssignment.findMany({ where: { userId: { in: ids } }, select: { id: true } });
    await db.auditLog.deleteMany({ where: { entityId: { in: [...reqs.map((r) => r.id), ...duties.map((x) => x.id), ...ids] } } });
    await db.workUnit.deleteMany({ where: { userId: { in: ids } } });
    await db.operationsDutyAssignment.deleteMany({ where: { userId: { in: ids } } });
    await db.workRequest.deleteMany({ where: { requesterId: { in: ids } } });
    await db.staffAttendanceDay.deleteMany({ where: { userId: { in: ids } } });
    await db.staffTimeLog.deleteMany({ where: { userId: { in: ids } } });
    await db.shiftAssignment.deleteMany({ where: { userId: { in: ids } } });
    await db.attendancePeriod.deleteMany({ where: { centerId: { in: [cs2, cs3].filter(Boolean) } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
  }

  let soNguoi = 0;
  const nguoiMoi = async () =>
    (
      await db.user.create({
        data: { email: `nv${++soNguoi}@${TAG}.test`, name: `NV httn ${soNguoi}`, role: "TEACHER", roles: ["TEACHER"], password: "x", centerId: cs },
        select: { id: true },
      })
    ).id;

  beforeAll(async () => {
    requests = await import("../../lib/cham-cong/requests");
    huy = await import("../../lib/cham-cong/huy-don");
    await seedShiftTemplates(db);
    await damBaoChinhSach();
    const co = (slug: string) => db.center.upsert({ where: { slug: `${TAG}-${slug}` }, update: {}, create: { slug: `${TAG}-${slug}`, name: `CS httn ${slug}`, address: "x", code: `${TAG}-${slug}`.toUpperCase() }, select: { id: true } });
    cs = (await co("cs")).id;
    cs2 = (await co("cs2")).id;
    cs3 = (await co("cs3")).id;
    await cleanup();
    actor.id = (await db.user.create({ data: { email: `ql@${TAG}.test`, name: "QL httn", role: "CENTER_MANAGER", roles: ["CENTER_MANAGER"], password: "x", centerId: cs }, select: { id: true } })).id;
    ltCoLuong = (
      await db.leaveType.upsert({
        where: { code: `${TAG}-NP` },
        update: { paidRatio: 1, isActive: true },
        create: { code: `${TAG}-NP`, name: "Nghỉ phép httn", paidRatio: 1, countsAsWorked: false, isActive: true, displayOrder: 999 },
        select: { id: true },
      })
    ).id;
  });

  afterAll(async () => {
    await cleanup();
    await db.leaveType.deleteMany({ where: { code: `${TAG}-NP` } });
    await db.$disconnect();
  });

  const xepO = async (nv: string, ngay: Date, code: string, segments: unknown) => {
    const t = await db.shiftTemplate.findFirstOrThrow({ where: { code, centerId: null }, select: { id: true } });
    return db.shiftAssignment.create({ data: { userId: nv, centerId: cs, workDate: ngay, templateId: t.id, templateCode: code, segments: segments as never, source: "IMPORT", soCapQuetKyVong: 2 } });
  };
  const giaoTruc = (nv: string, ngay: Date, ca: string, centerId = cs) =>
    db.operationsDutyAssignment.create({
      data: { userId: nv, centerId, workDate: ngay, shiftCode: ca, policyVersionId: policyId, nguonGiao: "AP_KHUNG", status: "ACCEPTED", assignedById: actor.id },
      select: { id: true },
    });
  const nop = async (input: Record<string, unknown>) => {
    const s = await requests.submitAttendanceRequest({ now: NOW_TEST, ...base, ...input } as Parameters<typeof requests.submitAttendanceRequest>[0]);
    if (!s.ok) throw new Error(s.error);
    return s.id;
  };
  const duyet = (id: string, canWriteCenter: (c: string) => boolean = () => true) =>
    requests.decideRequest({ now: NOW_TEST, requestId: id, decision: "APPROVED", note: null, actor, canWriteCenter });
  const trangThaiTruc = async (nv: string) =>
    Object.fromEntries((await db.operationsDutyAssignment.findMany({ where: { userId: nv }, select: { workDate: true, shiftCode: true, status: true } })).map((x) => [`${x.workDate.toISOString().slice(0, 10)}|${x.shiftCode}`, x.status]));

  it("[HTTN-01] ca gây ra việc này: nghỉ theo giờ 17:30–21:00, trực T 17:15–21:00 ⇒ ca T HUỶ có audit; ô lưới CT giữ nguyên; người khác / ngày khác không bị đụng", async () => {
    const nv = await nguoiMoi();
    const khac = await nguoiMoi();
    const ngay = utc(2026, 11, 3);
    await xepO(nv, ngay, "CT", SEG_CT);
    await giaoTruc(nv, ngay, "T");
    await giaoTruc(nv, utc(2026, 11, 4), "T"); // ngày khác của CHÍNH người này
    await giaoTruc(khac, ngay, "T"); // người khác cùng ngày cùng ca
    const id = await nop({ requesterId: nv, kind: "LEAVE", fromDate: ngay, leaveTypeId: ltCoLuong, leaveDurationType: "HOURLY", startTime: "17:30", endTime: "21:00" });
    const r = await duyet(id);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.message).toContain("Huỷ 1 ca trực trùng giờ nghỉ: Tối 03/11");

    expect(await trangThaiTruc(nv)).toEqual({ "2026-11-03|T": "CANCELLED", "2026-11-04|T": "ACCEPTED" });
    expect(await trangThaiTruc(khac)).toEqual({ "2026-11-03|T": "ACCEPTED" });
    const o = await db.shiftAssignment.findMany({ where: { userId: nv, workDate: ngay }, select: { templateCode: true, status: true } });
    expect(o).toEqual([{ templateCode: "CT", status: "ACTIVE" }]);
    const dong = await db.operationsDutyAssignment.findFirstOrThrow({ where: { userId: nv, workDate: ngay }, select: { id: true } });
    const au = await db.auditLog.findFirst({ where: { entityId: dong.id, action: "PT_DUTY_CANCELLED" }, select: { reason: true } });
    expect(au?.reason).toBe(`Theo đơn nghỉ đã duyệt ${id}`);
    const don = await db.workRequest.findUniqueOrThrow({ where: { id }, select: { appliedEffect: true } });
    const truc = (don.appliedEffect as { truc: { daHuy: { id: string; ca: string }[] } }).truc;
    expect(truc.daHuy.map((x) => [x.id, x.ca])).toEqual([[dong.id, "T"]]);
  });

  it("[HTTN-02] nghỉ CẢ NGÀY ⇒ huỷ mọi ca trực trong ngày; ô nghỉ ghi lên lưới còn nguyên; huỷ đơn ⇒ ô cũ trả lại nhưng ca trực KHÔNG tự khôi phục (nói rõ)", async () => {
    const nv = await nguoiMoi();
    const ngay = utc(2026, 11, 5);
    await xepO(nv, ngay, "SC", SEG_SC);
    await giaoTruc(nv, ngay, "S");
    await giaoTruc(nv, ngay, "C");
    const id = await nop({ requesterId: nv, kind: "LEAVE", fromDate: ngay, leaveTypeId: ltCoLuong, leaveDurationType: "FULL_DAY" });
    const r = await duyet(id);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.message).toContain("Huỷ 2 ca trực trùng giờ nghỉ: Sáng 05/11, Chiều 05/11");
    expect(await trangThaiTruc(nv)).toEqual({ "2026-11-05|S": "CANCELLED", "2026-11-05|C": "CANCELLED" });
    // `huyTruc` ghi ngược lưới nhưng BỎ QUA ô nguồn LEAVE ⇒ ô nghỉ vừa ghi KHÔNG bị xoá / ghi đè.
    const o = await db.shiftAssignment.findMany({ where: { userId: nv, workDate: ngay, status: "ACTIVE" }, select: { templateCode: true, source: true } });
    expect(o).toEqual([{ templateCode: "P", source: "LEAVE" }]);

    // Huỷ đơn đã duyệt: ô cũ SC trả lại (ảnh chụp `o` còn nguyên), ca trực giữ CANCELLED + câu nói rõ.
    const y = await huy.yeuCauHuyDon({ requestId: id, requesterId: nv, requesterName: "NV", lyDo: "đổi ý", now: NOW_TEST });
    expect(y.ok).toBe(true);
    const q = await huy.quyetDinhHuy({ requestId: id, decision: "APPROVED", note: null, actor, canWriteCenter: () => true, now: NOW_TEST });
    expect(q.ok).toBe(true);
    if (q.ok) expect(q.message).toContain("KHÔNG tự khôi phục");
    const sau = await db.shiftAssignment.findMany({ where: { userId: nv, workDate: ngay, status: "ACTIVE" }, select: { templateCode: true } });
    expect(sau).toEqual([{ templateCode: "SC" }]);
    expect(await trangThaiTruc(nv)).toEqual({ "2026-11-05|S": "CANCELLED", "2026-11-05|C": "CANCELLED" });
  });

  it("[HTTN-03] nửa buổi CHIỀU của ô SC: huỷ ca C, GIỮ ca S cùng ngày (đúng hình dạng Lê Khôi 15/11 · Hoàng Trà My 29/11)", async () => {
    const nv = await nguoiMoi();
    const ngay = utc(2026, 11, 6);
    await xepO(nv, ngay, "SC", SEG_SC);
    await giaoTruc(nv, ngay, "S");
    await giaoTruc(nv, ngay, "C");
    const id = await nop({ requesterId: nv, kind: "LEAVE", fromDate: ngay, leaveTypeId: ltCoLuong, leaveDurationType: "HALF_DAY_PM" });
    expect((await duyet(id)).ok).toBe(true);
    expect(await trangThaiTruc(nv)).toEqual({ "2026-11-06|S": "ACCEPTED", "2026-11-06|C": "CANCELLED" });
  });

  it("[HTTN-04] nửa buổi SÁNG mà ca trực là C ⇒ KHÔNG đụng (Lê Nhật Thuận 29/11); câu duyệt không nhắc ca trực", async () => {
    const nv = await nguoiMoi();
    const ngay = utc(2026, 11, 9);
    await xepO(nv, ngay, "SC", SEG_SC);
    await giaoTruc(nv, ngay, "C");
    const id = await nop({ requesterId: nv, kind: "LEAVE", fromDate: ngay, leaveTypeId: ltCoLuong, leaveDurationType: "HALF_DAY_AM" });
    const r = await duyet(id);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.message ?? "").not.toMatch(/ca trực/);
    expect(await trangThaiTruc(nv)).toEqual({ "2026-11-09|C": "ACCEPTED" });
  });

  it("[HTTN-05] chỉ chạm một góc ca (nghỉ 11:00–11:30 vs ca S) ⇒ GIỮ dòng trực và nói rõ vì sao", async () => {
    const nv = await nguoiMoi();
    const ngay = utc(2026, 11, 10);
    await xepO(nv, ngay, "SC", SEG_SC);
    await giaoTruc(nv, ngay, "S");
    const id = await nop({ requesterId: nv, kind: "LEAVE", fromDate: ngay, leaveTypeId: ltCoLuong, leaveDurationType: "HOURLY", startTime: "11:00", endTime: "11:30" });
    const r = await duyet(id);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.message).toContain("GIỮ ca trực Sáng 10/11 chỉ trùng 30/225 phút");
    expect(await trangThaiTruc(nv)).toEqual({ "2026-11-10|S": "ACCEPTED" });
  });

  it("[HTTN-06] dòng trực ĐÃ có đơn vị công ⇒ GIỮ (tiền đã chốt không bị đơn nghỉ lật); đơn vị công đã VOIDED thì KHÔNG chặn", async () => {
    const nv = await nguoiMoi();
    const nv2 = await nguoiMoi();
    const ngay = utc(2026, 11, 11);
    for (const [u, status] of [[nv, "CONFIRMED"], [nv2, "VOIDED"]] as const) {
      await xepO(u, ngay, "CT", SEG_CT);
      const t = await giaoTruc(u, ngay, "T");
      await db.workUnit.create({
        data: {
          userId: u, centerId: cs, workDate: ngay, assignmentId: t.id, assignmentVersion: 1, role: "OPERATIONS_SUPPORT", workUnitType: "OPERATIONS_DUTY",
          quantity: 1, standardMinutes: 225, policyVersionId: policyId, rateSnapshot: 100_000, evidenceFingerprint: "fp", evidenceStatus: "OK",
          status, confirmationId: "cf", confirmedById: actor.id, confirmedAt: NOW_TEST,
        },
      });
    }
    const dk = { leaveTypeId: ltCoLuong, leaveDurationType: "HOURLY", startTime: "17:30", endTime: "21:00" };
    const r1 = await duyet(await nop({ requesterId: nv, kind: "LEAVE", fromDate: ngay, ...dk }));
    expect(r1.ok).toBe(true);
    if (r1.ok) expect(r1.message).toContain("GIỮ ca trực Tối 11/11: đã có đơn vị công được xác nhận");
    expect(await trangThaiTruc(nv)).toEqual({ "2026-11-11|T": "ACCEPTED" });
    expect((await duyet(await nop({ requesterId: nv2, kind: "LEAVE", fromDate: ngay, ...dk }))).ok).toBe(true);
    expect(await trangThaiTruc(nv2)).toEqual({ "2026-11-11|T": "CANCELLED" });
  });

  it("[HTTN-07] ca trực ở cơ sở có kỳ ĐÃ CHỐT SỔ ⇒ GIỮ; cơ sở người duyệt không có quyền ghi ⇒ GIỮ; cơ sở tự do ⇒ huỷ", async () => {
    const nv = await nguoiMoi();
    const ngay = utc(2026, 11, 12);
    await xepO(nv, ngay, "CT", SEG_CT);
    await giaoTruc(nv, ngay, "T", cs2); // kỳ 2026-11 của cs2 đã khoá
    await giaoTruc(nv, ngay, "C", cs3); // người duyệt không ghi được ở cs3
    await db.attendancePeriod.create({ data: { centerId: cs2, periodKey: "2026-11", status: "LOCKED" } });
    const id = await nop({ requesterId: nv, kind: "LEAVE", fromDate: ngay, leaveTypeId: ltCoLuong, leaveDurationType: "HOURLY", startTime: "13:45", endTime: "21:00" });
    const r = await duyet(id, (c) => c !== cs3);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.message).toContain("GIỮ ca trực Tối 12/11: kỳ 2026-11 đã chốt sổ");
      expect(r.message).toContain("GIỮ ca trực Chiều 12/11: không có quyền ghi ở cơ sở của ca trực");
    }
    expect(await trangThaiTruc(nv)).toEqual({ "2026-11-12|T": "ACCEPTED", "2026-11-12|C": "ACCEPTED" });
  });

  it("[HTTN-08] ca trực đã CANCELLED / người không có ca trực ⇒ không lỗi, không thêm chữ thừa", async () => {
    const nv = await nguoiMoi();
    const ngay = utc(2026, 11, 13);
    await xepO(nv, ngay, "CT", SEG_CT);
    const t = await giaoTruc(nv, ngay, "T");
    await db.operationsDutyAssignment.update({ where: { id: t.id }, data: { status: "CANCELLED" } });
    const r = await duyet(await nop({ requesterId: nv, kind: "LEAVE", fromDate: ngay, leaveTypeId: ltCoLuong, leaveDurationType: "HOURLY", startTime: "17:30", endTime: "21:00" }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.message ?? "").not.toMatch(/ca trực/);
    expect(await db.auditLog.count({ where: { entityId: t.id, action: "PT_DUTY_CANCELLED" } })).toBe(0);
    expect((await db.operationsDutyAssignment.count({ where: { userId: nv, status: { in: [...SONG] } } }))).toBe(0);
  });

  // ── DỌN dữ liệu cũ: đơn đã duyệt TRƯỚC khi mã biết huỷ trực, ca trực còn sống (hình dạng prod 18/12/2026) ──────────────────────────
  // Mô phỏng: duyệt đơn khi chưa có dòng trực, rồi mới tạo dòng trực cùng ngày — y hệt thứ tự thật của 5 ca tháng 11.
  describe("[HTTN-CU] script dọn ca trực còn sót dưới đơn nghỉ đã duyệt", () => {
    const dung = (v: ReturnType<typeof docDanhSachCap>) => {
      if (!v.ok) throw new Error(v.loi);
      return v.cap;
    };
    async function donCuVaTruc(nv: string, ngay: Date, dk: Record<string, unknown>, ca: string[], segs = SEG_SC, tpl = "SC") {
      await xepO(nv, ngay, tpl, segs);
      const id = await nop({ requesterId: nv, kind: "LEAVE", fromDate: ngay, leaveTypeId: ltCoLuong, ...dk });
      expect((await duyet(id)).ok).toBe(true);
      const trucIds: string[] = [];
      for (const c of ca) trucIds.push((await giaoTruc(nv, ngay, c)).id);
      return { donId: id, trucIds };
    }

    it("[HTTN-CU-01] nửa buổi chiều: khai đúng ca C ⇒ kế hoạch khớp; áp dụng huỷ ĐÚNG ca C, ca S cùng ngày còn nguyên, audit ghi lý do dọn", async () => {
      const nv = await nguoiMoi();
      const ngay = utc(2026, 11, 15);
      const { donId, trucIds } = await donCuVaTruc(nv, ngay, { leaveDurationType: "HALF_DAY_PM" }, ["S", "C"]);
      const [duyS, duyC] = trucIds;
      const kh = await lapKeHoachMotDon(db, donId, new Set([duyC]));
      expect(kh.ok).toBe(true);
      if (!kh.ok) return;
      const kq = await db.$transaction((tx) =>
        huyTrucTheoDonNghi(tx, { userId: nv, donId, tu: ngay, den: ngay, khungNghi: () => kh.khungNghi, canWriteCenter: () => true, actor: { id: null, name: "script" }, lyDo: `Dọn ca trực còn sót dưới đơn nghỉ đã duyệt ${donId}` }),
      );
      expect(kq.daHuy.map((x) => x.id)).toEqual([duyC]);
      expect(await trangThaiTruc(nv)).toEqual({ "2026-11-15|S": "ACCEPTED", "2026-11-15|C": "CANCELLED" });
      const au = await db.auditLog.findFirst({ where: { entityId: duyC, action: "PT_DUTY_CANCELLED" }, select: { reason: true } });
      expect(au?.reason).toContain("Dọn ca trực còn sót");
      expect(await db.auditLog.count({ where: { entityId: duyS, action: "PT_DUTY_CANCELLED" } })).toBe(0);
    });

    it("[HTTN-CU-02] khai THỪA một ca không bị luật chọn (ca S dưới đơn nghỉ chiều) ⇒ DỪNG, nêu rõ ca thừa", async () => {
      const nv = await nguoiMoi();
      const { donId, trucIds } = await donCuVaTruc(nv, utc(2026, 11, 16), { leaveDurationType: "HALF_DAY_PM" }, ["S", "C"]);
      const kh = await lapKeHoachMotDon(db, donId, new Set(trucIds));
      expect(kh.ok).toBe(false);
      if (!kh.ok) expect(kh.loi).toContain(`thiếu [${trucIds[0]}]`);
    });

    it("[HTTN-CU-03] khai THIẾU (luật chọn thêm một ca bạn chưa khai) ⇒ DỪNG, không âm thầm huỷ thêm", async () => {
      const nv = await nguoiMoi();
      const { donId, trucIds } = await donCuVaTruc(nv, utc(2026, 11, 17), { leaveDurationType: "FULL_DAY" }, ["S", "T"]);
      const kh = await lapKeHoachMotDon(db, donId, new Set([trucIds[0]]));
      expect(kh.ok).toBe(false);
      if (!kh.ok) expect(kh.loi).toContain(`thừa [${trucIds[1]}]`);
    });

    it("[HTTN-CU-04] đơn KHÔNG còn APPROVED (đã huỷ) / ca thuộc người khác / kỳ đã chốt / đã có đơn vị công ⇒ DỪNG với lý do riêng", async () => {
      const nv = await nguoiMoi();
      const khac = await nguoiMoi();
      const ngay = utc(2026, 11, 18);
      const { donId, trucIds } = await donCuVaTruc(nv, ngay, { leaveDurationType: "FULL_DAY" }, ["T"]);
      // ca của NGƯỜI KHÁC cùng ngày, khai nhầm vào đơn này
      const cuaKhac = (await giaoTruc(khac, ngay, "T")).id;
      const nham = await lapKeHoachMotDon(db, donId, new Set([trucIds[0], cuaKhac]));
      expect(nham.ok).toBe(false);
      if (!nham.ok) expect(nham.loi).toContain(`thiếu [${cuaKhac}]`);
      // đơn đã huỷ
      await db.workRequest.update({ where: { id: donId }, data: { status: "CANCELLED" } });
      const daHuy = await lapKeHoachMotDon(db, donId, new Set([trucIds[0]]));
      expect(daHuy).toMatchObject({ ok: false });
      if (!daHuy.ok) expect(daHuy.loi).toContain("không còn ở trạng thái đã duyệt");
      await db.workRequest.update({ where: { id: donId }, data: { status: "APPROVED" } });
      // đã có đơn vị công
      await db.workUnit.create({
        data: { userId: nv, centerId: cs, workDate: ngay, assignmentId: trucIds[0], assignmentVersion: 1, role: "OPERATIONS_SUPPORT", workUnitType: "OPERATIONS_DUTY", quantity: 1, standardMinutes: 225, policyVersionId: policyId, rateSnapshot: 1, evidenceFingerprint: "fp", evidenceStatus: "OK", status: "CONFIRMED", confirmationId: "cf", confirmedById: actor.id, confirmedAt: NOW_TEST },
      });
      const coCong = await lapKeHoachMotDon(db, donId, new Set([trucIds[0]]));
      expect(coCong.ok).toBe(false);
      if (!coCong.ok) expect(coCong.loi).toContain("đã có đơn vị công được xác nhận");
    });

    it("[HTTN-CU-05] đơn không phải đơn nghỉ phép / không tồn tại ⇒ DỪNG; danh sách cặp sai khuôn / trùng bị từ chối; dòng ký chỉ chứa id", async () => {
      const nv = await nguoiMoi();
      const ngayOt = utc(2026, 11, 19);
      const ot = await nop({ requesterId: nv, kind: "OT", fromDate: ngayOt, startTime: "18:00", endTime: "20:00" });
      // Đơn OT ĐÃ DUYỆT + người đó có ca trực cùng ngày khai kèm: nếu cổng «phải là đơn nghỉ phép» mất thì kế hoạch sẽ thành ok (cả ngày trùng mọi ca).
      await db.workRequest.update({ where: { id: ot }, data: { status: "APPROVED" } });
      const trucOt = (await giaoTruc(nv, ngayOt, "T")).id;
      const khongPhaiNghi = await lapKeHoachMotDon(db, ot, new Set([trucOt]));
      expect(khongPhaiNghi.ok).toBe(false);
      if (!khongPhaiNghi.ok) expect(khongPhaiNghi.loi).toContain("không phải đơn nghỉ phép");
      expect(await lapKeHoachMotDon(db, "cmkhongtontai0000000000", new Set(["x"]))).toMatchObject({ ok: false, loi: "không tìm thấy đơn" });
      const idA = "cmw03x35a01p8nad9d7ln1u7a";
      const idB = "cmwgkttrl0001te573heqi9my";
      expect(docDanhSachCap("")).toMatchObject({ ok: false });
      expect(docDanhSachCap("khongphaicuid:" + idB)).toMatchObject({ ok: false });
      expect(docDanhSachCap(idA)).toMatchObject({ ok: false });
      expect(docDanhSachCap(`${idA}:${idB}:${idB}`)).toMatchObject({ ok: false });
      expect(docDanhSachCap(`${idA}:${idB},${idA}:${idB}`)).toMatchObject({ ok: false });
      const ok = dung(docDanhSachCap(`${idA}:${idB}`));
      expect(dongDauRaHuyTruc(ok)).toEqual([`huy-truc-theo-nghi/v1|${idA}|${idB}`]);
    });
  });
});
