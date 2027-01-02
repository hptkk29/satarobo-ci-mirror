// tests/finance/tao-don-hoc-vien-db.test.ts — ba ô HỌC VIÊN (tên · ngày sinh · CCCD) khai ngay lúc TẠO ĐƠN, Postgres THẬT.
// 01/11/2026.
//
// Chạy:  DATABASE_URL=…/satarobo_test_hdnm DIRECT_URL=$DATABASE_URL pnpm exec vitest run -c vitest.db.config.ts tests/finance/tao-don-hoc-vien-db.test.ts
// KHÔNG gọi `resetDb()`: fixture tự dựng, tự dọn theo tiền tố (luật 18). Đồng hồ đóng băng (luật 19).
//
// VÌ SAO DB THẬT: bẫy đã gặp hai lần (`keHoachDot`, `soBuoi`) là «ô gửi lên từ form mà cột trên đơn KHÔNG BAO GIỜ có giá trị» —
// `z.object` gỡ khoá lạ im lặng, mọi test thuần vẫn xanh. Chỉ đọc lại cột sau `createOrderManualAction` mới chứng minh nó được ghi.
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from "vitest";

const h = vi.hoisted(() => ({ session: null as null | { user: { id: string; name: string; email: string; role: string; roles: string[] } } }));
vi.mock("@/lib/auth", () => ({ auth: async () => h.session }));
vi.mock("next/cache", async (goc) => {
  const m = await goc<typeof import("next/cache")>();
  return { ...m, revalidatePath: vi.fn(), revalidateTag: vi.fn() };
});
vi.mock("@/lib/audit/headers", () => ({ getRequestMetadata: async () => ({ ip: "10.0.0.9", userAgent: "vitest-db" }) }));
vi.mock("@/lib/email/trigger", () => ({ sendEmailForTrigger: vi.fn(async () => undefined) }));
vi.mock("@/lib/notify/order", () => ({ notifyOrderByZnsIfNoEmail: vi.fn() }));
vi.mock("@/lib/lead/tuong-tac/ghi", () => ({ ghiTuongTacLeadBoQuaLoi: vi.fn(async () => undefined) }));

import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { RUN_DB_TESTS, LY_DO_BO_QUA } from "@/tests/_helpers/db-gate";
import { assertTestDb, disconnectDb, seedOrg, seedRoles, seedUser } from "../e2e/_helpers/seed";
import { createOrderManualAction } from "@/app/(admin)/admin/orders/_actions";
import { resolveActor } from "@/lib/auth/actor";
import { xuatDuocHoaDon } from "@/lib/finance/hoa-don/nguoi-mua";
import { docDienSanDon } from "@/lib/orders/dien-san-don";
import { DIEN_SAN_TRONG } from "@/lib/orders/dien-san-don-kieu";

if (!RUN_DB_TESTS) console.warn(`[TDH-DB] BỎ QUA bộ chạm DB: ${LY_DO_BO_QUA}`);
vi.setConfig({ testTimeout: 60_000, hookTimeout: 180_000 });

const P = "ci-tdh-";
const KHOA = `${P}khoa`;
const LEAD = `${P}lead`;
const CON_A = `${P}con-a`;
const HV = `${P}hv`;
const PTTT = `${P}pttt`;
const CCCD = "048215001234";
const CCCD_B = "048217005678";
const CON_B = `${P}con-b`;
const HOM_NAY = new Date("2026-11-01T03:00:00Z");

type Nguoi = "admin" | "qlcs1" | "ketoan";
const NGUOI: Record<Nguoi, { role: Role; vai: string; donVi: "CS1" | "HO" }> = {
  admin: { role: "SUPER_ADMIN", vai: "SUPER_ADMIN", donVi: "HO" },
  qlcs1: { role: "CENTER_MANAGER", vai: "CENTER_MANAGER", donVi: "CS1" }, // students:edit, KHÔNG payments:view-pii
  ketoan: { role: "ACCOUNTANT", vai: "HO_ACCOUNTANT", donVi: "HO" }, // KHÔNG students:edit
};
const DS = Object.keys(NGUOI) as Nguoi[];
const id = {} as Record<Nguoi, string>;
const email = (n: Nguoi) => `${P}${n}@ci.test`;
const phien = (n: Nguoi) => ({ user: { id: id[n], name: `Fixture ${n}`, email: email(n), role: NGUOI[n].role, roles: [NGUOI[n].role] } });

let CS1 = "";
let dem = 0;

