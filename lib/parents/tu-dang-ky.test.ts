// HF6 W4 §1 — PH tự đăng ký: lõi thuần với deps giả. Ca [PHDK-*]. Không DB, không mạng.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  TB_DA_CO_TAI_KHOAN,
  TB_HO_TEN_KHONG_HOP_LE,
  TB_MA_KHONG_DUNG,
  hoanTatDangKy,
  xinMaDangKy,
  type DangKyDeps,
  type TaiKhoanDangKy,
} from "./tu-dang-ky";

const SDT = "0905123456";
const SDT_CHUAN = "84905123456";
const EMAIL = "Me.Be@Example.com";

type Gia = DangKyDeps & {
  _guiOtp: ReturnType<typeof vi.fn>;
  _tao: ReturnType<typeof vi.fn>;
  _kichHoat: ReturnType<typeof vi.fn>;
  _nhatKy: ReturnType<typeof vi.fn>;
};

function deps(p: {
  tk?: TaiKhoanDangKy | null;
  timNem?: boolean;
  theoDich?: boolean;
  toanCuc?: boolean;
  gui?: { ok: true } | { ok: false; error: string; systemHalt?: boolean };
  otpDung?: boolean;
  taoNem?: boolean;
  kichHoatDuoc?: boolean;
} = {}): Gia {
  const _guiOtp = vi.fn(async () => p.gui ?? { ok: true as const });
  const _tao = vi.fn(async () => {
    if (p.taoNem) throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
    return { id: "u-moi" };
  });
  const _kichHoat = vi.fn(async () => p.kichHoatDuoc ?? true);
  const _nhatKy = vi.fn(async () => undefined);
  return {
    now: new Date("2026-12-02T10:00:00Z"),
    timTaiKhoan: vi.fn(async () => {
      if (p.timNem) throw new Error("db down");
      return p.tk ?? null;
    }),
    choPhepGuiTheoDich: vi.fn(async () => p.theoDich ?? true),
    choPhepGuiToanCuc: vi.fn(async () => p.toanCuc ?? true),
    otp: { gui: _guiOtp, xacMinh: vi.fn(async () => ({ ok: p.otpDung ?? true })) },
    taoPhuHuynh: _tao,
    kichHoatPending: _kichHoat,
    bamMatKhau: vi.fn(async (m: string) => `hash(${m.length})`),
    ghiNhatKy: _nhatKy,
    sauKichHoatPending: vi.fn(async () => undefined),
    _guiOtp,
    _tao,
    _kichHoat,
    _nhatKy,
  };
}

const ACTIVE_PH: TaiKhoanDangKy = { id: "u-active", trangThai: "ACTIVE", laPhuHuynhThuan: true };
const PENDING_PH: TaiKhoanDangKy = { id: "u-pending", trangThai: "PENDING_ACTIVATION", laPhuHuynhThuan: true };
const PENDING_NHAN_SU: TaiKhoanDangKy = { id: "u-ns", trangThai: "PENDING_ACTIVATION", laPhuHuynhThuan: false };
const ACTIVE_NHAN_SU: TaiKhoanDangKy = { id: "u-ns2", trangThai: "ACTIVE", laPhuHuynhThuan: false };
const DA_XOA: TaiKhoanDangKy = { id: "u-xoa", trangThai: "KHAC", laPhuHuynhThuan: true };

