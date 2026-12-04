// @vitest-environment node
/**
 * [KC1-TP-*] Owner 30/11/2026 (KC-1 mục 5): THU HỒI TAY quyền học ĐÃ TRẢ TIỀN đòi thêm quyền chuyên biệt `onl:student:revoke-paid`; thu hồi kỳ miễn phí giữ quyền cũ; hoàn tiền hệ thống không đổi.
 * Chạy qua `runAction` THẬT (zod → can() → handler → AuditLog) trên Postgres thật. Quyền của vai lấy từ CHÍNH `ROLE_SEED`.
 *
 * AN TOÀN DB: dọn bằng `donBangOnl` (cổng theo TÊN database) + xoá theo tiền tố `CI_KC1TP_` / `ci-kc1tp-`.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "../../lib/db";
import type { Actor } from "../../lib/auth/actor";
import { runAction } from "../../lib/actions/factory";
import { ROLE_SEED } from "../../prisma/seed-roles";
import { cauHinhThuHoiQuyen } from "../../lib/elearning-online/actions";
import { caiDatKhoiDauChoBanNhap } from "../../lib/elearning-online/cai-dat-hoc-tap";
import { docHocVienTrongKhoa } from "../../lib/elearning-online/hoc-vien-khoa";
import { doiTrangThaiBan, taoKhoa } from "../../lib/elearning-online/khoa-hoc";
import { themBai, themChuong } from "../../lib/elearning-online/noi-dung";
import { luuCaiDat, phatHanh, xemTruocPhatHanh } from "../../lib/elearning-online/phien-ban";
import { capQuyenHoc, khoaTuVanQuyen, thuHoiQuyenHoc } from "../../lib/elearning-online/quyen-hoc-db";
import { RUN_DB_TESTS } from "../_helpers/db-gate";
import { donBangOnl } from "./_onl-don";

const P = "CI_KC1TP_";
const NGAY = 86_400_000;
/** Mọi mốc TƯƠNG ĐỐI theo đồng hồ thật — action tự đọc `new Date()` (QA-10). */
const truocDay = (soNgay: number) => new Date(Date.now() - soNgay * NGAY);
const QUYEN_TRA_PHI = "onl:student:revoke-paid";
const THIEU = "THIEU_QUYEN_THU_HOI_TRA_PHI";
let n = 0;
let admin = "";

async function don() {
  await donBangOnl(db);
  await db.auditLog.deleteMany({ where: { module: "elearning-online", actorName: "Người thử KC1-TP" } });
  await db.student.deleteMany({ where: { name: { startsWith: P } } });
  await db.user.deleteMany({ where: { email: { startsWith: "ci-kc1tp-" } } });
}

async function hocVien() {
  return (await db.student.create({ data: { name: `${P}hv-${++n}-${Math.random().toString(36).slice(2, 6)}` }, select: { id: true } })).id;
}

async function dungKhoa(thang: number | null = 6) {
  const t = await taoKhoa(db, { code: `CI-KC1TP-${Date.now().toString(36).toUpperCase()}-${++n}`, name: `${P}Khoá ${n}`, listPrice: 500_000, salePrice: 500_000, validityMonths: thang, renewalEnabled: false }, null);
  if (!t.ok) throw new Error(t.thongBao);
  const ch = await themChuong(db, { versionId: t.draftVersionId, title: "C1" });
  if (!ch.ok) throw new Error("chuong");
  const b = await themBai(db, { versionId: t.draftVersionId, chapterId: ch.chapterId, kind: "READ", title: "B1", contentJson: { body: "nội dung" } });
  if (!b.ok) throw new Error(b.thongBao);
  const l = await luuCaiDat(db, { versionId: t.draftVersionId, caiDat: caiDatKhoiDauChoBanNhap() });
  if (!l.ok) throw new Error(l.thongBao);
  const xt = await xemTruocPhatHanh(db, t.courseId, null);
  if (!xt.ok) throw new Error(xt.thongBao);
  const ph = await phatHanh(db, { courseId: t.courseId, dauVet: xt.xemTruoc.dauVet, xacNhan: "PHAT HANH" }, null, new Date());
  if (!ph.ok) throw new Error(ph.thongBao);
  await doiTrangThaiBan(db, { courseId: t.courseId, saleStatus: "ON_SALE" });
  return t.courseId;
}

