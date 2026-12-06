// HF6 W4 — «Xác minh SĐT để nhận quà»: lõi thuần với deps giả. Ca [XMSDT-*]. Không DB/mạng.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  TB_DA_THAY_DOI,
  TB_MA_KHONG_DUNG,
  TB_SO_KHAC,
  TB_XUNG_DOT,
  cheSdt,
  guiMaXacMinhSdt,
  xacNhanSdt,
  type SdtCuaToi,
  type XacMinhSdtDeps,
} from "./xac-minh-sdt";

const U = "u-1";
const SO = "0905123456";
const SO_CHUAN = "84905123456";

function deps(p: {
  toi?: SdtCuaToi | null;
  khacGiu?: boolean;
  theoNguoi?: boolean;
  theoSo?: boolean;
  toanCuc?: boolean;
  gui?: { ok: true } | { ok: false; error: string; systemHalt?: boolean };
  otpDung?: boolean;
  ghi?: boolean | "nem";
} = {}) {
  const d = {
    now: new Date("2026-12-02T10:00:00Z"),
    docCuaToi: vi.fn(async () => (p.toi === undefined ? { phone: null, phoneVerifiedAt: null } : p.toi)),
    coTaiKhoanKhacGiuSo: vi.fn(async () => p.khacGiu ?? false),
    choPhepGuiTheoNguoi: vi.fn(async () => p.theoNguoi ?? true),
    choPhepGuiTheoSo: vi.fn(async () => p.theoSo ?? true),
    choPhepGuiToanCuc: vi.fn(async () => p.toanCuc ?? true),
    otp: { gui: vi.fn(async () => p.gui ?? ({ ok: true } as const)), xacMinh: vi.fn(async () => ({ ok: p.otpDung ?? true })) },
    ghiXacMinh: vi.fn(async () => {
      if (p.ghi === "nem") throw Object.assign(new Error("unique"), { code: "P2002" });
      return p.ghi ?? true;
    }),
    ghiNhatKy: vi.fn(async () => undefined),
  };
  return d satisfies XacMinhSdtDeps;
}

const CO_SO_CHUA_XM: SdtCuaToi = { phone: SO_CHUAN, phoneVerifiedAt: null };
const CO_SO_CU_DANG_0: SdtCuaToi = { phone: SO, phoneVerifiedAt: null };
const DA_XM: SdtCuaToi = { phone: SO_CHUAN, phoneVerifiedAt: new Date() };

describe("[XMSDT-01] bước 1 — chọn số theo tài khoản", () => {
  it("có số chưa xác minh ⇒ gửi tới CHÍNH số đó (máy khách gửi null)", async () => {
    const d = deps({ toi: CO_SO_CU_DANG_0 });
    expect(await guiMaXacMinhSdt({ userId: U, sdtRaw: null, cooldownSec: 60, deps: d })).toEqual({ ok: true, cooldownSec: 60 });
    expect(d.otp.gui).toHaveBeenCalledWith(SO_CHUAN, U);
  });
  it("có số chưa xác minh + nhập SỐ KHÁC ⇒ chỉ sang «Đổi số», không gửi", async () => {
    const d = deps({ toi: CO_SO_CHUA_XM });
    expect(await guiMaXacMinhSdt({ userId: U, sdtRaw: "0912000111", cooldownSec: 60, deps: d })).toMatchObject({ ok: false, loi: "SO_KHAC", thongBao: TB_SO_KHAC });
    expect(d.otp.gui).not.toHaveBeenCalled();
  });
  it("đã xác minh ⇒ không gửi", async () => {
    const d = deps({ toi: DA_XM });
    expect(await guiMaXacMinhSdt({ userId: U, sdtRaw: null, cooldownSec: 60, deps: d })).toMatchObject({ ok: false, loi: "DA_XAC_MINH" });
    expect(d.otp.gui).not.toHaveBeenCalled();
  });
  it("chưa có số ⇒ bắt buộc nhập số hợp lệ", async () => {
    expect(await guiMaXacMinhSdt({ userId: U, sdtRaw: null, cooldownSec: 60, deps: deps() })).toMatchObject({ ok: false, loi: "KHONG_HOP_LE" });
    expect(await guiMaXacMinhSdt({ userId: U, sdtRaw: "abc", cooldownSec: 60, deps: deps() })).toMatchObject({ ok: false, loi: "KHONG_HOP_LE" });
    const d = deps();
    expect(await guiMaXacMinhSdt({ userId: U, sdtRaw: SO, cooldownSec: 60, deps: d })).toEqual({ ok: true, cooldownSec: 60 });
    expect(d.otp.gui).toHaveBeenCalledWith(SO_CHUAN, U);
  });
});