describe("[PHDK-01] bước 1 — chống dò tài khoản: mọi nhánh phụ thuộc định danh trả CÙNG một phản hồi", () => {
  const CA: Array<[string, Parameters<typeof deps>[0], boolean]> = [
    ["chưa có tài khoản ⇒ GỬI", {}, true],
    ["PH chờ kích hoạt ⇒ GỬI", { tk: PENDING_PH }, true],
    ["PH ACTIVE ⇒ KHÔNG gửi", { tk: ACTIVE_PH }, false],
    ["nhân sự ACTIVE ⇒ KHÔNG gửi", { tk: ACTIVE_NHAN_SU }, false],
    ["nhân sự chờ kích hoạt ⇒ KHÔNG gửi", { tk: PENDING_NHAN_SU }, false],
    ["đã xoá mềm ⇒ KHÔNG gửi", { tk: DA_XOA }, false],
    ["tra cứu lỗi ⇒ KHÔNG gửi", { timNem: true }, false],
    ["quá trần theo định danh ⇒ KHÔNG gửi", { theoDich: false }, false],
    ["quá cầu chì toàn cục ⇒ KHÔNG gửi", { toanCuc: false }, false],
    ["OTP cooldown/quá hạn mức/gửi hỏng ⇒ đã gọi gửi, vẫn chung", { gui: { ok: false, error: "Vui lòng chờ 42s" } }, true],
  ];
  it.each(CA)("%s", async (_ten, cauHinh, coGui) => {
    const d = deps(cauHinh);
    const r = await xinMaDangKy({ dinhDanhRaw: SDT, daDangNhap: false, cooldownSec: 60, deps: d });
    expect(r).toEqual({ ok: true, cooldownSec: 60 });
    expect(d._guiOtp).toHaveBeenCalledTimes(coGui ? 1 : 0);
  });

  it("gửi theo SĐT CHUẨN HOÁ, gắn userId khi là PH chờ kích hoạt; null khi chưa có", async () => {
    const a = deps({ tk: PENDING_PH });
    await xinMaDangKy({ dinhDanhRaw: SDT, daDangNhap: false, cooldownSec: 60, deps: a });
    expect(a._guiOtp).toHaveBeenCalledWith({ giaTri: SDT_CHUAN, kenh: "SDT" }, "u-pending");
    const b = deps();
    await xinMaDangKy({ dinhDanhRaw: EMAIL, daDangNhap: false, cooldownSec: 60, deps: b });
    expect(b._guiOtp).toHaveBeenCalledWith({ giaTri: "me.be@example.com", kenh: "EMAIL" }, null);
  });

  it("trần định danh/toàn cục CHỈ bị tiêu khi đã qua cổng tài khoản (số có tài khoản ACTIVE không tiêu hạn mức)", async () => {
    const d = deps({ tk: ACTIVE_PH });
    await xinMaDangKy({ dinhDanhRaw: SDT, daDangNhap: false, cooldownSec: 60, deps: d });
    expect(d.choPhepGuiTheoDich).not.toHaveBeenCalled();
    expect(d.choPhepGuiToanCuc).not.toHaveBeenCalled();
  });

  it("chỉ lỗi KHÔNG phụ thuộc định danh mới nói thật: sai dạng · đang đăng nhập", async () => {
    expect(await xinMaDangKy({ dinhDanhRaw: "abc", daDangNhap: false, cooldownSec: 60, deps: deps() })).toMatchObject({ ok: false, loi: "KHONG_HOP_LE" });
    const dn = deps();
    expect(await xinMaDangKy({ dinhDanhRaw: SDT, daDangNhap: true, cooldownSec: 60, deps: dn })).toMatchObject({ ok: false, loi: "DA_DANG_NHAP" });
    expect(dn.timTaiKhoan).not.toHaveBeenCalled();
  });

  it("[TRUNG-3] hệ thống ngắt (chỉ tới được ở nhánh CÓ gửi) ⇒ CÙNG phản hồi với tài khoản ACTIVE (không gửi) — không lộ định danh", async () => {
    const halt = deps({ gui: { ok: false, error: "Hệ thống tạm ngưng gửi mã", systemHalt: true } });
    const rHalt = await xinMaDangKy({ dinhDanhRaw: SDT, daDangNhap: false, cooldownSec: 60, deps: halt });
    expect(halt._guiOtp).toHaveBeenCalledTimes(1);
    const active = deps({ tk: { id: "u-a", trangThai: "ACTIVE", laPhuHuynhThuan: true } });
    const rActive = await xinMaDangKy({ dinhDanhRaw: SDT, daDangNhap: false, cooldownSec: 60, deps: active });
    expect(active._guiOtp).not.toHaveBeenCalled();
    expect(rHalt).toEqual(rActive);
    expect(rHalt).toEqual({ ok: true, cooldownSec: 60 });
  });
});