async function donDon() {
  const ids = (await db.order.findMany({ where: { customerName: { startsWith: P } }, select: { id: true } })).map((d) => d.id);
  if (ids.length > 0) {
    await db.auditLog.deleteMany({ where: { entityType: "Order", entityId: { in: ids } } });
    await db.qrSession.deleteMany({ where: { paymentRequest: { orderId: { in: ids } } } });
    await db.paymentRequest.deleteMany({ where: { orderId: { in: ids } } });
    await db.orderStatusHistory.deleteMany({ where: { orderId: { in: ids } } });
    await db.orderItem.deleteMany({ where: { orderId: { in: ids } } });
    await db.order.deleteMany({ where: { id: { in: ids } } });
  }
}
async function donHoSo() {
  await db.auditLog.deleteMany({ where: { entityType: "Student", entityId: HV } });
  await db.auditLog.deleteMany({ where: { entityType: "Lead", entityId: LEAD } });
  await db.student.deleteMany({ where: { id: HV } });
  await db.leadChild.deleteMany({ where: { leadId: LEAD } });
  await db.lead.deleteMany({ where: { id: LEAD } });
}
async function donNguoi() {
  const xs = (await db.user.findMany({ where: { email: { startsWith: P } }, select: { id: true } })).map((u) => u.id);
  if (xs.length > 0) {
    await db.userOrgRole.deleteMany({ where: { userId: { in: xs } } });
    await db.user.deleteMany({ where: { id: { in: xs } } });
  }
}

/** Hồ sơ: phiếu lead + một em + học viên nối em đó; ngày sinh / CCCD của HỌC VIÊN còn TRỐNG (tuỳ chọn). */
async function dungHoSo(o: { hvDob?: Date | null; hvCccd?: string | null } = {}) {
  await donHoSo();
  await db.lead.create({
    data: {
      id: LEAD, parentName: `${P}Phụ huynh`, phone: "0905123477", centerId: CS1,
      children: { create: [{ id: CON_A, fullName: "Bé Hoàng", dob: new Date("2015-03-09T00:00:00Z") }] },
    },
  });
  await db.student.create({
    data: {
      id: HV, name: "Bé Hoàng", dateOfBirth: o.hvDob ?? null, nationalId: o.hvCccd ?? null,
      parentName: `${P}Phụ huynh`, parentPhone: "0905123477", centerId: CS1, leadId: LEAD, leadChildId: CON_A,
    },
  });
}

const dong = () => ({
  type: "COURSE_ENROLLMENT" as const, itemName: "Khoá fixture", quantity: 1, unitPrice: 5_000_000, leadChildId: CON_A,
  metadata: { courseId: KHOA, soBuoi: 11 },
});
function don(them: Record<string, unknown> = {}) {
  return {
    type: "COURSE" as const, status: "PENDING_PAYMENT" as const, customerCity: "Tp Đà Nẵng", customerName: `${P}khach-${++dem}`, customerPhone: "0905123477",
    customerEmail: "", leadId: LEAD, centerId: CS1, paymentMethodId: PTTT, items: [dong()], shippingFee: 0, ...them,
  };
}
const docDon = (customerName: string) => db.order.findFirstOrThrow({ where: { customerName } });