describe("[XMSDT-02] bước 1 — không dò được «số này có tài khoản khác không»", () => {
  it("bước 1 KHÔNG tra tài khoản khác; số trống / số có chủ / quá trần số / quá cầu chì / gửi hỏng ⇒ cùng phản hồi", async () => {
    for (const cfg of [{}, { khacGiu: true }, { theoSo: false }, { toanCuc: false }, { gui: { ok: false as const, error: "Vui lòng chờ 30s" } }]) {
      const d = deps(cfg);
      expect(await guiMaXacMinhSdt({ userId: U, sdtRaw: SO, cooldownSec: 60, deps: d })).toEqual({ ok: true, cooldownSec: 60 });
      expect(d.coTaiKhoanKhacGiuSo).not.toHaveBeenCalled();
    }
  });
  it("trần theo NGƯỜI (không phụ thuộc số) được nói thật; hệ thống ngắt được nói thật", async () => {
    expect(await guiMaXacMinhSdt({ userId: U, sdtRaw: SO, cooldownSec: 60, deps: deps({ theoNguoi: false }) })).toMatchObject({ ok: false, loi: "QUA_TRAN" });
    expect(
      await guiMaXacMinhSdt({ userId: U, sdtRaw: SO, cooldownSec: 60, deps: deps({ gui: { ok: false, error: "Tạm ngưng", systemHalt: true } }) }),
    ).toMatchObject({ ok: false, loi: "HE_THONG_NGUNG" });
  });
});

describe("[XMSDT-03] bước 2 — OTP trước mọi ghi; xung đột chỉ lộ SAU OTP; không ghi đè", () => {
  it("OTP sai ⇒ MỘT thông điệp, không tra tài khoản khác, không ghi", async () => {
    const d = deps({ otpDung: false, khacGiu: true });
    expect(await xacNhanSdt({ userId: U, sdtRaw: SO, ma: "123456", deps: d })).toEqual({ ok: false, loi: "MA_KHONG_DUNG", thongBao: TB_MA_KHONG_DUNG });
    expect(d.coTaiKhoanKhacGiuSo).not.toHaveBeenCalled();
    expect(d.ghiXacMinh).not.toHaveBeenCalled();
  });
  it("mã sai dạng ⇒ dừng trước khi tiêu OTP", async () => {
    const d = deps();
    expect(await xacNhanSdt({ userId: U, sdtRaw: SO, ma: "12a456", deps: d })).toMatchObject({ loi: "KHONG_HOP_LE" });
    expect(d.otp.xacMinh).not.toHaveBeenCalled();
  });
  it("OTP đúng nhưng số thuộc tài khoản KHÁC ⇒ báo xung đột (không nêu tài khoản nào), KHÔNG ghi", async () => {
    const d = deps({ khacGiu: true });
    expect(await xacNhanSdt({ userId: U, sdtRaw: SO, ma: "123456", deps: d })).toEqual({ ok: false, loi: "XUNG_DOT", thongBao: TB_XUNG_DOT });
    expect(d.ghiXacMinh).not.toHaveBeenCalled();
    expect(TB_XUNG_DOT).not.toMatch(/\d{3}|@/); // không có số/email nào trong câu báo
  });
  it("đua unique khi ghi ⇒ xung đột; ghi có điều kiện = 0 dòng ⇒ báo tải lại", async () => {
    expect(await xacNhanSdt({ userId: U, sdtRaw: SO, ma: "123456", deps: deps({ ghi: "nem" }) })).toMatchObject({ loi: "XUNG_DOT" });
    expect(await xacNhanSdt({ userId: U, sdtRaw: SO, ma: "123456", deps: deps({ ghi: false }) })).toEqual({ ok: false, loi: "DA_THAY_DOI", thongBao: TB_DA_THAY_DOI });
  });
  it("chưa có số ⇒ ghi số chuẩn hoá với điều kiện phoneCu = null", async () => {
    const d = deps();
    expect(await xacNhanSdt({ userId: U, sdtRaw: SO, ma: " 123456 ", deps: d })).toEqual({ ok: true });
    expect(d.otp.xacMinh).toHaveBeenCalledWith(SO_CHUAN, "123456");
    expect(d.ghiXacMinh).toHaveBeenCalledWith({ userId: U, phoneCu: null, sdtChuan: SO_CHUAN, now: d.now });
    expect(d.ghiNhatKy).toHaveBeenCalledWith({ userId: U, ganSoMoi: true });
  });
  it("có số dạng cũ 0… chưa xác minh ⇒ xác minh CHÍNH số đó, điều kiện phoneCu = giá trị đang lưu", async () => {
    const d = deps({ toi: CO_SO_CU_DANG_0 });
    expect(await xacNhanSdt({ userId: U, sdtRaw: null, ma: "123456", deps: d })).toEqual({ ok: true });
    expect(d.ghiXacMinh).toHaveBeenCalledWith({ userId: U, phoneCu: SO, sdtChuan: SO_CHUAN, now: d.now });
    expect(d.ghiNhatKy).toHaveBeenCalledWith({ userId: U, ganSoMoi: false });
  });
  it("đã xác minh / số khác ⇒ không tiêu OTP, không ghi", async () => {
    for (const [toi, raw] of [
      [DA_XM, null],
      [CO_SO_CHUA_XM, "0912000111"],
    ] as const) {
      const d = deps({ toi });
      expect((await xacNhanSdt({ userId: U, sdtRaw: raw, ma: "123456", deps: d })).ok).toBe(false);
      expect(d.otp.xacMinh).not.toHaveBeenCalled();
      expect(d.ghiXacMinh).not.toHaveBeenCalled();
    }
  });
});