describe("[PHDK-02] bước 2 — OTP trước mọi ghi; mọi lỗi OTP gộp MỘT thông điệp", () => {
  it("OTP sai / chưa có mã / hết hạn / lỗi ⇒ cùng TB_MA_KHONG_DUNG, không tra tài khoản, không ghi", async () => {
    const d = deps({ otpDung: false });
    const r = await hoanTatDangKy({ dinhDanhRaw: SDT, ma: "123456", matKhau: "matkhau123", daDangNhap: false, deps: d });
    expect(r).toEqual({ ok: false, loi: "MA_KHONG_DUNG", thongBao: TB_MA_KHONG_DUNG });
    expect(d.timTaiKhoan).not.toHaveBeenCalled();
    expect(d._tao).not.toHaveBeenCalled();
    expect(d._kichHoat).not.toHaveBeenCalled();
    const nem = deps();
    (nem.otp.xacMinh as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("x"));
    expect(await hoanTatDangKy({ dinhDanhRaw: SDT, ma: "123456", matKhau: "matkhau123", daDangNhap: false, deps: nem })).toMatchObject({ loi: "MA_KHONG_DUNG" });
  });

  it("sai dạng (mã, mật khẩu, định danh) ⇒ dừng TRƯỚC khi tiêu OTP", async () => {
    for (const [dd, ma, mk] of [
      ["abc", "123456", "matkhau123"],
      [SDT, "12345", "matkhau123"],
      [SDT, 123456, "matkhau123"],
      [SDT, "123456", "ngan"],
      [SDT, "123456", null],
    ] as const) {
      const d = deps();
      const r = await hoanTatDangKy({ dinhDanhRaw: dd, ma, matKhau: mk, daDangNhap: false, deps: d });
      expect(r).toMatchObject({ ok: false, loi: "DU_LIEU_KHONG_HOP_LE" });
      expect(d.otp.xacMinh).not.toHaveBeenCalled();
    }
  });

  it("đang đăng nhập ⇒ từ chối, không tiêu OTP", async () => {
    const d = deps();
    expect(await hoanTatDangKy({ dinhDanhRaw: SDT, ma: "123456", matKhau: "matkhau123", daDangNhap: true, deps: d })).toMatchObject({ loi: "DA_DANG_NHAP" });
    expect(d.otp.xacMinh).not.toHaveBeenCalled();
  });
});

describe("[PHDK-03] KHÔNG ghi đè / đổi tài khoản đang dùng", () => {
  it.each([
    ["PH ACTIVE", ACTIVE_PH],
    ["nhân sự ACTIVE", ACTIVE_NHAN_SU],
    ["nhân sự chờ kích hoạt", PENDING_NHAN_SU],
    ["đã xoá mềm", DA_XOA],
  ] as const)("OTP ĐÚNG nhưng là %s ⇒ «đã có tài khoản», KHÔNG tạo, KHÔNG kích hoạt, KHÔNG đổi mật khẩu", async (_t, tk) => {
    const d = deps({ tk });
    const r = await hoanTatDangKy({ dinhDanhRaw: SDT, ma: "123456", matKhau: "matkhau123", daDangNhap: false, deps: d });
    expect(r).toEqual({ ok: false, loi: "DA_CO_TAI_KHOAN", thongBao: TB_DA_CO_TAI_KHOAN });
    expect(d._tao).not.toHaveBeenCalled();
    expect(d._kichHoat).not.toHaveBeenCalled();
    expect(d._nhatKy).not.toHaveBeenCalled();
  });

  it("đua tạo (unique/P2002) ⇒ «đã có tài khoản», không có phép ghi thứ hai", async () => {
    const d = deps({ taoNem: true });
    const r = await hoanTatDangKy({ dinhDanhRaw: SDT, ma: "123456", matKhau: "matkhau123", daDangNhap: false, deps: d });
    expect(r).toMatchObject({ ok: false, loi: "DA_CO_TAI_KHOAN" });
    expect(d._tao).toHaveBeenCalledTimes(1);
    expect(d._kichHoat).not.toHaveBeenCalled();
  });

  it("PH chờ kích hoạt nhưng đã được kích hoạt ở đường khác giữa chừng (ghi có điều kiện = 0 dòng) ⇒ «đã có tài khoản»", async () => {
    const d = deps({ tk: PENDING_PH, kichHoatDuoc: false });
    expect(await hoanTatDangKy({ dinhDanhRaw: SDT, ma: "123456", matKhau: "matkhau123", daDangNhap: false, deps: d })).toMatchObject({ loi: "DA_CO_TAI_KHOAN" });
    expect(d._tao).not.toHaveBeenCalled();
  });
});

