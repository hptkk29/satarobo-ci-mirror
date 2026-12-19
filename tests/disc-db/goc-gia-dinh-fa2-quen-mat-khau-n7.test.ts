// @vitest-environment node
/**
 * [FA2-DB-*] FA2 W1 — trên Postgres THẬT (`ci_test`): (1) «quên mật khẩu» với tài khoản gia đình — chủ số lấy lại tài khoản bằng Zalo (F6) và mã chỉ-qua-email
 * KHÔNG tiếp quản; mật khẩu khởi tạo hết hiệu lực; (2) N7 — cờ V2 TẮT sau khi đã cấp tài khoản gia đình thì lớp chặn B1 VẪN chạy.
 * Thư giả (không gửi thật). Dữ liệu GIẢ (SĐT 090…, email `.invalid`). Mã OTP gieo trực tiếp vào bảng (HMAC cùng khoá ký) vì không đọc ngược được từ DB.
 */
import { createHmac } from "node:crypto";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers({ "user-agent": "vitest" }) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }));
const THU = vi.hoisted(() => ({ baoTiepQuan: [] as string[] }));
vi.mock("@/lib/parents/thu-cap-tai-khoan", () => ({
  cauHinhGuiTaiKhoanGiaDinh: () => true,
  guiThuXacNhanTaiKhoan: async () => true,
  guiThuDaCoTaiKhoan: async () => true,
  guiThuMatKhauTaiKhoan: async () => "DA_GUI" as const,
  guiThuBaoTiepQuan: async (p: { email: string }) => {
    THU.baoTiepQuan.push(p.email);
    return true;
  },
}));