const capMienPhi = async (studentId: string, courseId: string, now: Date) => {
  const r = await capQuyenHoc(db, { studentId, courseId, loai: "CAP_MIEN_PHI", now, idempotencyKey: `ci-kc1tp-mp-${++n}-${Date.now()}` });
  expect(r.ok, JSON.stringify(r)).toBe(true);
};
const muaKhoa = (studentId: string, courseId: string, now: Date) =>
  capQuyenHoc(db, { studentId, courseId, loai: "MUA", now, idempotencyKey: `ci-kc1tp-mua-${++n}-${Date.now()}`, orderId: `gia-lap-${n}`, daKiemCongBanLucDatDon: now });
const muaOk = async (studentId: string, courseId: string, now: Date) => {
  const r = await muaKhoa(studentId, courseId, now);
  expect(r.ok, JSON.stringify(r)).toBe(true);
};

type HinhDong = "CHI_TRA_PHI" | "CHI_MIEN_PHI" | "HAI_KY";
async function dung(hinh: HinhDong, thang: number | null = 6) {
  const hs = await hocVien();
  const k = await dungKhoa(thang);
  if (hinh !== "CHI_TRA_PHI") await capMienPhi(hs, k, truocDay(20));
  if (hinh !== "CHI_MIEN_PHI") await muaOk(hs, k, truocDay(1));
  return { hs, k };
}

type Cap = { studentId: string; courseId: string };
const cap = (x: { hs: string; k: string }): Cap => ({ studentId: x.hs, courseId: x.k });
const dongQuyen = (x: { hs: string; k: string }) => db.onlEntitlement.findUniqueOrThrow({ where: { studentId_courseId: cap(x) } });
/** Ảnh chụp mọi thứ một lượt thu hồi có thể ghi — để khẳng định «bị từ chối thì KHÔNG ghi gì». */
async function anh(x: { hs: string; k: string }) {
  const r = await dongQuyen(x);
  return {
    dong: r,
    suKien: await db.onlEntitlementEvent.count({ where: { entitlementId: r.id } }),
    audit: await db.auditLog.count({ where: { module: "elearning-online", entityType: "OnlEntitlement", action: "REVOKE", entityId: r.id } }),
    gianDoan: await db.onlAttemptInterruption.count({ where: { entitlementId: r.id } }),
  };
}

/** Actor dựng từ RoleDef của seed; `them` = quyền cấp THÊM cho đúng ca này. */
function actorCua(code: string, them: { vaiThem?: string[]; capTheoNguoi?: string[]; boQuyen?: string[] } = {}): Actor {
  const role = ROLE_SEED.find((r) => r.code === code);
  if (!role) throw new Error(`Thiếu vai ${code}`);
  const quyen = [...role.perms.map((p) => ({ action: p.action, scopeType: p.scopeType })), ...(them.vaiThem ?? []).map((action) => ({ action, scopeType: "GLOBAL" }))].filter((p) => !them.boQuyen?.includes(p.action));
  return {
    userId: admin, isSuperAdmin: code === "SUPER_ADMIN", isHoLevel: true, orgRoles: [], permissions: quyen.map((p) => ({ ...p, centerScope: "ALL" })),
    permissionGrants: [], roleIds: [], groupIds: [], visibleCenterIds: [], visibleOrgUnitIds: [], grantsAllow: new Set<string>(them.capTheoNguoi ?? []), assignedClassIds: new Set<string>(),
  } as unknown as Actor;
}