describe("[PHDK-04] tạo / kích hoạt — đúng định danh, đúng cờ kênh", () => {
  it("chưa có tài khoản, SĐT ⇒ tạo với định danh SĐT chuẩn hoá (cờ kênh do tầng Prisma đặt theo `kenh`)", async () => {
    const d = deps();
    const r = await hoanTatDangKy({ dinhDanhRaw: SDT, ma: " 123456 ", matKhau: "matkhau123", daDangNhap: false, deps: d });
    expect(r).toEqual({ ok: true, taoMoi: true });
    expect(d.otp.xacMinh).toHaveBeenCalledWith({ giaTri: SDT_CHUAN, kenh: "SDT" }, "123456");
    expect(d._tao).toHaveBeenCalledWith({ dinhDanh: { giaTri: SDT_CHUAN, kenh: "SDT" }, matKhauHash: "hash(10)", now: d.now });
    expect(d._nhatKy).toHaveBeenCalledWith({ userId: "u-moi", viec: "TAO_MOI", kenh: "SDT" });
  });

  it("chưa có tài khoản, email ⇒ tạo với email chữ thường, kênh EMAIL", async () => {
    const d = deps();
    expect(await hoanTatDangKy({ dinhDanhRaw: EMAIL, ma: "123456", matKhau: "matkhau123", daDangNhap: false, deps: d })).toEqual({ ok: true, taoMoi: true });
    expect(d._tao).toHaveBeenCalledWith(expect.objectContaining({ dinhDanh: { giaTri: "me.be@example.com", kenh: "EMAIL" } }));
  });

  it("PH chờ kích hoạt ⇒ kích hoạt có điều kiện (không tạo bản ghi thứ hai)", async () => {
    const d = deps({ tk: PENDING_PH });
    expect(await hoanTatDangKy({ dinhDanhRaw: SDT, ma: "123456", matKhau: "matkhau123", daDangNhap: false, deps: d })).toEqual({ ok: true, taoMoi: false });
    expect(d._kichHoat).toHaveBeenCalledWith({ userId: "u-pending", kenh: "SDT", matKhauHash: "hash(10)", now: d.now });
    expect(d._tao).not.toHaveBeenCalled();
    expect(d.sauKichHoatPending).toHaveBeenCalledWith("u-pending");
  });

  it("nhật ký hỏng không làm hỏng kết quả", async () => {
    const d = deps();
    d._nhatKy.mockRejectedValueOnce(new Error("audit down"));
    expect(await hoanTatDangKy({ dinhDanhRaw: SDT, ma: "123456", matKhau: "matkhau123", daDangNhap: false, deps: d })).toEqual({ ok: true, taoMoi: true });
  });
});

