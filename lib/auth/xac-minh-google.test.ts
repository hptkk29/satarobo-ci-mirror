// @vitest-environment node
/** [GG-GOP] Nối «xác minh số» với «gộp tài khoản», và danh sách cột quyết định «tài khoản trống». Phép ghi thật: tests/disc-db/dang-nhap-google-ph.test.ts. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@prisma/client";

const M = vi.hoisted(() => ({ gop: vi.fn(), xacNhan: vi.fn(), findFirst: vi.fn(), tkGoogle: vi.fn(), chuGoogle: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: { user: { findFirst: M.findFirst }, account: { findFirst: M.tkGoogle, findUnique: M.chuGoogle } } }));
vi.mock("@/lib/audit/log", () => ({ logUserAudit: vi.fn() }));
vi.mock("@/lib/parents/xac-minh-sdt-prisma", () => ({ taoXacMinhSdtDeps: () => ({}) }));
vi.mock("@/lib/parents/xac-minh-sdt", () => ({ xacNhanSdt: M.xacNhan }));
vi.mock("./gop-google", async (goc) => ({ ...(await goc<object>()), gopGoogleVaoTaiKhoanCu: M.gop }));

import { cotTroToiNguoiDung } from "./gop-google";
import { laYeuCauDoiPhien } from "./cookie-phien-nen";
import { DUONG_XAC_MINH_GOOGLE, docSoCanXacMinhGoogle, TB_CHUA_XAC_MINH, TB_LIEN_HE, xacNhanSdtGoogle } from "./xac-minh-google";

const goi = () => xacNhanSdtGoogle({ userId: "moi", sdtRaw: "0905 123 456", ma: "123456" });
beforeEach(() => {
  vi.clearAllMocks();
  M.tkGoogle.mockResolvedValue({ id: "acc1" });
  M.chuGoogle.mockResolvedValue({ userId: "cu" });
  vi.stubEnv("PH_DANG_NHAP_GOOGLE_ENABLED", "true");
  vi.stubEnv("AUTH_GOOGLE_ID", "id");
  vi.stubEnv("AUTH_GOOGLE_SECRET", "bi-mat");
});
afterEach(() => vi.unstubAllEnvs());

describe("[GG-GOP-01] chỉ gộp SAU khi mã đúng", () => {
  it.each(["MA_KHONG_DUNG", "KHONG_HOP_LE", "DA_THAY_DOI", "DA_XAC_MINH", "SO_KHAC"])("🔴 %s ⇒ KHÔNG gộp, trả đúng câu của lõi", async (loi) => {
    M.xacNhan.mockResolvedValue({ ok: false, loi, thongBao: "câu của lõi" });
    expect(await goi()).toEqual({ ok: false, thongBao: "câu của lõi" });
    expect(M.gop).not.toHaveBeenCalled();
  });
  it("số chưa của ai ⇒ thành số đăng nhập, không gộp", async () => {
    M.xacNhan.mockResolvedValue({ ok: true });
    expect(await goi()).toEqual({ ok: true, daGop: false });
    expect(M.gop).not.toHaveBeenCalled();
  });
  it.each([
    ["DA_GOP", { ok: true, daGop: true, idCu: "cu" }],
    ["CHUA_XAC_MINH", { ok: false, thongBao: TB_CHUA_XAC_MINH }],
    ["LIEN_HE", { ok: false, thongBao: TB_LIEN_HE }],
  ])("mã đúng + số đã có tài khoản, gộp trả %s", async (kq, mong) => {
    M.xacNhan.mockResolvedValue({ ok: false, loi: "XUNG_DOT", thongBao: "x" });
    M.gop.mockResolvedValue(kq);
    expect(await goi()).toEqual(mong);
    expect(M.gop).toHaveBeenCalledWith({ userIdMoi: "moi", sdtChuan: "84905123456" });
  });
  it("gộp xong mà không đọc được chủ mới của Google ⇒ vẫn là gộp xong, idCu = null", async () => {
    M.xacNhan.mockResolvedValue({ ok: false, loi: "XUNG_DOT", thongBao: "x" });
    M.gop.mockResolvedValue("DA_GOP");
    for (const dat of [() => M.chuGoogle.mockRejectedValue(new Error("db")), () => M.chuGoogle.mockResolvedValue(null), () => M.chuGoogle.mockResolvedValue({ userId: "moi" })]) {
      dat();
      expect(await goi()).toEqual({ ok: true, daGop: true, idCu: null });
    }
  });
  it("proxy nhận đúng đường của màn này (hai chỗ chép cùng một chuỗi)", () => {
    expect(laYeuCauDoiPhien({ method: "POST", pathname: DUONG_XAC_MINH_GOOGLE })).toBe(true);
  });
  it("cờ TẮT ⇒ không có gì để xác minh, 0 truy vấn", async () => {
    vi.stubEnv("PH_DANG_NHAP_GOOGLE_ENABLED", "");
    expect(await docSoCanXacMinhGoogle("moi")).toBeNull();
    expect(M.findFirst).not.toHaveBeenCalled();
  });
});

describe("[GG-GOP-02] danh sách cột «có dữ liệu» suy từ schema", () => {
  const ds = cotTroToiNguoiDung();
  it.each([
    ["Student", "parentUserId"], ["DiscSubmission", "claimedUserId"], ["DiscGiaDinh", "ownerUserId"], ["DiscBaiLam", "nguoiTraLoiId"],
    ["VoucherRedemption", "customerId"], ["LeadAttribution", "referrerParentUserId"], ["CommissionTransaction", "beneficiaryUserId"],
    ["ParentRequest", "parentUserId"], ["CreditBalance", "parentUserId"], ["Message", "senderId"], ["SitePolicyAcceptance", "userId"],
  ])("có %s.%s", (bang, cot) => {
    expect(ds.find((d) => d.bang === bang)?.cot).toContain(cot);
  });
  it("bỏ đúng bốn bảng kỹ thuật, và mọi bảng còn lại gọi được qua Prisma client", () => {
    for (const b of ["Account", "Session", "AuditLog", "OtpRequest"]) expect(ds.some((d) => d.bang === b)).toBe(false);
    const c = new PrismaClient() as unknown as Record<string, unknown>;
    expect(ds.filter((d) => !c[d.bang.charAt(0).toLowerCase() + d.bang.slice(1)]).map((d) => d.bang)).toEqual([]);
  });
});