describe("[XMSDT-04] che số, tầng Prisma, action", () => {
  it("cheSdt chỉ lộ đầu + 3 số cuối", () => {
    expect(cheSdt(SO_CHUAN)).toBe("0905 *** 456");
    expect(cheSdt(SO)).toBe("0905 *** 456");
  });
  const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const prisma = readFileSync(path.join(process.cwd(), "lib/parents/xac-minh-sdt-prisma.ts"), "utf8");
  const action = readFileSync(path.join(process.cwd(), "app/(portal)/portal/xac-minh-sdt/actions.ts"), "utf8");
  const trang = readFileSync(path.join(process.cwd(), "app/(portal)/portal/xac-minh-sdt/page.tsx"), "utf8");
  it("ghi có điều kiện CHỈ trên chính userId, chỉ phone + phoneVerifiedAt", () => {
    expect(prisma).toMatch(/updateMany\(\{\s*where: \{ id: userId, phone: phoneCu, phoneVerifiedAt: null, deletedAt: null \},\s*data: \{ phone: sdtChuan, phoneVerifiedAt: t \},/);
    expect(prisma).toContain("phone: { in: phoneVariants(sdtChuan) }, id: { not: userId }");
    expect(prisma.match(/purpose: "CHANGE_CONTACT"/g)?.length).toBe(2);
  });
  it("action: cổng phiên PH (docPhienMienPhi) + chế độ học sinh + trần IP ở CẢ hai action; userId chỉ từ phiên; không import db trần", () => {
    expect(action.match(/const c = await cong\(\);\s*if \(!c\) return CHUA_DANG_NHAP;/g)?.length).toBe(2);
    expect(action).toContain("docPhienMienPhi(isXacMinhSdtQuaEnabled())");
    expect(action).toContain("dangOCheDoHocSinh()");
    expect(action.match(/quaTranIp\(/g)?.length).toBe(3); // 1 định nghĩa + 2 lần gọi
    expect(code(action)).not.toMatch(/@\/lib\/db"|userId: input|console\./);
    expect(code(trang)).not.toMatch(/@\/lib\/db"/);
  });
  it("trang chỉ nhận đích trong /portal (dichCongSauDangNhap), mặc định hộp quà", () => {
    expect(trang).toContain("dichCongSauDangNhap(");
    expect(trang).toContain('const DICH_MAC_DINH = "/portal/qua-tang";');
  });
});