import bcrypt from "bcryptjs";
import { db } from "../../lib/db";
import { GIA_DINH_TK_KEY } from "../../lib/legal/gia-dinh-tai-khoan-content";
import { datLaiDemDauFa } from "../../lib/parents/co-giam-sat-dau-fa";
import { tkFaChuaXacMinhSdtTheoSdt, tkFaChuaXacMinhSdtTheoId } from "../../lib/parents/dau-fa";
import { choPhepDangNhapMatKhauKhoiTao } from "../../lib/parents/mat-khau-khoi-tao";
import { docVe, tienToTimVe } from "../../lib/parents/mat-khau-khoi-tao-luat";
import { xacNhanCapTaiKhoanGiaDinh } from "../../lib/parents/cap-tai-khoan-gia-dinh";
import { khoYeuCauThat, taoCapDeps } from "../../lib/parents/cap-tai-khoan-gia-dinh-prisma";
import { resetPassword } from "../../app/(auth)/quen-mat-khau/_actions";
import { RUN, assertCiTest, KHOA, NOW, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const MA = "424242";
const hashMa = (c: string) => createHmac("sha256", KHOA).update(c).digest("hex");

describeDb("[FA2-DB] quên mật khẩu + N7 với tài khoản gia đình", () => {
  const sdts: string[] = [];
  const emails: string[] = [];
  const userIds: string[] = [];

  /** Tạo tài khoản gia đình bằng ĐÚNG đường thật (đặt yêu cầu → xác nhận); trả về mật khẩu khởi tạo bằng cách sinh cố định để biết giá trị. */
  async function taoTkFa() {
    const s = sdtMoi();
    const chuan = sdtChuan(s);
    sdts.push(chuan);
    const email = `fa2-db-${sdts.length}-${Date.now().toString(36)}@example.invalid`;
    emails.push(email);
    const deps = { ...taoCapDeps({ ip: "203.0.113.9", now: NOW }), sinhMatKhau: () => "ABCD-EFGH-JKMN" };
    const { token } = await khoYeuCauThat.datYeuCau({ phone: chuan, email, consentAt: NOW, consentIp: null }, NOW);
    expect((await xacNhanCapTaiKhoanGiaDinh({ token, deps })).chiTiet).toBe("TAO_VA_GUI");
    const u = await db.user.findFirstOrThrow({ where: { phone: chuan }, select: { id: true, password: true } });
    userIds.push(u.id);
    return { sdt: s, chuan, email, id: u.id, hashKhoiTao: u.password! };
  }

  /** Trạng thái vé mật khẩu khởi tạo (init → used → done) đọc từ DB; null nếu không có vé. */
  async function trangThaiVe(userId: string) {
    const d = await db.verificationToken.findFirst({ where: { identifier: { startsWith: tienToTimVe(userId) } }, orderBy: { expires: "desc" } });
    return d ? (docVe(d.identifier, d.token)?.trangThai ?? null) : null;
  }

  /** Gieo mã đặt lại; `zalo` ⇒ có lượt gửi ZALO/SENT tới đúng số (bằng chứng chủ số), ngược lại chỉ lượt EMAIL (mã rơi sang email). */
  async function gieoMa(p: { chuan: string; id: string; zalo: boolean; email?: string }) {
    const otp = await db.otpRequest.create({
      data: { target: p.chuan, channel: p.zalo ? "ZALO" : "EMAIL", purpose: "RESET", codeHash: hashMa(MA), expiresAt: new Date(Date.now() + 10 * 60_000), userId: p.id },
      select: { id: true },
    });
    await db.otpDeliveryLog.create({
      data: p.zalo
        ? { otpRequestId: otp.id, channel: "ZALO", target: p.chuan, provider: "test", status: "SENT" }
        : { otpRequestId: otp.id, channel: "EMAIL", target: p.email ?? "x@example.invalid", provider: "test", status: "SENT" },
    });
  }

  beforeAll(async () => {
    await assertCiTest();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    datLaiDemDauFa();
    THU.baoTiepQuan.length = 0;
  });
  afterAll(async () => {
    const ids = userIds;
    await db.otpRequest.deleteMany({ where: { OR: [{ userId: { in: ids } }, { target: { in: sdts } }] } });
    await db.verificationToken.deleteMany({ where: { OR: ids.map((id) => ({ identifier: { startsWith: tienToTimVe(id) } })) } }).catch(() => {});
    await db.sitePolicyAcceptance.deleteMany({ where: { userId: { in: ids } } });
    await db.auditLog.deleteMany({ where: { OR: [{ entityId: { in: ids } }, { actorId: { in: ids } }] } }).catch(() => {});
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  });

  it("[FA2-DB-01] F6: chủ số quên mật khẩu bằng SĐT, mã ĐÃ gửi qua Zalo ⇒ lấy lại tài khoản (phoneVerifiedAt set, email kẻ giữ chỗ bị gỡ, mật khẩu mới dùng được, khởi tạo hết hiệu lực, báo email cũ)", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    const t = await taoTkFa();
    expect(await trangThaiVe(t.id)).toBe("init"); // vé còn hiệu lực trước khi đặt lại
    await gieoMa({ chuan: t.chuan, id: t.id, zalo: true });
    expect(await resetPassword({ identifier: t.sdt, code: MA, password: "MatKhauMoi#2026" })).toEqual({ ok: true });
    const u = await db.user.findUniqueOrThrow({ where: { id: t.id }, select: { phoneVerifiedAt: true, email: true, emailVerified: true, mustChangePassword: true, password: true, tokenVersion: true } });
    expect(u.phoneVerifiedAt).not.toBeNull();
    expect(u.email).toBeNull();
    expect(u.emailVerified).toBeNull();
    expect(u.mustChangePassword).toBe(false);
    expect(await bcrypt.compare("MatKhauMoi#2026", u.password!)).toBe(true);
    expect(await bcrypt.compare("ABCD-EFGH-JKMN", u.password!)).toBe(false);
    expect(u.tokenVersion).toBeGreaterThan(0);
    // Sau khi đổi: không còn bị gác «mật khẩu khởi tạo» và không còn bị coi là TK FA chưa xác minh.
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: t.id, hashHienTai: u.password! })).toBe(true);
    expect(await trangThaiVe(t.id)).toBe("done"); // vé khởi tạo bị vô hiệu CÙNG giao dịch (voHieuMatKhauKhoiTao)
    expect(await tkFaChuaXacMinhSdtTheoId(db, t.id)).toBe(false);
    expect(THU.baoTiepQuan).toEqual([t.email]); // thư báo tới email CŨ
    // mã đã tiêu: dùng lại không được
    expect((await resetPassword({ identifier: t.sdt, code: MA, password: "KhacNua#2026" })).ok).toBe(false);
  });

  it("[FA2-DB-02] mã chỉ qua EMAIL (không có lượt Zalo tới số) ⇒ KHÔNG tiếp quản: phoneVerifiedAt vẫn NULL, email còn nguyên, nhưng mật khẩu thường vẫn đặt lại được", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    const t = await taoTkFa();
    await gieoMa({ chuan: t.chuan, id: t.id, zalo: false, email: t.email });
    expect(await resetPassword({ identifier: t.sdt, code: MA, password: "MatKhauMoi#2026" })).toEqual({ ok: true });
    const u = await db.user.findUniqueOrThrow({ where: { id: t.id }, select: { phoneVerifiedAt: true, email: true, emailVerified: true } });
    expect(u.phoneVerifiedAt).toBeNull();
    expect(u.email).toBe(t.email);
    expect(u.emailVerified).not.toBeNull();
    expect(THU.baoTiepQuan).toEqual([]);
    expect(await tkFaChuaXacMinhSdtTheoId(db, t.id)).toBe(true); // vẫn bị chặn B1
  });

  it("[FA2-DB-03] đặt lại bằng EMAIL (người cầm email đã xác minh) ⇒ đặt được mật khẩu mới, KHÔNG nâng phoneVerifiedAt, mật khẩu khởi tạo hết hiệu lực", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    const t = await taoTkFa();
    const otp = await db.otpRequest.create({
      data: { target: t.email, channel: "EMAIL", purpose: "RESET", codeHash: hashMa(MA), expiresAt: new Date(Date.now() + 10 * 60_000), userId: t.id },
      select: { id: true },
    });
    await db.otpDeliveryLog.create({ data: { otpRequestId: otp.id, channel: "EMAIL", target: t.email, provider: "test", status: "SENT" } });
    expect(await trangThaiVe(t.id)).toBe("init");
    expect(await resetPassword({ identifier: t.email, code: MA, password: "MatKhauMoi#2026" })).toEqual({ ok: true });
    const u = await db.user.findUniqueOrThrow({ where: { id: t.id }, select: { phoneVerifiedAt: true, password: true, mustChangePassword: true } });
    expect(u.phoneVerifiedAt).toBeNull();
    expect(u.mustChangePassword).toBe(false);
    expect(await bcrypt.compare("MatKhauMoi#2026", u.password!)).toBe(true);
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: t.id, hashHienTai: u.password! })).toBe(true);
    expect(await trangThaiVe(t.id)).toBe("done");
  });

  it("[FA2-DB-04] N7: cờ V2 TẮT sau khi đã cấp tài khoản gia đình ⇒ vị từ chặn B1 VẪN chạy (số chưa xác minh của TK FA vẫn bị chặn); tài khoản thường không đổi", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true");
    const t = await taoTkFa();
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "false");
    datLaiDemDauFa();
    expect(await tkFaChuaXacMinhSdtTheoSdt(db, t.chuan)).toBe(true);
    expect(await tkFaChuaXacMinhSdtTheoId(db, t.id)).toBe(true);
    // tài khoản không dấu FA: không bị chặn dù số chưa xác minh
    const cu = sdtChuan(sdtMoi());
    sdts.push(cu);
    const uCu = await db.user.create({ data: { phone: cu, role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true }, select: { id: true } });
    userIds.push(uCu.id);
    expect(await tkFaChuaXacMinhSdtTheoId(db, uCu.id)).toBe(false);
    expect(await tkFaChuaXacMinhSdtTheoSdt(db, cu)).toBe(false);
    // dấu FA có thật trong sổ đồng ý (nguồn của «đã từng cấp»)
    expect(await db.sitePolicyAcceptance.count({ where: { userId: t.id, policyKey: GIA_DINH_TK_KEY } })).toBe(1);
  });
});
