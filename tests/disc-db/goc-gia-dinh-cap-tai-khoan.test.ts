// @vitest-environment node
/**
 * [FA-DB-*] FA W4 — cấp tài khoản gia đình trên Postgres THẬT (`ci_test`): CAS tiêu yêu cầu, tạo User + dấu + vé trong MỘT giao dịch,
 * cổng «một lần đăng nhập», B1 (vị từ chặn nối con vào TK chưa xác minh SĐT). Thư giả (không gửi thật). Dữ liệu GIẢ (SĐT 090…, email `.invalid`).
 *
 * KHÔNG kiểm được ở máy: gửi mail thật (TEST bị chặn có chủ đích); NextAuth `authorize` end-to-end (đo ở lớp hàm `choPhepDangNhapMatKhauKhoiTao`).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }), headers: async () => new Headers({ "user-agent": "vitest" }) }));
const THU = vi.hoisted(() => ({ guiMatKhau: [] as { email: string; matKhau: string }[] }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }));
vi.mock("@/lib/parents/thu-cap-tai-khoan", () => ({
  cauHinhGuiTaiKhoanGiaDinh: () => true,
  guiThuXacNhanTaiKhoan: async () => true,
  guiThuDaCoTaiKhoan: async () => true,
  guiThuMatKhauTaiKhoan: async (p: { email: string; matKhau: string }) => {
    THU.guiMatKhau.push({ email: p.email, matKhau: p.matKhau });
    return "DA_GUI" as const;
  },
}));

import bcrypt from "bcryptjs";
import { db } from "../../lib/db";
import { GIA_DINH_TK_KEY } from "../../lib/legal/gia-dinh-tai-khoan-content";
import { xacNhanCapTaiKhoanGiaDinh, xinCapTaiKhoanGiaDinh } from "../../lib/parents/cap-tai-khoan-gia-dinh";
import { khoYeuCauThat, taoCapDeps } from "../../lib/parents/cap-tai-khoan-gia-dinh-prisma";
import { choPhepDangNhapMatKhauKhoiTao, voHieuMatKhauKhoiTao } from "../../lib/parents/mat-khau-khoi-tao";
import { tienToTimVe } from "../../lib/parents/mat-khau-khoi-tao-luat";
import { tkFaChuaXacMinhSdtTheoSdt } from "../../lib/parents/dau-fa";
import { RUN, assertCiTest, NOW, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const emailQa = (n: string) => `fa-db-${n}-${Date.now().toString(36)}@example.invalid`;

describeDb("[FA-DB] cấp tài khoản gia đình", () => {
  const sdts: string[] = [];
  const emails: string[] = [];
  const moi = () => {
    const s = sdtMoi();
    sdts.push(sdtChuan(s));
    return { sdt: s, chuan: sdtChuan(s), email: emailQa(String(sdts.length)) };
  };

  beforeAll(async () => {
    await assertCiTest();
  });

  afterAll(async () => {
    const users = await db.user.findMany({ where: { OR: [{ phone: { in: sdts } }, { email: { in: emails } }] }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await db.verificationToken.deleteMany({ where: { OR: ids.map((id) => ({ identifier: { startsWith: tienToTimVe(id) } })) } }).catch(() => {});
    await db.verificationToken.deleteMany({ where: { identifier: { startsWith: "fa-req:" } } }).catch(() => {});
    await db.sitePolicyAcceptance.deleteMany({ where: { userId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  });

  it("[FA-DB-01] CAS: 8 lượt tiêu CÙNG token đồng thời ⇒ ĐÚNG MỘT lượt thắng", async () => {
    const p = moi();
    emails.push(p.email);
    const { token } = await khoYeuCauThat.datYeuCau({ phone: p.chuan, email: p.email, consentAt: NOW, consentIp: null }, NOW);
    const kq = await Promise.all(Array.from({ length: 8 }, () => khoYeuCauThat.tieuYeuCau(token, NOW)));
    expect(kq.filter((k) => k !== null)).toHaveLength(1);
    expect(kq.find((k) => k !== null)).toMatchObject({ phone: p.chuan, email: p.email });
    expect(await khoYeuCauThat.tieuYeuCau(token, NOW)).toBeNull();
  });

  it("[FA-DB-02] yêu cầu hết hạn ⇒ không tiêu được và dòng bị dọn", async () => {
    const p = moi();
    const { token } = await khoYeuCauThat.datYeuCau({ phone: p.chuan, email: p.email, consentAt: NOW, consentIp: null }, NOW);
    const sau = new Date(NOW.getTime() + 61 * 60_000);
    expect(await khoYeuCauThat.tieuYeuCau(token, sau)).toBeNull();
    expect(await khoYeuCauThat.tieuYeuCau(token, NOW)).toBeNull(); // dòng đã bị xoá khi phát hiện hết hạn
  });

  it("[FA-DB-03] đặt yêu cầu mới cho CÙNG cặp thì token cũ chết", async () => {
    const p = moi();
    const a = await khoYeuCauThat.datYeuCau({ phone: p.chuan, email: p.email, consentAt: NOW, consentIp: null }, NOW);
    const b = await khoYeuCauThat.datYeuCau({ phone: p.chuan, email: p.email, consentAt: NOW, consentIp: null }, NOW);
    expect(await khoYeuCauThat.tieuYeuCau(a.token, NOW)).toBeNull();
    expect(await khoYeuCauThat.tieuYeuCau(b.token, NOW)).not.toBeNull();
  });

  it("[FA-DB-04] đầu-cuối: xin → xác nhận ⇒ User PARENT, phoneVerifiedAt NULL, emailVerified có, dấu FA + vé; mật khẩu gửi đúng 1 lần; DB không chứa mật khẩu rõ", async () => {
    const p = moi();
    emails.push(p.email);
    THU.guiMatKhau.length = 0;
    const deps = taoCapDeps({ ip: "203.0.113.9", now: NOW });
    expect(await xinCapTaiKhoanGiaDinh({ sdtRaw: p.sdt, emailRaw: p.email, dongY: true, daDangNhap: false, consentIp: "203.0.113.9", deps })).toEqual({ ok: true });
    // Lấy token thô bằng cách đặt yêu cầu lần nữa (token thô không lưu); đủ để chứng minh đường tạo.
    const { token } = await khoYeuCauThat.datYeuCau({ phone: p.chuan, email: p.email, consentAt: NOW, consentIp: "203.0.113.9" }, NOW);
    const r = await xacNhanCapTaiKhoanGiaDinh({ token, deps });
    expect(r.chiTiet).toBe("TAO_VA_GUI");
    const u = await db.user.findFirst({ where: { phone: p.chuan }, select: { id: true, role: true, phoneVerifiedAt: true, emailVerified: true, mustChangePassword: true, accountStatus: true, password: true, email: true } });
    expect(u).toMatchObject({ role: "PARENT", phoneVerifiedAt: null, mustChangePassword: true, accountStatus: "ACTIVE", email: p.email });
    expect(u!.emailVerified).not.toBeNull();
    expect(await db.sitePolicyAcceptance.count({ where: { userId: u!.id, policyKey: GIA_DINH_TK_KEY } })).toBe(1);
    expect(await db.verificationToken.count({ where: { identifier: { startsWith: tienToTimVe(u!.id) } } })).toBe(1);
    expect(THU.guiMatKhau).toHaveLength(1);
    const mk = THU.guiMatKhau[0]!.matKhau;
    expect(mk).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(await bcrypt.compare(mk, u!.password!)).toBe(true);
    // Mật khẩu rõ KHÔNG nằm ở bất kỳ cột vé / sổ đồng ý nào.
    const ve = await db.verificationToken.findMany({ where: { identifier: { startsWith: tienToTimVe(u!.id) } } });
    expect(JSON.stringify(ve)).not.toContain(mk);

    // Cổng «MỘT lần đăng nhập»: hai lượt ĐỒNG THỜI với cùng mật khẩu ⇒ đúng một lượt qua; lượt sau bị chặn.
    const kq = await Promise.all([1, 2, 3].map(() => choPhepDangNhapMatKhauKhoiTao({ userId: u!.id, hashHienTai: u!.password!, now: NOW })));
    expect(kq.filter(Boolean)).toHaveLength(1);
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: u!.id, hashHienTai: u!.password!, now: NOW })).toBe(false);
    // Đổi mật khẩu (W5) ⇒ vô hiệu hoá vé; mật khẩu mới không bị gác.
    await voHieuMatKhauKhoiTao(u!.id);
    expect(await choPhepDangNhapMatKhauKhoiTao({ userId: u!.id, hashHienTai: await bcrypt.hash("MatKhauMoi-123", 4), now: NOW })).toBe(true);
  });

  it("[FA-DB-05] B1: TK gia đình CHƯA xác minh SĐT bị vị từ chặn; sau khi xác minh qua Zalo thì thôi", async () => {
    vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true"); // L5-3: vị từ rẽ về false khi cờ tắt — ca này đo hành vi KHI BẬT
    const p = moi();
    emails.push(p.email);
    const deps = taoCapDeps({ ip: "203.0.113.10", now: NOW });
    const { token } = await khoYeuCauThat.datYeuCau({ phone: p.chuan, email: p.email, consentAt: NOW, consentIp: null }, NOW);
    expect((await xacNhanCapTaiKhoanGiaDinh({ token, deps })).chiTiet).toBe("TAO_VA_GUI");
    expect(await tkFaChuaXacMinhSdtTheoSdt(db, p.sdt)).toBe(true); // dạng 0…
    expect(await tkFaChuaXacMinhSdtTheoSdt(db, p.chuan)).toBe(true); // dạng 84…
    await db.user.updateMany({ where: { phone: p.chuan }, data: { phoneVerifiedAt: NOW } });
    expect(await tkFaChuaXacMinhSdtTheoSdt(db, p.chuan)).toBe(false);
  });

  it("[FA-DB-L52] L5-2: xemYeuCau trả SĐT của yêu cầu chờ MÀ KHÔNG tiêu token; token sai/đã tiêu ⇒ null", async () => {
    const p = moi();
    emails.push(p.email);
    const { token } = await khoYeuCauThat.datYeuCau({ phone: p.chuan, email: p.email, consentAt: NOW, consentIp: null }, NOW);
    expect(await khoYeuCauThat.xemYeuCau(token, NOW)).toEqual({ phone: p.chuan });
    expect(await khoYeuCauThat.xemYeuCau(token, NOW)).toEqual({ phone: p.chuan }); // xem hai lần vẫn còn
    expect(await khoYeuCauThat.xemYeuCau("x".repeat(43), NOW)).toBeNull();
    expect(await khoYeuCauThat.xemYeuCau(token, new Date(NOW.getTime() + 61 * 60_000))).toBeNull(); // hết hạn
    const deps = taoCapDeps({ ip: "203.0.113.11", now: NOW });
    expect((await xacNhanCapTaiKhoanGiaDinh({ token, deps })).chiTiet).toBe("TAO_VA_GUI");
    expect(await khoYeuCauThat.xemYeuCau(token, NOW)).toBeNull(); // đã tiêu
  });

  it("[FA-DB-06] đã có tài khoản (SĐT) ⇒ xác nhận KHÔNG ghi gì lên tài khoản đó (mật khẩu/email/trạng thái giữ nguyên)", async () => {
    const p = moi();
    emails.push(p.email);
    const truoc = await db.user.create({ data: { phone: p.chuan, role: "PARENT", roles: ["PARENT"], accountStatus: "PENDING_ACTIVATION" }, select: { id: true, password: true, email: true, accountStatus: true, mustChangePassword: true } });
    const deps = taoCapDeps({ ip: "203.0.113.11", now: NOW });
    const { token } = await khoYeuCauThat.datYeuCau({ phone: p.chuan, email: p.email, consentAt: NOW, consentIp: null }, NOW);
    expect((await xacNhanCapTaiKhoanGiaDinh({ token, deps })).chiTiet).toBe("DA_CO_TAI_KHOAN");
    const sau = await db.user.findUnique({ where: { id: truoc.id }, select: { password: true, email: true, accountStatus: true, mustChangePassword: true } });
    expect(sau).toEqual({ password: truoc.password, email: truoc.email, accountStatus: truoc.accountStatus, mustChangePassword: truoc.mustChangePassword });
    expect(await db.sitePolicyAcceptance.count({ where: { userId: truoc.id } })).toBe(0);
  });
});