describe("[PHDK-05] tầng Prisma — chỉ ghi định danh đã chứng minh, không log PII, không đụng bảng khác", () => {
  const src = readFileSync(path.join(process.cwd(), "lib/parents/tu-dang-ky-prisma.ts"), "utf8");
  const action = readFileSync(path.join(process.cwd(), "app/(auth)/kich-hoat/dang-ky-actions.ts"), "utf8");
  const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

  it("tạo: SĐT ⇒ chỉ phone + phoneVerifiedAt; email ⇒ chỉ email + emailVerified; vai PARENT, không centerId/UserOrgRole", () => {
    expect(src).toContain('dinhDanh.kenh === "SDT" ? { phone: dinhDanh.giaTri, phoneVerifiedAt: t } : { email: dinhDanh.giaTri, emailVerified: t }');
    expect(src).toMatch(/role: "PARENT",\s*roles: \["PARENT"\],\s*accountStatus: "ACTIVE",\s*isActive: true,/);
    expect(code(src)).not.toMatch(/centerId|userOrgRole|orgUnitId/);
  });

  it("kích hoạt có điều kiện trong phép ghi (updateMany + PENDING_ACTIVATION + chưa xoá)", () => {
    expect(src).toMatch(/updateMany\(\{\s*where: \{ id: userId, accountStatus: "PENDING_ACTIVATION", deletedAt: null, role: "PARENT" \}/);
  });

  it("tra SĐT theo MỌI dạng (phoneVariants) và email không phân biệt hoa thường; không lọc deletedAt", () => {
    expect(src).toContain("phone: { in: phoneVariants(d.giaTri) }");
    expect(src).toContain('email: { equals: d.giaTri, mode: "insensitive" }');
  });

  it("không đưa định danh thô vào khoá giới hạn (trần theo định danh đếm DB, không qua rateLimit); purpose OTP tái dùng ACTIVATION", () => {
    // Hành vi đếm-không-trừ-lượt ghim ở lib/parents/deps-prisma.test.ts [THAP-4]; ở đây chỉ chặn khoá rateLimit chứa giaTri.
    expect(code(src)).not.toMatch(/key:\s*`[^`]*\$\{d\.giaTri\}/);
    expect(src.match(/purpose: "ACTIVATION"/g)?.length).toBe(2);
  });

  it("không console.* ở lõi, tầng Prisma, action (không log định danh/mã)", () => {
    const loi = readFileSync(path.join(process.cwd(), "lib/parents/tu-dang-ky.ts"), "utf8");
    for (const s of [src, action, loi]) expect(code(s)).not.toMatch(/console\./);
  });

  it("action: cờ + phiên + trần IP ở cả hai bước, KHÔNG gọi action kích hoạt cũ", () => {
    expect(action.match(/if \(!isPhTuDangKyEnabled\(\)\) return TAT;/g)?.length).toBe(2);
    expect(action).toContain("otp:ph-dang-ky:ip:");
    expect(action).toContain("ph-dang-ky:hoan-tat:ip:");
    expect(code(action)).not.toMatch(/requestActivationOtp|activateAccount/);
  });
});

describe("[PHDK-TK1] Tài khoản PH Đợt 1 — họ tên khi tự đăng ký (Owner 23/12: ghi User.name, không ô email)", () => {
  const goi = (d: Gia, hoTen: unknown) => hoanTatDangKy({ dinhDanhRaw: SDT, ma: "123456", matKhau: "matkhau123", hoTen, daDangNhap: false, deps: d });

  it("[a] họ tên hợp lệ + chưa có tài khoản ⇒ tạo với họ tên ĐÃ chuẩn hoá; nhật ký chỉ đánh dấu có trường name (không giá trị)", async () => {
    const d = deps();
    expect(await goi(d, "  Nguyễn   Thị Lan ")).toEqual({ ok: true, taoMoi: true });
    expect(d._tao).toHaveBeenCalledWith({ dinhDanh: { giaTri: SDT_CHUAN, kenh: "SDT" }, matKhauHash: "hash(10)", now: d.now, hoTen: "Nguyễn Thị Lan" });
    expect(d._nhatKy).toHaveBeenCalledWith({ userId: "u-moi", viec: "TAO_MOI", kenh: "SDT", coHoTen: true });
    expect(JSON.stringify(d._nhatKy.mock.calls)).not.toContain("Lan");
  });

  it("[b] họ tên sai hình thức ⇒ DU_LIEU_KHONG_HOP_LE, KHÔNG tiêu mã, KHÔNG tra tài khoản, KHÔNG ghi", async () => {
    for (const xau of ["", " ", "a", "<b>Lan</b>", "Lan\u0000", "x".repeat(101), "12345", 123, null]) {
      const d = deps();
      expect(await goi(d, xau), String(xau)).toEqual({ ok: false, loi: "DU_LIEU_KHONG_HOP_LE", thongBao: TB_HO_TEN_KHONG_HOP_LE });
      expect(d.otp.xacMinh).not.toHaveBeenCalled();
      expect(d.timTaiKhoan).not.toHaveBeenCalled();
      expect(d._tao).not.toHaveBeenCalled();
      expect(d._kichHoat).not.toHaveBeenCalled();
    }
  });

  it("[c] chống dò: họ tên sai ⇒ phản hồi Y HỆT dù định danh chưa có / PH ACTIVE / nhân sự / PH chờ kích hoạt", async () => {
    const kq = await Promise.all([{}, { tk: ACTIVE_PH }, { tk: ACTIVE_NHAN_SU }, { tk: PENDING_PH }].map((c) => goi(deps(c), "a")));
    for (const r of kq) expect(r).toEqual(kq[0]);
  });

  it("[d] PH chờ kích hoạt (trung tâm tạo) + họ tên ⇒ kích hoạt, KHÔNG ghi đè name; nhật ký không có trường name", async () => {
    const d = deps({ tk: PENDING_PH });
    expect(await goi(d, "Nguyễn Thị Lan")).toEqual({ ok: true, taoMoi: false });
    expect(d._kichHoat).toHaveBeenCalledWith({ userId: "u-pending", kenh: "SDT", matKhauHash: "hash(10)", now: d.now });
    expect(d._tao).not.toHaveBeenCalled();
    expect(d._nhatKy).toHaveBeenCalledWith({ userId: "u-pending", viec: "KICH_HOAT_PENDING", kenh: "SDT" });
  });

  it("[e] PH ACTIVE / nhân sự + họ tên hợp lệ ⇒ «đã có tài khoản», không phép ghi nào", async () => {
    for (const tk of [ACTIVE_PH, ACTIVE_NHAN_SU, PENDING_NHAN_SU]) {
      const d = deps({ tk });
      expect(await goi(d, "Nguyễn Thị Lan")).toEqual({ ok: false, loi: "DA_CO_TAI_KHOAN", thongBao: TB_DA_CO_TAI_KHOAN });
      expect(d._tao).not.toHaveBeenCalled();
      expect(d._kichHoat).not.toHaveBeenCalled();
    }
  });

  it("[f] tầng Prisma: name CHỈ trong phép create; phép kích hoạt PENDING không có name; nhật ký chỉ tên trường", () => {
    const src = readFileSync(path.join(process.cwd(), "lib/parents/tu-dang-ky-prisma.ts"), "utf8");
    const tao = src.slice(src.indexOf("taoPhuHuynh:"), src.indexOf("kichHoatPending:"));
    const kichHoat = src.slice(src.indexOf("kichHoatPending:"), src.indexOf("bamMatKhau:"));
    expect(tao).toContain("...(hoTen ? { name: hoTen } : {})");
    expect(kichHoat).not.toMatch(/\bname\b/);
    expect(src).toContain('...(coHoTen ? ["name"] : [])');
    expect(src).not.toMatch(/reason:[^\n]*hoTen/); // lý do nhật ký không mang giá trị họ tên
  });
});
