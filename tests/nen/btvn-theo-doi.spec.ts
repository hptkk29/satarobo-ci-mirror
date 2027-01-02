// tests/nen/btvn-theo-doi.spec.ts — [BTVN-DB-*] màn "Theo dõi BTVN" của quản lý cơ sở, Postgres THẬT.
//
// Chạy:  pnpm test:nen-db
//
// Vì sao cần DB: Assignment KHÔNG ∈ SCOPED_MODELS, nên cách ly cơ sở nằm trong `where` viết tay
// của loader — `where` sai vẫn trả mảng hợp lệ, test thuần không nói được gì.
// Mỗi ca tự dựng lại từ đầu (chạy MỘT MÌNH vẫn xanh — luật 18).
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { scopedDb } from "@/lib/db-scope";
import type { Actor } from "@/lib/auth/actor";
import { parseClassListFilters } from "@/lib/classes/list-filter";
import { RUN_DB_TESTS, LY_DO_BO_QUA } from "@/tests/_helpers/db-gate";
import { loadChiTietBai, loadLopTheoBoLoc, loadTheoDoiLop } from "@/app/(admin)/admin/btvn/_data";

if (!RUN_DB_TESTS) console.warn(`[BTVN-DB] BỎ QUA bộ chạm DB: ${LY_DO_BO_QUA}`);

const T = "fx-btvn-";
const id = (s: string) => `${T}${s}`;
const CS = id("cs");
const CS_KHAC = id("cs-khac");
const KHOA = id("khoa");
const LOP = id("lop");
const HV = [id("hv-an"), id("hv-binh"), id("hv-nghi")] as const;
const B = [id("b1"), id("b2"), id("b3")] as const;
const BAI = id("bai-giao");
const BAI_NHAP = id("bai-nhap");
const BAI_LE = id("bai-khong-buoi");
const BAI_TREN_LOP = id("bai-tren-lop");

const quanLy = (centerId: string): Actor => ({
  userId: id("ql"),
  isSuperAdmin: false,
  isHoLevel: false,
  orgRoles: [],
  permissions: [],
  visibleCenterIds: [centerId],
  visibleOrgUnitIds: [],
  grantsAllow: new Set<string>(),
  assignedClassIds: new Set<string>(),
});

async function don() {
  await db.assignmentSubmission.deleteMany({ where: { assignment: { classId: LOP } } });
  await db.assignment.deleteMany({ where: { classId: LOP } });
  await db.classSession.deleteMany({ where: { classId: LOP } });
  await db.enrollment.deleteMany({ where: { classId: LOP } });
  await db.class.deleteMany({ where: { id: LOP } });
  await db.course.deleteMany({ where: { id: KHOA } });
  await db.student.deleteMany({ where: { id: { in: [...HV] } } });
  await db.center.deleteMany({ where: { id: { in: [CS, CS_KHAC] } } });
}

async function dung() {
  await don();
  await db.center.create({ data: { id: CS, name: "Cơ sở BTVN", slug: id("cs"), address: "114 Hoàng Diệu" } });
  await db.center.create({ data: { id: CS_KHAC, name: "Cơ sở BTVN khác", slug: id("cs-khac"), address: "211 Nguyễn Hữu Thọ" } });
  await db.course.create({ data: { id: KHOA, name: "Khoá BTVN", slug: id("khoa") } });
  await db.class.create({ data: { id: LOP, name: "Lớp BTVN", courseId: KHOA, centerId: CS } });
  const ten = ["An", "Bình", "Đã nghỉ"];
  for (const [i, sid] of HV.entries()) {
    await db.student.create({ data: { id: sid, name: ten[i]!, centerId: CS } });
    await db.enrollment.create({
      data: { studentId: sid, classId: LOP, courseId: KHOA, centerId: CS, status: i === 2 ? "WITHDREW" : i === 1 ? "COMPLETED" : "STUDYING" },
    });
  }
  for (const [i, bid] of B.entries()) {
    await db.classSession.create({
      data: { id: bid, classId: LOP, centerId: CS, date: new Date(`2026-10-0${i + 1}T10:45:00.000Z`), status: "COMPLETED" },
    });
  }
  const bai = { classId: LOP, description: "Mô tả", kind: "HOMEWORK" as const };
  await db.assignment.create({ data: { ...bai, id: BAI, title: "Bài buổi 1", status: "PUBLISHED", classSessionId: B[0] } });
  await db.assignment.create({ data: { ...bai, id: BAI_NHAP, title: "Bài nháp buổi 2", status: "DRAFT", classSessionId: B[1] } });
  await db.assignment.create({ data: { ...bai, id: BAI_LE, title: "Bài không gắn buổi", status: "PUBLISHED" } });
  await db.assignment.create({
    data: { ...bai, id: BAI_TREN_LOP, title: "Bài trên lớp buổi 3", kind: "CLASSWORK", status: "PUBLISHED", classSessionId: B[2] },
  });
  await db.assignmentSubmission.create({ data: { assignmentId: BAI, studentId: HV[0], status: "GRADED", score: 8, feedback: "Tốt" } });
  await db.assignmentSubmission.create({ data: { assignmentId: BAI, studentId: HV[1], status: "LATE" } });
}

const loc = (sdb: ReturnType<typeof scopedDb>, sp: Record<string, string> = {}, gv: string | null = null) =>
  loadLopTheoBoLoc(sdb, parseClassListFilters(sp), gv);
const idLop = async (...a: Parameters<typeof loc>) => (await loc(...a)).lops.map((l) => l.id);