async function thu(x: { hs: string; k: string }, pham: string | undefined, actor: Actor = actorCua("TRAINING")) {
  const r = await runAction(cauHinhThuHoiQuyen, actor, { ...cap(x), idempotencyKey: `ci-kc1tp-th-${++n}-${Date.now()}`, ...(pham ? { pham } : {}) }, { actorName: "Người thử KC1-TP", reason: "Kiểm thử thu hồi quyền trả phí" });
  return r.res.ok ? "OK" : r.res.error.code;
}

describe.skipIf(!RUN_DB_TESTS)("[KC1-TP] quyền chuyên biệt khi thu hồi quyền ĐÃ TRẢ TIỀN (Postgres thật)", () => {
  beforeAll(async () => {
    await don();
    admin = (await db.user.create({ data: { name: `${P}admin`, email: `ci-kc1tp-admin-${Date.now()}@example.test`, role: "SUPER_ADMIN" }, select: { id: true } })).id;
  }, 120_000);
  afterAll(don, 120_000);

  it("[KC1-TP-01] 🔴 dòng CHỈ trả phí: Đào tạo (có quyền thu hồi, KHÔNG có quyền trả phí) bị từ chối ở `TAT_CA` · vắng `pham` · `TRA_PHI` — không ghi một thứ gì", async () => {
    const x = await dung("CHI_TRA_PHI");
    const truoc = await anh(x);
    for (const pham of ["TAT_CA", undefined, "TRA_PHI"]) expect(await thu(x, pham), String(pham)).toBe(THIEU);
    expect(await anh(x)).toEqual(truoc);
    expect(truoc.dong).toMatchObject({ status: "ACTIVE", paidRevokedAt: null });
    // phạm vi miễn phí không có kỳ để cắt ⇒ báo đúng lý do, không phải lý do quyền
    expect(await thu(x, "MIEN_PHI")).toBe("KHONG_CO_KY_DE_THU_HOI");
  });

  it("[KC1-TP-02] 🔴 dòng HAI KỲ: `TAT_CA` / `TRA_PHI` bị từ chối; `MIEN_PHI` đi bằng quyền cũ và KHÔNG chạm kỳ trả phí; sau đó `TAT_CA` vẫn bị chặn vì phần mua còn", async () => {
    const x = await dung("HAI_KY");
    const truoc = await anh(x);
    for (const pham of ["TAT_CA", "TRA_PHI"]) expect(await thu(x, pham), pham).toBe(THIEU);
    expect(await anh(x)).toEqual(truoc);
    expect(await thu(x, "MIEN_PHI")).toBe("OK");
    const sau = await dongQuyen(x);
    expect(sau).toMatchObject({ status: "ACTIVE", source: "PURCHASE", paidRevokedAt: null });
    expect(sau.paidExpiresAt).toEqual(truoc.dong.paidExpiresAt);
    expect(sau.freeRevokedAt).not.toBeNull();
    expect(await thu(x, "TAT_CA")).toBe(THIEU);
  });

  it("[KC1-TP-03] đối chứng: dòng CHỈ miễn phí — `TAT_CA` và `MIEN_PHI` vẫn theo quyền cũ", async () => {
    for (const pham of ["TAT_CA", undefined, "MIEN_PHI"]) {
      const x = await dung("CHI_MIEN_PHI");
      expect(await thu(x, pham), String(pham)).toBe("OK");
      expect((await dongQuyen(x)).status).toBe("REVOKED");
    }
  });

  it("[KC1-TP-04] kỳ trả phí ĐÃ bị thu hồi trước đó (không còn gì của phần mua để cắt) ⇒ `TAT_CA` theo quyền cũ", async () => {
    const x = await dung("HAI_KY");
    expect((await thuHoiQuyenHoc(db, { ...cap(x), pham: "TRA_PHI", choPhepCatTraPhi: true, reason: "Dựng ca: phần mua đã bị cắt", idempotencyKey: `ci-kc1tp-cat-${++n}`, now: new Date() })).ok).toBe(true);
    expect(await thu(x, "TAT_CA")).toBe("OK");
    expect((await dongQuyen(x)).status).toBe("REVOKED");
  });

  it("[KC1-TP-05] 🔴 kỳ trả phí đã HẾT HẠN nhưng chưa bị thu hồi vẫn là quyền đã mua ⇒ `TAT_CA` đòi quyền trả phí", async () => {
    const hs = await hocVien();
    const k = await dungKhoa(1);
    await muaOk(hs, k, truocDay(90));
    await capMienPhi(hs, k, truocDay(1));
    const x = { hs, k };
    expect((await dongQuyen(x)).paidExpiresAt!.getTime()).toBeLessThan(Date.now());
    const truoc = await anh(x);
    expect(await thu(x, "TAT_CA")).toBe(THIEU);
    expect(await anh(x)).toEqual(truoc);
    expect(await thu(x, "MIEN_PHI")).toBe("OK");
  });

  it("[KC1-TP-06] 🔴 DƯƠNG: có thêm quyền trả phí (theo vai · theo người) hoặc Quản trị tối cao ⇒ thu hồi được; CHỈ có quyền trả phí mà thiếu quyền thu hồi ⇒ vẫn bị từ chối", async () => {
    const a = await dung("HAI_KY");
    expect(await thu(a, "TRA_PHI", actorCua("TRAINING", { vaiThem: [QUYEN_TRA_PHI] }))).toBe("OK");
    expect((await dongQuyen(a)).paidRevokedAt).not.toBeNull();
    expect((await dongQuyen(a)).freeRevokedAt).toBeNull();

    const b = await dung("HAI_KY");
    expect(await thu(b, "TAT_CA", actorCua("TRAINING", { capTheoNguoi: [QUYEN_TRA_PHI] }))).toBe("OK");
    expect((await dongQuyen(b)).status).toBe("REVOKED");

    const c = await dung("CHI_TRA_PHI");
    expect(await thu(c, undefined, actorCua("SUPER_ADMIN"))).toBe("OK");

    const d = await dung("CHI_TRA_PHI");
    const truoc = await anh(d);
    expect(await thu(d, "TRA_PHI", actorCua("TRAINING", { vaiThem: [QUYEN_TRA_PHI], boQuyen: ["onl:student:revoke"] }))).toBe("PERMISSION_DENIED");
    expect(await anh(d)).toEqual(truoc);
  });

  it("[KC1-TP-07] 🔴 quét TOÀN BỘ vai của seed: ngoài Quản trị tối cao (đường bỏ qua của `can()`), KHÔNG vai nào cắt được quyền đã trả tiền", async () => {
    const x = await dung("CHI_TRA_PHI");
    const truoc = await anh(x);
    const ketQua: Record<string, string> = {};
    for (const r of ROLE_SEED.filter((v) => v.code !== "SUPER_ADMIN")) ketQua[r.code] = await thu(x, "TAT_CA", actorCua(r.code));
    expect(await anh(x)).toEqual(truoc);
    expect(Object.entries(ketQua).filter(([, v]) => v === THIEU).map(([k]) => k), "vai có quyền thu hồi nhưng thiếu quyền trả phí").toEqual(["TRAINING"]);
    expect([...new Set(Object.entries(ketQua).filter(([k]) => k !== "TRAINING").map(([, v]) => v))]).toEqual(["PERMISSION_DENIED"]);
    expect(await thu(x, "TAT_CA", actorCua("SUPER_ADMIN"))).toBe("OK");
  });

  it("[KC1-TP-08] 🔴 chen TẤT ĐỊNH: dòng lúc bấm chỉ có miễn phí, lượt MUA commit trước khi lượt thu hồi lấy được khoá cặp ⇒ `TAT_CA` bị từ chối, phần vừa mua còn nguyên", async () => {
    const x = await dung("CHI_MIEN_PHI");
    const soDangCho = async () => Number((await db.$queryRaw<{ c: bigint }[]>`select count(*) as c from pg_locks where locktype = 'advisory' and not granted`)[0]!.c);
    const doiNguoiCho = async (soNguoi: number) => {
      for (let i = 0; i < 200; i++) {
        if ((await soDangCho()) >= soNguoi) return true;
        await new Promise((r) => setTimeout(r, 25));
      }
      return false;
    };
    let luotMua!: ReturnType<typeof muaKhoa>;
    let luotThu!: Promise<string>;
    await db.$transaction(
      async (tx) => {
        await khoaTuVanQuyen(tx, x.hs, x.k);
        luotMua = muaKhoa(x.hs, x.k, new Date());
        expect(await doiNguoiCho(1)).toBe(true);
        luotThu = thu(x, "TAT_CA");
        expect(await doiNguoiCho(2), "lượt thu hồi phải xếp hàng trên khoá cặp").toBe(true);
      },
      { timeout: 60_000, maxWait: 10_000 },
    );
    expect((await luotMua).ok).toBe(true);
    expect(await luotThu).toBe(THIEU);
    expect(await dongQuyen(x)).toMatchObject({ status: "ACTIVE", paidRevokedAt: null, freeRevokedAt: null });
  });

  /** Dòng ĐỜI CŨ (8 cột kỳ NULL) + sổ sự kiện theo đúng thứ tự thời gian — hình dạng mã trước KC-1 để lại. */
  async function dongDoiCu(nguonDong: "PURCHASE" | "FREE_GRANT", so: Array<{ kind: "GRANTED" | "RENEWED" | "REOPENED_AFTER_EXPIRY" | "REOPENED_AFTER_REVOKE" | "REVOKED"; source: "PURCHASE" | "FREE_GRANT" | null }>) {
    const hs = await hocVien();
    const k = await dungKhoa(6);
    const r = await db.onlEntitlement.create({ data: { studentId: hs, courseId: k, status: "ACTIVE", source: nguonDong, startsAt: truocDay(40), expiresAt: new Date(Date.now() + 200 * NGAY), anchorDay: 1 } });
    for (const [i, e] of so.entries()) {
      await db.onlEntitlementEvent.create({ data: { entitlementId: r.id, kind: e.kind, source: e.source, idempotencyKey: `ci-kc1tp-cu-${++n}-${Date.now()}`, toExpiresAt: r.expiresAt, createdAt: truocDay(40 - i) } });
    }
    return { hs, k };
  }

  it("[KC1-TP-09] 🔴 dòng đời cũ nhãn MIỄN PHÍ nhưng đã nối lượt MUA (lỗi K1): cả `TAT_CA` lẫn `MIEN_PHI` đòi quyền trả phí — kể cả sau khi quản trị tặng thêm trên dòng đó", async () => {
    const x = await dongDoiCu("FREE_GRANT", [{ kind: "GRANTED", source: "FREE_GRANT" }, { kind: "RENEWED", source: "PURCHASE" }]);
    const truoc = await anh(x);
    for (const pham of ["TAT_CA", "MIEN_PHI"]) expect(await thu(x, pham), pham).toBe(THIEU);
    expect(await anh(x)).toEqual(truoc);
    await capMienPhi(x.hs, x.k, new Date()); // ghi lần đầu bằng mã hai kỳ: thời gian đã mua nằm lẫn trong kỳ miễn phí
    expect((await dongQuyen(x)).paidStartsAt).toBeNull();
    for (const pham of ["TAT_CA", "MIEN_PHI"]) expect(await thu(x, pham), `sau khi tặng: ${pham}`).toBe(THIEU);
    expect(await thu(x, "MIEN_PHI", actorCua("TRAINING", { vaiThem: [QUYEN_TRA_PHI] }))).toBe("OK");
  });

  it("[KC1-TP-10] đời cũ: nguồn `PURCHASE` đòi quyền trả phí; thời gian mua của chuỗi ĐÃ CHẾT (mở lại bằng miễn phí / đã thu hồi toàn bộ rồi cấp lại) không đòi", async () => {
    const mua = await dongDoiCu("PURCHASE", [{ kind: "GRANTED", source: "PURCHASE" }]);
    expect(await thu(mua, "TAT_CA")).toBe(THIEU);
    const moLai = await dongDoiCu("FREE_GRANT", [{ kind: "GRANTED", source: "PURCHASE" }, { kind: "REOPENED_AFTER_EXPIRY", source: "FREE_GRANT" }]);
    expect(await thu(moLai, "TAT_CA")).toBe("OK");
    const sauThuHoi = await dongDoiCu("FREE_GRANT", [{ kind: "GRANTED", source: "PURCHASE" }, { kind: "REVOKED", source: null }, { kind: "REOPENED_AFTER_REVOKE", source: "FREE_GRANT" }]);
    expect(await thu(sauThuHoi, "TAT_CA")).toBe("OK");
  });

  it("[KC1-TP-11] màn quản trị đọc ĐÚNG vị từ của cổng ghi (`coQuyenTraPhi`) — gồm dòng đời cũ K1", async () => {
    const k = await dungKhoa(6);
    const tao = async (ten: string, buoc: (hs: string) => Promise<void>) => {
      const hs = await hocVien();
      await buoc(hs);
      return [hs, ten] as const;
    };
    const ds = new Map([
      await tao("tra-phi", (hs) => muaOk(hs, k, truocDay(1))),
      await tao("mien-phi", (hs) => capMienPhi(hs, k, truocDay(1))),
      await tao("tra-phi-da-cat", async (hs) => {
        await capMienPhi(hs, k, truocDay(20));
        await muaOk(hs, k, truocDay(1));
        await thuHoiQuyenHoc(db, { studentId: hs, courseId: k, pham: "TRA_PHI", choPhepCatTraPhi: true, reason: "Dựng ca: cắt phần mua", idempotencyKey: `ci-kc1tp-cat-${++n}`, now: new Date() });
      }),
      await tao("k1", async (hs) => {
        const r = await db.onlEntitlement.create({ data: { studentId: hs, courseId: k, status: "ACTIVE", source: "FREE_GRANT", startsAt: truocDay(40), expiresAt: new Date(Date.now() + 200 * NGAY), anchorDay: 1 } });
        await db.onlEntitlementEvent.create({ data: { entitlementId: r.id, kind: "GRANTED", source: "FREE_GRANT", idempotencyKey: `ci-kc1tp-k1a-${++n}`, createdAt: truocDay(40) } });
        await db.onlEntitlementEvent.create({ data: { entitlementId: r.id, kind: "RENEWED", source: "PURCHASE", idempotencyKey: `ci-kc1tp-k1b-${++n}`, createdAt: truocDay(39) } });
      }),
    ]);
    const kq = await docHocVienTrongKhoa(db, { courseId: k, coTrang: 50 }, { now: new Date(), xemPii: false });
    const co = Object.fromEntries(kq.nhom.flatMap((g) => g.hocVien).map((h) => [ds.get(h.studentId), h.coQuyenTraPhi]));
    expect(co).toEqual({ "tra-phi": true, "mien-phi": false, "tra-phi-da-cat": false, k1: true });
  });

  it("[KC1-TP-12] lõi: khai `choPhepCatTraPhi` khác `true` (kể cả quên khai từ ngoài TypeScript) ⇒ từ chối trước mọi phép ghi", async () => {
    const x = await dung("CHI_TRA_PHI");
    const truoc = await anh(x);
    for (const gia of [false, undefined, "true", 1]) {
      const r = await thuHoiQuyenHoc(db, { ...cap(x), pham: "TAT_CA", choPhepCatTraPhi: gia as unknown as boolean, reason: "Thử cổng ở lõi quyền học", idempotencyKey: `ci-kc1tp-loi-${++n}`, now: new Date() });
      expect(r, String(gia)).toMatchObject({ ok: false, ma: THIEU });
    }
    expect(await anh(x)).toEqual(truoc);
  });
});