describe.skipIf(!RUN_DB_TESTS)("[TDH-DB] ba ô học viên lúc tạo đơn — Postgres + RBAC v2 + scopedDb THẬT", () => {
  const rbacGoc = process.env.RBAC_V2_ENABLED;

  beforeAll(async () => {
    assertTestDb();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(HOM_NAY);
    await donDon();
    await donHoSo();
    await donNguoi();
    await seedOrg(["HO", "CS1", "CS2"]);
    await seedRoles();
    CS1 = (await db.center.findUniqueOrThrow({ where: { code: "CS1" }, select: { id: true } })).id;
    for (const n of DS) {
      const u = await seedUser({ email: email(n), name: `${P}${n}`, role: NGUOI[n].role });
      id[n] = u.id;
      const [vai, dv] = await Promise.all([
        db.roleDef.findUniqueOrThrow({ where: { code: NGUOI[n].vai }, select: { id: true } }),
        db.orgUnit.findUniqueOrThrow({ where: { code: NGUOI[n].donVi }, select: { id: true } }),
      ]);
      await db.userOrgRole.create({
        data: { userId: u.id, orgUnitId: dv.id, roleId: vai.id, status: "ACTIVE", grantedById: u.id, effectiveFrom: new Date("2026-01-01T00:00:00Z") },
      });
    }
    await db.course.upsert({
      where: { id: KHOA }, create: { id: KHOA, name: "Khoá fixture", slug: KHOA, price: 5_000_000, totalSessions: 11 },
      update: { price: 5_000_000, totalSessions: 11 },
    });
    await db.paymentMethod.deleteMany({ where: { id: PTTT } });
    await db.paymentMethod.create({ data: { id: PTTT, code: `${P}CK`, name: "Chuyển khoản (fixture)", type: "BANK_TRANSFER", isActive: true, centerId: null } });
  });

  beforeEach(async () => {
    h.session = phien("admin");
    process.env.RBAC_V2_ENABLED = "true"; // như prod
    vi.setSystemTime(HOM_NAY);
    await donDon();
    await dungHoSo();
  });

  afterAll(async () => {
    try {
      h.session = null;
      if (rbacGoc === undefined) delete process.env.RBAC_V2_ENABLED;
      else process.env.RBAC_V2_ENABLED = rbacGoc;
      vi.useRealTimers();
      await donDon();
      await donHoSo();
      await db.paymentMethod.deleteMany({ where: { id: PTTT } });
      await db.course.deleteMany({ where: { id: KHOA } });
      await donNguoi();
    } finally {
      await disconnectDb();
    }
  });

  it("[TDH-DB-01] form gửi 3 ô ⇒ CỘT TRÊN ĐƠN có giá trị (ngày sinh = nửa đêm UTC của ngày VN); hồ sơ trống được điền; tên hồ sơ KHÔNG bị đè", async () => {
    const d = don({ invoiceStudentName: "Hoàng Gia Bảo", invoiceStudentDob: "2015-03-09", invoiceStudentCccd: CCCD });
    const res = await createOrderManualAction(d);
    expect(res.ok, JSON.stringify(res)).toBe(true);
    if (!res.ok) return;
    expect(res.canhBaoHoSo).toBeNull();
    const o = await docDon(d.customerName);
    expect(o.invoiceStudentName).toBe("Hoàng Gia Bảo");
    expect(o.invoiceStudentDob?.toISOString()).toBe("2015-03-09T00:00:00.000Z");
    expect(o.invoiceStudentCccd).toBe(CCCD);
    const hv = await db.student.findUniqueOrThrow({ where: { id: HV } });
    expect(hv.dateOfBirth?.toISOString()).toBe("2015-03-09T00:00:00.000Z"); // ô trống ⇒ được điền
    expect(hv.nationalId).toBe(CCCD);
    expect(hv.name).toBe("Bé Hoàng"); // hồ sơ đã có tên ⇒ KHÔNG đè bằng tên gõ ở form tạo đơn
  });

  // 20/12/2026 — chủ dự án: «nhập 1 lần dùng cho tất cả». Form điền sẵn từ hồ sơ nên giá trị KHÁC hồ sơ là sale đang SỬA ⇒ hồ sơ nhận giá trị mới
  // (luật 01/11 «không đè» đã đảo). TÊN thì vẫn không bao giờ bị đè.
  it("[TDH-DB-02] hồ sơ đã có ngày sinh / CCCD khác ⇒ giá trị vừa nhập thắng; tên hồ sơ và tên phụ huynh giữ nguyên", async () => {
    await dungHoSo({ hvDob: new Date("2014-01-02T00:00:00Z"), hvCccd: "079099001111" });
    const d = don({ invoiceStudentName: "Tên Gõ Khác", invoiceStudentDob: "2015-03-09", invoiceStudentCccd: CCCD });
    const res = await createOrderManualAction(d);
    expect(res.ok, JSON.stringify(res)).toBe(true);
    const hv = await db.student.findUniqueOrThrow({ where: { id: HV } });
    expect(hv.dateOfBirth?.toISOString()).toBe("2015-03-09T00:00:00.000Z");
    expect(hv.nationalId).toBe(CCCD);
    expect([hv.name, hv.parentName]).toEqual(["Bé Hoàng", `${P}Phụ huynh`]);
  });

  it("[TDH-DB-03] đối chứng ÂM: không khai học viên ⇒ ba cột null; hồ sơ chỉ nhận TỈNH, ô học viên không đổi", async () => {
    const d = don({ customerCccd: "048080000001" });
    const res = await createOrderManualAction(d);
    expect(res.ok, JSON.stringify(res)).toBe(true);
    if (!res.ok) return;
    expect(res.canhBaoHoSo).toBeNull();
    const o = await docDon(d.customerName);
    expect([o.invoiceStudentName, o.invoiceStudentDob, o.invoiceStudentCccd]).toEqual([null, null, null]);
    const hv = await db.student.findUniqueOrThrow({ where: { id: HV } });
    expect([hv.name, hv.dateOfBirth, hv.nationalId]).toEqual(["Bé Hoàng", null, null]);
    expect(hv.city).toBe("Tp Đà Nẵng");
    // Người mua trên đơn khác tên phụ huynh trên hồ sơ ⇒ CCCD đó KHÔNG gắn vào phụ huynh của hồ sơ.
    expect([hv.parentName, hv.parentNationalId]).toEqual([`${P}Phụ huynh`, null]);
    const lead = await db.lead.findUniqueOrThrow({ where: { id: LEAD } });
    expect([lead.city, lead.parentNationalId]).toEqual(["Tp Đà Nẵng", null]);
  });

  it("[TDH-DB-08] tên người mua ĐÚNG là phụ huynh trên hồ sơ ⇒ CCCD phụ huynh được lưu vào học viên VÀ phiếu lead", async () => {
    const d = don({ customerCccd: "048080000001" });
    d.customerName = `${P}Phụ huynh`;
    const res = await createOrderManualAction(d);
    expect(res.ok, JSON.stringify(res)).toBe(true);
    const hv = await db.student.findUniqueOrThrow({ where: { id: HV } });
    const lead = await db.lead.findUniqueOrThrow({ where: { id: LEAD } });
    expect([hv.parentNationalId, lead.parentNationalId]).toEqual(["048080000001", "048080000001"]);
  });

  it("[TDH-DB-04] CCCD sai độ dài / ngày sinh ở tương lai ⇒ TỪ CHỐI, không đơn nào được tạo", async () => {
    const xau = don({ invoiceStudentCccd: "12345" });
    const r1 = await createOrderManualAction(xau);
    expect(r1.ok).toBe(false);
    const tuongLai = don({ invoiceStudentDob: "2030-01-01" });
    const r2 = await createOrderManualAction(tuongLai);
    expect(r2.ok).toBe(false);
    expect(await db.order.count({ where: { customerName: { in: [xau.customerName, tuongLai.customerName] } } })).toBe(0);
  });

  it("[TDH-DB-05] người lập đơn không có `students:edit` vẫn lưu được thông tin vừa nhập sang hồ sơ (20/12/2026)", async () => {
    h.session = phien("ketoan");
    const d = don({ invoiceStudentDob: "2015-03-09", invoiceStudentCccd: CCCD });
    const res = await createOrderManualAction(d);
    expect(res.ok, JSON.stringify(res)).toBe(true);
    if (!res.ok) return;
    const hv = await db.student.findUniqueOrThrow({ where: { id: HV } });
    expect(hv.nationalId).toBe(CCCD);
  });

  it("[TDH-DB-06] QLCS (orders:view-pii, không payments:view-pii): ngày sinh và CCCD đều sang hồ sơ học viên và con trên phiếu", async () => {
    h.session = phien("qlcs1");
    const d = don({ invoiceStudentDob: "2015-03-09", invoiceStudentCccd: CCCD });
    const res = await createOrderManualAction(d);
    expect(res.ok, JSON.stringify(res)).toBe(true);
    if (!res.ok) return;
    const hv = await db.student.findUniqueOrThrow({ where: { id: HV } });
    expect(hv.dateOfBirth?.toISOString()).toBe("2015-03-09T00:00:00.000Z");
    expect(hv.nationalId).toBe(CCCD);
    const con = await db.leadChild.findUniqueOrThrow({ where: { id: CON_A } });
    expect(con.nationalId).toBe(CCCD);
  });

  it("[TDH-DB-09] đơn chỉ có TÊN · SĐT · TỈNH ⇒ đủ điều kiện xuất hoá đơn, không phải vào sửa lại", async () => {
    const d = don();
    const res = await createOrderManualAction(d);
    expect(res.ok, JSON.stringify(res)).toBe(true);
    const o = await docDon(d.customerName);
    expect([o.customerAddress, o.customerWard, o.invoiceBuyerName]).toEqual([null, null, null]);
    expect(xuatDuocHoaDon({ ...o, conChoNguoiMua: null })).toBe(true);
  });

  it("[TDH-DB-10] HAI CON (một đã có hồ sơ, một chưa) qua action thật: mỗi em nhận đúng ngày sinh + CCCD của mình", async () => {
    await db.leadChild.create({ data: { id: CON_B, leadId: LEAD, fullName: "Bé Bình" } });
    const d = don({
      customerAddress: "12 Lê Lợi",
      customerWard: "Phường Hải Châu",
      items: [{ ...dong(), leadChildId: undefined, studentId: HV }, { ...dong(), leadChildId: CON_B }],
      hocVien: [
        { studentId: HV, ten: "Bé Hoàng", ngaySinh: "2015-03-09", cccd: CCCD },
        { leadChildId: CON_B, ten: "Bé Bình", ngaySinh: "2017-07-20", cccd: CCCD_B },
      ],
    });
    const res = await createOrderManualAction(d);
    expect(res.ok, JSON.stringify(res)).toBe(true);
    const o = await docDon(d.customerName);
    expect([o.invoiceStudentName, o.invoiceStudentCccd]).toEqual(["Bé Hoàng", CCCD]);
    expect(o.invoiceHocVienThem).toEqual([{ ten: "Bé Bình", ngaySinh: "2017-07-20", cccd: CCCD_B }]);
    const hv = await db.student.findUniqueOrThrow({ where: { id: HV } });
    expect([hv.dateOfBirth?.toISOString().slice(0, 10), hv.nationalId, hv.city, hv.address]).toEqual(["2015-03-09", CCCD, "Tp Đà Nẵng", "12 Lê Lợi"]);
    const [a, b] = await Promise.all([CON_A, CON_B].map((i) => db.leadChild.findUniqueOrThrow({ where: { id: i } })));
    expect([a!.dob?.toISOString().slice(0, 10), a!.nationalId]).toEqual(["2015-03-09", CCCD]);
    expect([b!.dob?.toISOString().slice(0, 10), b!.nationalId]).toEqual(["2017-07-20", CCCD_B]);
    const lead = await db.lead.findUniqueOrThrow({ where: { id: LEAD } });
    expect([lead.city, lead.ward, lead.addressLine]).toEqual(["Tp Đà Nẵng", "Phường Hải Châu", "12 Lê Lợi"]);
  });

  it("[TDH-DB-11] điền sẵn cho lần sau: đúng từng con; thiếu quyền PII chỉ có tên; lead của người khác thì trống", async () => {
    await db.leadChild.create({ data: { id: CON_B, leadId: LEAD, fullName: "Bé Bình", dob: new Date("2017-07-20T00:00:00Z"), nationalId: CCCD_B } });
    await db.lead.update({ where: { id: LEAD }, data: { city: "Đà Nẵng", addressLine: "12 Lê Lợi", parentNationalId: "048080000001", assignedToId: id.qlcs1 } });
    await db.student.update({ where: { id: HV }, data: { nationalId: CCCD } });
    const actor = await resolveActor(id.admin);
    const chung = { actor, userId: id.admin, canManageAll: true, xemPii: true, xemPiiLead: true, leadId: LEAD, studentIds: [HV], leadChildIds: [CON_B] };

    const du = await docDienSanDon(chung);
    expect(du.con[`hv:${HV}`]!.cccd).toBe(CCCD);
    expect(du.con[`lc:${CON_B}`]).toEqual({ ten: "Bé Bình", ngaySinh: "2017-07-20", cccd: CCCD_B });
    expect([du.giaDinh.diaChi, du.giaDinh.cccd, du.giaDinh.tinhId !== null]).toEqual(["12 Lê Lợi", "048080000001", true]);

    const khongLienHeLead = await docDienSanDon({ ...chung, xemPiiLead: false });
    expect([khongLienHeLead.giaDinh.diaChi, khongLienHeLead.giaDinh.cccd, khongLienHeLead.con[`lc:${CON_B}`]!.cccd]).toEqual(["", "", ""]);

    const khongPii = await docDienSanDon({ ...chung, xemPii: false });
    expect(khongPii.giaDinh.diaChi).toBe("");
    expect(khongPii.con[`lc:${CON_B}`]).toEqual({ ten: "Bé Bình", ngaySinh: "", cccd: "" });

    expect(await docDienSanDon({ ...chung, canManageAll: false, userId: id.admin })).toEqual(DIEN_SAN_TRONG);
    expect((await docDienSanDon({ ...chung, canManageAll: false, userId: id.qlcs1 })).giaDinh.diaChi).toBe("12 Lê Lợi");
  });

  it("[TDH-DB-07] vết kiểm toán của đơn và của học viên KHÔNG chứa số CCCD", async () => {
    const d = don({ invoiceStudentCccd: CCCD });
    const res = await createOrderManualAction(d);
    expect(res.ok, JSON.stringify(res)).toBe(true);
    const o = await docDon(d.customerName);
    const vet = await db.auditLog.findMany({ where: { OR: [{ entityType: "Order", entityId: o.id }, { entityType: "Student", entityId: HV }] } });
    expect(vet.length).toBeGreaterThan(0);
    expect(JSON.stringify(vet)).not.toContain(CCCD);
  });
});
