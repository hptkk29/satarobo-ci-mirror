// tests/cham-cong/nghi-viec-lich.spec.ts — người đã nghỉ rời lịch ca (chủ dự án báo 29/11/2026). Postgres LOCAL; tự SKIP nếu không có.
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { laDbCucBo, laTenDbTest } from "../../lib/security/url-db-cuc-bo";
import { seedShiftTemplates } from "../../lib/cham-cong/seed-core";
import { loadCenterMap } from "../../lib/cham-cong/home-center";

const DB_URL = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? "";
const d = laDbCucBo(DB_URL) && laTenDbTest(DB_URL) ? describe : describe.skip;
const TAG = "cc-nghi-viec";
const ngay = (s: string) => new Date(`${s}T00:00:00.000Z`);
const NOW = new Date("2026-09-20T05:00:00.000Z");

d("[NGHI-DB] người đã nghỉ", () => {
  const db = new PrismaClient({ datasourceUrl: DB_URL });
  let cs = "";
  let nghi = "";
  let lam = "";
  let tplId = "";

  const donDep = async () => {
    const ids = (await db.user.findMany({ where: { email: { endsWith: `@${TAG}.test` } }, select: { id: true } })).map((u) => u.id);
    await db.staffAttendanceDay.deleteMany({ where: { userId: { in: ids } } });
    await db.shiftAssignment.deleteMany({ where: { userId: { in: ids } } });
    await db.shiftWeeklyPattern.deleteMany({ where: { userId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.employee.deleteMany({ where: { employeeCode: { startsWith: TAG } } });
  };

  beforeAll(async () => {
    await seedShiftTemplates(db);
    await donDep();
    cs = (await db.center.upsert({ where: { slug: `${TAG}-cs` }, update: {}, create: { slug: `${TAG}-cs`, name: "CS nghỉ việc", address: "x", code: "NGV1" }, select: { id: true } })).id;
    tplId = (await db.shiftTemplate.findFirstOrThrow({ where: { code: "S", centerId: null }, select: { id: true } })).id;
    const tao = async (key: string, status: "ACTIVE" | "RESIGNED") => {
      const e = await db.employee.create({ data: { employeeCode: `${TAG}-${key}`, fullName: key, jobTitle: "GV", department: "BAN_GIAM_DOC", status } });
      const u = await db.user.create({ data: { email: `${key}@${TAG}.test`, name: key, role: "TEACHER", roles: ["TEACHER"], password: "x", centerId: cs, employeeId: e.id } });
      await db.shiftWeeklyPattern.create({ data: { userId: u.id, centerId: cs, weekday: 2, templateId: tplId, templateCode: "S", sheetName: key, effectiveFrom: ngay("2000-01-01") } });
      for (const day of ["2026-09-08", "2026-09-15", "2026-09-22", "2026-10-06"]) {
        await db.shiftAssignment.create({ data: { userId: u.id, centerId: cs, workDate: ngay(day), templateId: tplId, templateCode: "S", segments: [], placeMode: "AT_UNITS", attendanceMode: "REQUIRED", dayCredit: 1, source: "IMPORT" } });
      }
      // Ngày công thật cuối cùng: 08/09. Ngày 15/09 có dòng ngày công nhưng 0 công (engine sinh theo ô ca).
      await db.staffAttendanceDay.create({ data: { userId: u.id, centerId: cs, workDate: ngay("2026-09-08"), dayCreditEarned: 1 } });
      await db.staffAttendanceDay.create({ data: { userId: u.id, centerId: cs, workDate: ngay("2026-09-15"), dayCreditEarned: 0 } });
      return u.id;
    };
    nghi = await tao("nghi", "RESIGNED");
    lam = await tao("lam", "ACTIVE");
  });

  afterAll(async () => {
    await donDep();
    await db.$disconnect();
  });

  const luoi = async (ky: string) => {
    const { loadLuoiPhanCa } = await import("../../lib/cham-cong/luoi-phan-ca-db");
    return loadLuoiPhanCa({ sdb: db as never, coSo: cs, ky, orgUnitId: null, unitHere: "NGV1", unitOf: () => "NGV1", today: "2026-09-20" });
  };

  it("[NGHI-DB-01] mốc = ngày có công cuối; dòng 0 công không tính; người đang làm không có trong mốc", async () => {
    const { docMocDaNghi } = await import("../../lib/cham-cong/nguoi-da-nghi-db");
    const moc = await docMocDaNghi([nghi, lam], NOW);
    expect([...moc]).toEqual([[nghi, "2026-09-08"]]);
  });

  it("[NGHI-DB-02] lưới: tháng còn làm giữ lịch tới ngày cuối, tháng sau không còn dòng — dù khung và ô ca vẫn mở", async () => {
    const t9 = await luoi("2026-09");
    expect(Object.keys(t9.rows.find((r) => r.userId === nghi)!.cells)).toEqual(["8"]);
    expect(Object.keys(t9.rows.find((r) => r.userId === lam)!.cells)).toEqual(["8", "15", "22"]);
    expect((await luoi("2026-10")).rows.map((r) => r.userId)).toEqual([lam]);
  });

  it("[NGHI-DB-03] sinh lưới từ khung bỏ qua người đã nghỉ", async () => {
    const { generateMonthAssignments } = await import("../../lib/cham-cong/generate-db");
    const kq = await generateMonthAssignments({ db: db as never, periodKey: "2026-11", centerMap: await loadCenterMap(), centerIds: [cs], canWriteCenter: () => true, actorUserId: lam, homNay: ngay("2026-09-20"), ghiThat: false, ghiDeNhapTay: false, boQuaKyDaChot: false });
    expect(kq.people).toBe(1);
    expect(new Set(kq.chiTiet.map((c) => c.userId))).toEqual(new Set([lam]));
  });

  it("[NGHI-DB-04] cho nghỉ ⇒ đóng khung, huỷ ô SAU hôm nay; quá khứ và người khác giữ nguyên", async () => {
    const { dongLichKhiNghiViec } = await import("../../lib/cham-cong/nghi-viec-lich-db");
    expect(await dongLichKhiNghiViec(nghi, NOW)).toEqual({ khung: 1, oCa: 2 });
    const o = async (userId: string) => (await db.shiftAssignment.findMany({ where: { userId, status: "ACTIVE" }, orderBy: { workDate: "asc" } })).map((a) => a.workDate.toISOString().slice(5, 10));
    expect(await o(nghi)).toEqual(["09-08", "09-15"]);
    expect(await o(lam)).toHaveLength(4);
    expect(await db.shiftWeeklyPattern.count({ where: { userId: lam, effectiveTo: null } })).toBe(1);
  });
});
