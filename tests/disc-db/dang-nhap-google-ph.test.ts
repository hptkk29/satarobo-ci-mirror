// @vitest-environment node
/**
 * [GG-DB] Đăng nhập Google cho phụ huynh trên Postgres THẬT (`ci_test`): luật khớp + phép ghi thật (`google-ph-prisma.ts`), cột mới `User.contactPhone`,
 * unique `Account(provider, providerAccountId)`. Dữ liệu GIẢ (email `.invalid`, `sub` ngẫu nhiên); mọi bản ghi tạo ra được dọn ở `afterAll`.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers({ "user-agent": "vitest" }) }));

import { db } from "../../lib/db";
import { GO_GOOGLE_KHI_DAT_LAI, quyetDinhGoogle } from "../../lib/auth/google-ph";
import { taoGoogleDeps } from "../../lib/auth/google-ph-prisma";
import { canHoanTatHoSoGoogle, ghiHoSoGoogle } from "../../lib/auth/ho-so-google";
import { gopGoogleVaoTaiKhoanCu } from "../../lib/auth/gop-google";
import { docSoCanXacMinhGoogle, TB_CHUA_XAC_MINH, xacNhanSdtGoogle } from "../../lib/auth/xac-minh-google";
import { docGoogleCuaToi, goLienKetGoogle, hoanTatLienKet, xacNhanMatKhauDeLienKet } from "../../lib/auth/lien-ket-google";
import { kyVe } from "../../lib/auth/ve-lien-ket";
import { TRAN_KE_SACH } from "../../lib/tu-sach/ke-sach";
import bcrypt from "bcryptjs";
import { createHmac } from "node:crypto";
import { KHOA, RUN, assertCiTest, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const LUOT = Date.now().toString();
let dem = 0;
const hoSo = () => {
  const n = `${LUOT}${++dem}`;
  return { sub: n, email: `gg-${n}@example.invalid`, hd: "example.invalid", email_verified: true, name: "Phụ Huynh Giả" };
};

describeDb("[GG-DB] đăng nhập Google — DB thật", () => {
  const ids = new Set<string>();
  const vao = async (h: ReturnType<typeof hoSo>) => {
    const r = await quyetDinhGoogle(h, taoGoogleDeps());
    if (r.ok) ids.add(r.userId);
    return r;
  };
  const tao = async (email: string, doi: Record<string, unknown> = {}) => {
    const u = await db.user.create({ data: { email, role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true, emailVerified: new Date(), ...doi }, select: { id: true } });
    ids.add(u.id);
    return u.id;
  };

  beforeAll(async () => {
    await assertCiTest();
    vi.stubEnv("PH_DANG_NHAP_GOOGLE_ENABLED", "true");
    vi.stubEnv("AUTH_GOOGLE_ID", "id");
    vi.stubEnv("AUTH_GOOGLE_SECRET", "bi-mat");
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    const userId = { in: [...ids] };
    await db.otpRequest.deleteMany({ where: { userId } });
    await db.student.deleteMany({ where: { parentUserId: userId } });
    await db.sitePolicyAcceptance.deleteMany({ where: { userId } });
    await db.discGiaDinh.deleteMany({ where: { ownerUserId: userId } });
    await db.account.deleteMany({ where: { userId } });
    await db.user.deleteMany({ where: { id: userId } });
  });

  it("[GG-DB-01] người mới: tạo một PARENT + Account không token; vào lần hai ⇒ cùng tài khoản; hồ sơ thiếu số ⇒ gác, ghi `contactPhone` ⇒ hết gác", async () => {
    const h = hoSo();
    const a = await vao(h);
    expect(a.ok).toBe(true);
    expect(await vao(h)).toEqual(a);
    const u = await db.user.findFirstOrThrow({ where: { email: h.email }, include: { accounts: true } });
    expect(u).toMatchObject({ role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", password: null, phone: null, contactPhone: null });
    expect(u.accounts).toHaveLength(1);
    expect(u.accounts[0]).toMatchObject({ provider: "google", providerAccountId: h.sub, access_token: null, refresh_token: null, id_token: null });
    expect(await canHoanTatHoSoGoogle(u.id)).toBe(true);
    await ghiHoSoGoogle(u.id, { hoTen: "Tên Mới", soDienThoai: "84905000001" });
    expect(await canHoanTatHoSoGoogle(u.id)).toBe(false);
    await ghiHoSoGoogle(u.id, { hoTen: "Đè", soDienThoai: "84905000002" });
    expect(await db.user.findUniqueOrThrow({ where: { id: u.id }, select: { name: true, phone: true, contactPhone: true } })).toEqual({ name: "Tên Mới", phone: null, contactPhone: "84905000001" });
  });

  it("[GG-DB-02] email trùng (khác hoa thường) phụ huynh đã xác minh ⇒ liên kết vào đúng tài khoản đó", async () => {
    const h = hoSo();
    const id = await tao(h.email.toUpperCase());
    expect(await vao(h)).toEqual({ ok: true, userId: id });
    expect(await db.account.count({ where: { userId: id, provider: "google" } })).toBe(1);
  });

  it("[GG-DB-03] 🔴 nhân sự / chưa xác minh email / xoá mềm ⇒ từ chối, 0 Account, không thêm User", async () => {
    for (const doi of [{ role: "SALES_CSM", roles: ["SALES_CSM"] }, { emailVerified: null }, { deletedAt: new Date() }]) {
      const h = hoSo();
      const id = await tao(h.email, doi);
      expect(await vao(h)).toEqual({ ok: false });
      expect(await db.account.count({ where: { userId: id } })).toBe(0);
      expect(await db.user.count({ where: { email: h.email } })).toBe(1);
    }
  });

  it("[GG-DB-04] hai lượt đầu tiên cùng lúc ⇒ đúng MỘT tài khoản, lượt thua bị từ chối chứ không ném", async () => {
    const h = hoSo();
    const kq = await Promise.all([vao(h), vao(h)]);
    expect(kq.some((k) => k.ok)).toBe(true);
    expect(await db.user.count({ where: { email: h.email } })).toBe(1);
    expect(await db.account.count({ where: { providerAccountId: h.sub } })).toBe(1);
  });

  it("[GG-DB-05] đặt lại mật khẩu ⇒ gỡ Google của ĐÚNG người đó, không đụng người khác; Google cấp hộp thư ⇒ vào lại được, tự liên kết lại, mật khẩu mới còn nguyên", async () => {
    const [h, khac] = [hoSo(), hoSo()];
    const a = await vao(h);
    const b = await vao(khac);
    if (!a.ok || !b.ok) throw new Error("không dựng được hiện trường");
    await db.user.update({ where: { id: a.userId }, data: { password: "hash-moi", ...GO_GOOGLE_KHI_DAT_LAI } });
    expect(await db.account.count({ where: { userId: a.userId } })).toBe(0);
    expect(await db.account.count({ where: { userId: b.userId } })).toBe(1);
    expect(await vao(h)).toEqual(a);
    expect((await db.user.findUniqueOrThrow({ where: { id: a.userId }, select: { password: true } })).password).toBe("hash-moi");
  });

  // ── Gộp (Owner 27/12 «làm cả 3, cho bỏ qua») ──
  const MA = "246810";
  const vaoVaKhaiSo = async (so: string) => {
    const h = hoSo();
    const r = await vao(h);
    if (!r.ok) throw new Error("không dựng được hiện trường");
    await ghiHoSoGoogle(r.userId, { hoTen: "Phụ Huynh Giả", soDienThoai: so });
    return { h, id: r.userId };
  };
  const taoCu = (so: string, doi: Record<string, unknown> = {}) =>
    db.user.create({ data: { phone: so, phoneVerifiedAt: new Date(), password: "hash-cu", role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true, ...doi }, select: { id: true } }).then((u) => (ids.add(u.id), u.id));
  /** Mã đã đi qua Zalo tới đúng số (điều kiện của `maDaGuiQuaZaloToiSo`). */
  const gieoMa = async (so: string, userId: string) => {
    const o = await db.otpRequest.create({ data: { target: so, channel: "ZALO", purpose: "CHANGE_CONTACT", codeHash: createHmac("sha256", KHOA).update(MA).digest("hex"), expiresAt: new Date(Date.now() + 600_000), userId }, select: { id: true } });
    await db.otpDeliveryLog.create({ data: { otpRequestId: o.id, channel: "ZALO", target: so, provider: "test", status: "SENT" } });
  };
  const chuGoogle = async (sub: string) => (await db.account.findFirstOrThrow({ where: { provider: "google", providerAccountId: sub }, select: { userId: true } })).userId;

  it("[GG-DB-06] số đã có tài khoản + mã đúng ⇒ Google sang tài khoản CŨ, tài khoản trống bị khoá; vào lại ra tài khoản cũ, kể cả sau khi đặt lại mật khẩu", async () => {
    const so = sdtChuan(sdtMoi());
    const cu = await taoCu(so);
    const { h, id } = await vaoVaKhaiSo(so);
    expect(await docSoCanXacMinhGoogle(id)).toBe(so);
    expect((await xacNhanSdtGoogle({ userId: id, sdtRaw: so, ma: MA })).ok).toBe(false); // chưa có mã
    expect(await chuGoogle(h.sub)).toBe(id);
    await gieoMa(so, id);
    expect(await xacNhanSdtGoogle({ userId: id, sdtRaw: so, ma: MA })).toEqual({ ok: true, daGop: true, idCu: cu });
    expect(await chuGoogle(h.sub)).toBe(cu);
    expect(await db.user.findUniqueOrThrow({ where: { id }, select: { isActive: true, email: true, contactPhone: true, tokenVersion: true } })).toEqual({ isActive: false, email: null, contactPhone: null, tokenVersion: 1 });
    expect(await db.user.findUniqueOrThrow({ where: { id: cu }, select: { email: true, phone: true, password: true, tokenVersion: true } })).toEqual({ email: h.email, phone: so, password: "hash-cu", tokenVersion: 0 });
    expect(await vao(h)).toEqual({ ok: true, userId: cu });
    await db.user.update({ where: { id: cu }, data: { password: "hash-moi", ...GO_GOOGLE_KHI_DAT_LAI } });
    expect(await vao(h)).toEqual({ ok: true, userId: cu });
  });

  it("[GG-DB-07] số chưa của ai + mã đúng ⇒ thành số đăng nhập của chính tài khoản Google", async () => {
    const so = sdtChuan(sdtMoi());
    const { id } = await vaoVaKhaiSo(so);
    await gieoMa(so, id);
    expect(await xacNhanSdtGoogle({ userId: id, sdtRaw: so, ma: MA })).toEqual({ ok: true, daGop: false });
    expect((await db.user.findUniqueOrThrow({ where: { id }, select: { phone: true, phoneVerifiedAt: true } })).phone).toBe(so);
    expect(await docSoCanXacMinhGoogle(id)).toBeNull();
  });

  it("[GG-DB-08] 🔴 tài khoản cũ không đủ điều kiện ⇒ không gộp, không đổi gì; tài khoản cũ đã có email ⇒ giữ email cũ", async () => {
    const ca: [Record<string, unknown>, string][] = [
      [{ role: "SALES_CSM", roles: ["SALES_CSM"] }, "LIEN_HE"],
      [{ role: "PARENT", roles: ["PARENT", "TEACHER"] }, "LIEN_HE"],
      [{ isActive: false }, "LIEN_HE"],
      [{ deletedAt: new Date() }, "LIEN_HE"],
      [{ accountStatus: "PENDING_ACTIVATION", phoneVerifiedAt: null }, "CHUA_XAC_MINH"],
      [{ phoneVerifiedAt: null }, "CHUA_XAC_MINH"],
      [{ mustChangePassword: true }, "CHUA_XAC_MINH"],
    ];
    for (const [doi, mong] of ca) {
      const so = sdtChuan(sdtMoi());
      await taoCu(so, doi);
      const { h, id } = await vaoVaKhaiSo(so);
      expect(await gopGoogleVaoTaiKhoanCu({ userIdMoi: id, sdtChuan: so }), JSON.stringify(doi)).toBe(mong);
      expect(await chuGoogle(h.sub)).toBe(id);
      expect((await db.user.findUniqueOrThrow({ where: { id }, select: { isActive: true } })).isActive).toBe(true);
    }
    const so = sdtChuan(sdtMoi());
    const email = hoSo().email;
    const cu = await taoCu(so, { email });
    const { id } = await vaoVaKhaiSo(so);
    expect(await gopGoogleVaoTaiKhoanCu({ userIdMoi: id, sdtChuan: so })).toBe("DA_GOP");
    expect((await db.user.findUniqueOrThrow({ where: { id: cu }, select: { email: true } })).email).toBe(email);
    expect(TB_CHUA_XAC_MINH).toContain("Kích hoạt tài khoản");
  });

  it("[GG-DB-09] 🔴 tài khoản Google đã có con hoặc dữ liệu khác ⇒ LIÊN HỆ, giữ nguyên cả hai", async () => {
    const gieo = [
      (id: string) => db.student.create({ data: { name: "Bé Giả", parentUserId: id } }),
      (id: string) => db.sitePolicyAcceptance.create({ data: { userId: id, policyKey: "gg-db-09", version: "1" } }),
      (id: string) => db.discGiaDinh.create({ data: { ownerUserId: id, ten: "Gia đình" } }),
      (id: string) => db.familyHealthConsent.create({ data: { userId: id, version: "1", consentedAt: new Date(), withdrawnAt: new Date() } }),
    ];
    for (const g of gieo) {
      const so = sdtChuan(sdtMoi());
      await taoCu(so);
      const { h, id } = await vaoVaKhaiSo(so);
      await g(id);
      await db.familyGiftEntitlement.create({ data: { userId: id, giftSet: "tu-sach", source: "ACCOUNT" } });
      expect(await gopGoogleVaoTaiKhoanCu({ userIdMoi: id, sdtChuan: so })).toBe("LIEN_HE");
      expect(await chuGoogle(h.sub)).toBe(id);
      expect(await db.familyGiftEntitlement.count({ where: { userId: id } })).toBe(1); // không chuyển nửa chừng
    }
  });

  const T1 = new Date("2026-12-01T00:00:00Z");
  const T2 = new Date("2026-12-02T00:00:00Z");
  const sach = (userId: string, itemKey: string, d: { favoritedAt?: Date; lastOpenedAt?: Date; lastPage?: number } = {}) => ({ userId, itemKind: "ebook", itemKey, ...d });
  const docKe = (userId: string) =>
    db.familyLibraryItem.findMany({ where: { userId }, orderBy: { itemKey: "asc" }, select: { itemKey: true, favoritedAt: true, lastOpenedAt: true, lastPage: true } });

  it("[GG-DB-14] chỉ có quà + kệ sách ⇒ gộp và chuyển; trùng ⇒ giữ quà cũ, trộn sách; tài khoản Google hết dòng (cả hai lối: OTP và mật khẩu)", async () => {
    for (const loi of ["OTP", "MAT_KHAU"]) {
      const so = sdtChuan(sdtMoi());
      const cu = await taoCu(so);
      const { h, id } = await vaoVaKhaiSo(so);
      await db.familyGiftEntitlement.createMany({
        data: [
          { userId: cu, giftSet: "disc", source: "FORM_CARD", claimedAt: T1 },
          { userId: id, giftSet: "disc", source: "ACCOUNT", claimedAt: T2 },
          { userId: id, giftSet: "tu-sach", source: "ACCOUNT", claimedAt: T2 },
        ],
      });
      await db.familyLibraryItem.createMany({
        data: [
          sach(cu, "1", { favoritedAt: T1, lastOpenedAt: T1, lastPage: 3 }), sach(id, "1", { lastOpenedAt: T2, lastPage: 9 }),
          sach(cu, "2", { lastOpenedAt: T2, lastPage: 5 }), sach(id, "2", { favoritedAt: T1, lastOpenedAt: T1, lastPage: 1 }),
          sach(id, "3", { lastOpenedAt: T1, lastPage: 7 }),
        ],
      });
      if (loi === "OTP") expect(await gopGoogleVaoTaiKhoanCu({ userIdMoi: id, sdtChuan: so })).toBe("DA_GOP");
      else expect(await hoanTatLienKet(h, kyVe({ userId: cu, tokenVersion: 0 }))).toBe(true);
      expect(await chuGoogle(h.sub), loi).toBe(cu);
      expect(await db.familyGiftEntitlement.findMany({ where: { userId: cu }, orderBy: { giftSet: "asc" }, select: { giftSet: true, source: true, claimedAt: true } })).toEqual([
        { giftSet: "disc", source: "FORM_CARD", claimedAt: T1 },
        { giftSet: "tu-sach", source: "ACCOUNT", claimedAt: T2 },
      ]);
      expect(await docKe(cu)).toEqual([
        { itemKey: "1", favoritedAt: T1, lastOpenedAt: T2, lastPage: 9 },
        { itemKey: "2", favoritedAt: T1, lastOpenedAt: T2, lastPage: 5 },
        { itemKey: "3", favoritedAt: null, lastOpenedAt: T1, lastPage: 7 },
      ]);
      expect([await db.familyGiftEntitlement.count({ where: { userId: id } }), await db.familyLibraryItem.count({ where: { userId: id } })]).toEqual([0, 0]);
      expect((await db.user.findUniqueOrThrow({ where: { id }, select: { isActive: true } })).isActive).toBe(false);
    }
  });

  it("[GG-DB-15] 🔴 hai kệ cộng lại quá trần ⇒ LIÊN HỆ, không đổi gì; đúng trần ⇒ gộp", async () => {
    for (const [soCu, mong] of [[TRAN_KE_SACH, "LIEN_HE"], [TRAN_KE_SACH - 1, "DA_GOP"]] as const) {
      const so = sdtChuan(sdtMoi());
      const cu = await taoCu(so);
      const { h, id } = await vaoVaKhaiSo(so);
      await db.familyLibraryItem.createMany({ data: [...Array.from({ length: soCu }, (_, i) => sach(cu, `x${i}`)), sach(id, "moi")] });
      await db.familyGiftEntitlement.create({ data: { userId: id, giftSet: "disc", source: "ACCOUNT" } });
      expect(await gopGoogleVaoTaiKhoanCu({ userIdMoi: id, sdtChuan: so })).toBe(mong);
      const daGop = mong === "DA_GOP";
      expect(await chuGoogle(h.sub)).toBe(daGop ? cu : id);
      expect(await db.familyGiftEntitlement.count({ where: { userId: daGop ? cu : id } })).toBe(1);
      expect(await db.familyLibraryItem.count({ where: { userId: cu } })).toBe(TRAN_KE_SACH);
    }
  });

  // ── Liên kết / gỡ trong Hồ sơ gia đình ──
  it("[GG-DB-10] mật khẩu đúng ⇒ vé ⇒ nối; vào bằng Google ra đúng tài khoản; gỡ được; email và số giữ nguyên", async () => {
    const so = sdtChuan(sdtMoi());
    const cu = await taoCu(so, { password: await bcrypt.hash("MatKhau#1", 4) });
    const h = hoSo();
    expect(await xacNhanMatKhauDeLienKet(cu, "sai")).toBeNull();
    const ve = await xacNhanMatKhauDeLienKet(cu, "MatKhau#1");
    expect(await hoanTatLienKet(h, kyVe(ve!))).toBe(true);
    expect(await vao(h)).toEqual({ ok: true, userId: cu });
    expect(await docGoogleCuaToi(cu)).toEqual({ daLienKet: true, coMatKhau: true });
    expect(await db.user.findUniqueOrThrow({ where: { id: cu }, select: { email: true, phone: true } })).toEqual({ email: null, phone: so });
    expect(await goLienKetGoogle(cu)).toBe(true);
    expect(await goLienKetGoogle(cu)).toBe(false);
    expect(await db.account.count({ where: { userId: cu } })).toBe(0);
  });

  it("[GG-DB-11] 🔴 vé cũ (đã đổi mật khẩu), vé rác, tài khoản bị khoá, đã có Google khác ⇒ không nối", async () => {
    const cu = await taoCu(sdtChuan(sdtMoi()));
    const h = hoSo();
    expect(await hoanTatLienKet(h, kyVe({ userId: cu, tokenVersion: 1 }))).toBe(false);
    expect(await hoanTatLienKet(h, "rac")).toBe(false);
    const khoa = await taoCu(sdtChuan(sdtMoi()), { isActive: false });
    expect(await hoanTatLienKet(h, kyVe({ userId: khoa, tokenVersion: 0 }))).toBe(false);
    expect(await hoanTatLienKet(hoSo(), kyVe({ userId: cu, tokenVersion: 0 }))).toBe(true);
    expect(await hoanTatLienKet(h, kyVe({ userId: cu, tokenVersion: 0 }))).toBe(false);
    expect(await db.account.count({ where: { providerAccountId: h.sub } })).toBe(0);
  });

  it("[GG-DB-12] Google đang ở tài khoản TRỐNG ⇒ gộp vào hồ sơ này; 🔴 ở tài khoản có dữ liệu ⇒ từ chối, giữ nguyên", async () => {
    for (const coDuLieu of [false, true]) {
      const cu = await taoCu(sdtChuan(sdtMoi()));
      const { h, id } = await vaoVaKhaiSo(sdtChuan(sdtMoi()));
      if (coDuLieu) await db.student.create({ data: { name: "Bé Giả", parentUserId: id } });
      expect(await hoanTatLienKet(h, kyVe({ userId: cu, tokenVersion: 0 }))).toBe(!coDuLieu);
      expect(await chuGoogle(h.sub)).toBe(coDuLieu ? id : cu);
      expect((await db.user.findUniqueOrThrow({ where: { id }, select: { isActive: true } })).isActive).toBe(coDuLieu);
    }
  });

  it("[GG-DB-13] 🔴 tài khoản chỉ có Google ⇒ không gỡ được (tự khoá mình)", async () => {
    const { h, id } = await vaoVaKhaiSo(sdtChuan(sdtMoi()));
    expect(await docGoogleCuaToi(id)).toEqual({ daLienKet: true, coMatKhau: false });
    expect(await goLienKetGoogle(id)).toBe(false);
    expect(await chuGoogle(h.sub)).toBe(id);
  });
});