describe.skipIf(!RUN_DB_TESTS)("[BTVN-DB] Theo dõi BTVN", () => {
  beforeEach(dung);
  afterAll(async () => {
    await don();
    await db.$disconnect();
  });

  it("[BTVN-DB-01] QLCS đúng cơ sở thấy: buổi đã giao / đang soạn / chưa giao, và bài không gắn buổi", async () => {
    const sdb = scopedDb(quanLy(CS));
    expect(await idLop(sdb)).toContain(LOP);
    const d = await loadTheoDoiLop(sdb, LOP, null);
    expect(d?.buoi.map((b) => [b.sessionId, b.giao])).toEqual([
      [B[0], "da-giao"],
      [B[1], "dang-soan"],
      // Buổi 3 chỉ có bài TRÊN LỚP ⇒ vẫn là chưa giao BTVN.
      [B[2], "chua-giao"],
    ]);
    expect(d?.baiKhongGanBuoi.map((b) => b.id)).toEqual([BAI_LE]);
  });

  it("[BTVN-DB-02] điểm từng bạn: gồm bạn đã kết khoá, không gồm bạn đã nghỉ", async () => {
    const a = quanLy(CS);
    const d = await loadChiTietBai(scopedDb(a), a, BAI, null);
    expect(d?.dong.map((x) => [x.name, x.status, x.score])).toEqual([
      ["An", "GRADED", 8],
      ["Bình", "LATE", null],
    ]);
    expect(d?.tongHop).toMatchObject({ tong: 2, daNop: 2, choCham: 1, daCham: 1, diemTB: 8 });
  });

  it("[BTVN-DB-03] QLCS cơ sở KHÁC không thấy lớp, không mở được bài kể cả khi biết id", async () => {
    const a = quanLy(CS_KHAC);
    const sdb = scopedDb(a);
    expect(await idLop(sdb)).not.toContain(LOP);
    expect(await loadTheoDoiLop(sdb, LOP, null)).toBeNull();
    expect(await loadChiTietBai(sdb, a, BAI, null)).toBeNull();
  });

  it("[BTVN-DB-04] bộ lọc: khớp thì ra lớp, không khớp thì không; chip vẫn đếm lớp ngoài trạng thái đang chọn", async () => {
    const sdb = scopedDb(quanLy(CS));
    expect(await idLop(sdb, { q: "lớp btvn", centerId: CS, courseId: KHOA })).toEqual([LOP]);
    expect(await idLop(sdb, { q: "không có lớp nào tên này" })).toEqual([]);
    expect(await idLop(sdb, { courseId: id("khoa-khac") })).toEqual([]);
    // Lớp dựng ở trạng thái mặc định PLANNED.
    expect(await idLop(sdb, { status: "PLANNED" })).toEqual([LOP]);
    const dangDay = await loc(sdb, { status: "ACTIVE" });
    expect(dangDay.lops).toEqual([]);
    expect(dangDay.statusCounts).toEqual({ PLANNED: 1 });
    // Sĩ số: có một bạn đang học ⇒ không phải lớp trống.
    expect(await idLop(sdb, { siSo: "available" })).toEqual([LOP]);
    expect(await idLop(sdb, { siSo: "empty" })).toEqual([]);
  });

  it("[BTVN-DB-05] người chỉ xem lớp mình: ép về lớp của chính họ, gõ teacherId người khác cũng không mở rộng", async () => {
    const sdb = scopedDb(quanLy(CS));
    expect(await idLop(sdb, {}, id("gv-khac"))).toEqual([]);
    expect(await idLop(sdb, { centerId: CS_KHAC })).toEqual([]);
  });

  it("[BTVN-DB-06] bảng lớp: số từng dòng khớp dữ liệu và KHỚP với màn chi tiết", async () => {
    const sdb = scopedDb(quanLy(CS));
    const now = new Date("2026-12-01T00:00:00.000Z");
    const { lops } = await loadLopTheoBoLoc(sdb, parseClassListFilters({ q: "lớp btvn" }), null, now);
    expect(lops).toHaveLength(1);
    expect(lops[0]).toMatchObject({
      id: LOP,
      soHv: 2,
      buoi: { daQua: 3, daGiao: 1, chuaGiao: 2 },
      // 2 bài đã giao (nháp và bài trên lớp không tính) × 2 bạn; bạn đã nghỉ không vào mẫu số.
      bai: { soBai: 2, luot: 4, daNop: 2, nopTre: 1, choCham: 1, diemTB10: 8 },
    });
    const d = await loadTheoDoiLop(sdb, LOP, null, now);
    expect({ buoi: d?.thongKeBuoi, bai: d?.thongKeBai }).toEqual({ buoi: lops[0]!.buoi, bai: lops[0]!.bai });
    expect(d?.cotBai.map((c) => c.id)).toEqual([BAI, BAI_LE]);
    expect(d?.bangDiem.map((x) => [x.name, x.o.map((o) => o.score ?? o.status)])).toEqual([
      ["An", [8, "NOT_SUBMITTED"]],
      ["Bình", ["LATE", "NOT_SUBMITTED"]],
    ]);
  });

  it("[BTVN-DB-07] người chỉ xem lớp mình: không mở được lớp/bài của người khác dù biết id", async () => {
    const a = quanLy(CS);
    const sdb = scopedDb(a);
    expect(await loadTheoDoiLop(sdb, LOP, id("gv-khac"))).toBeNull();
    expect(await loadChiTietBai(sdb, a, BAI, id("gv-khac"))).toBeNull();
    // Đối chứng dương: người xem được mọi lớp thì mở được cả hai.
    expect(await loadTheoDoiLop(sdb, LOP, null)).not.toBeNull();
    expect(await loadChiTietBai(sdb, a, BAI, null)).not.toBeNull();
  });
});
