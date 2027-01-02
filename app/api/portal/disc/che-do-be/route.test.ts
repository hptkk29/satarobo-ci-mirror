/** [KHOA-BE-API] API của bé: bé nào do cookie ký quyết, không lộ điểm, chỉ PIN đúng mới mở. Cookie + token chạy THẬT, chỉ giả phiên và lib ghi. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ hop: new Map<string, string>(), phien: { user: { id: "ph1", role: "PARENT" } } as unknown, luu: vi.fn(), nop: vi.fn(), pin: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (n: string) => (h.hop.has(n) ? { value: h.hop.get(n)! } : undefined),
    set: (n: string, v: string, o: { maxAge: number }) => void (o.maxAge === 0 ? h.hop.delete(n) : h.hop.set(n, v)),
  }),
}));
vi.mock("@/lib/auth", () => ({ auth: async () => h.phien }));
vi.mock("@/lib/auth/phai-doi-mat-khau", () => ({ docPhaiDoiMatKhau: async () => false, duongDoiMatKhau: () => "/doi-mat-khau" }));
vi.mock("@/lib/flags", () => ({ isDiscEnabled: () => true }));
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => "k".repeat(40) }));
vi.mock("@/lib/disc/so-gia-dinh/ghi", () => ({ luuNhap: h.luu, nopBaiSo: h.nop, xacNhanPin: h.pin }));

import { docPhienDisc } from "@/app/(portal)/portal/disc/_lib/phien-disc";
import { datKhoaBe, docKhoaBe } from "@/lib/portal/khoa-be-may-chu";
import { POST } from "./route";

const BAI = { ve: "v".repeat(20), traLoi: { "0": 3 } };
const goi = async (than: unknown, dau: Record<string, string> = {}) => {
  const r = await POST(new Request("http://localhost/api/portal/disc/che-do-be", { method: "POST", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...dau }, body: JSON.stringify(than) }));
  return { ma: r.status, chu: await r.text() };
};

beforeEach(async () => {
  h.hop.clear();
  h.phien = { user: { id: "ph1", role: "PARENT" } };
  h.luu.mockReset().mockResolvedValue({ ok: true, daLam: 1 });
  h.nop.mockReset().mockResolvedValue({ ok: true, baiId: "b1", ten: "Bé", nhan: "NHAN-BI-MAT", diem: { D: 91, I: 2, S: 3, C: 4 } });
  h.pin.mockReset().mockResolvedValue({ ok: false, loi: "PIN_SAI", thongBao: "Mã PIN chưa đúng. Còn 4 lần thử." });
  await datKhoaBe({ userId: "ph1", thanhVienId: "be1", trangThai: "lam", luuCau: false });
});

describe("[KHOA-BE-API]", () => {
  it("nộp bài: bé lấy từ cookie (thân gửi id anh chị em bị bỏ), phản hồi KHÔNG có điểm / nhãn, máy vẫn khoá", async () => {
    const r = await goi({ viec: "nop", ...BAI, thanhVienId: "be2", cachLam: "GOC_NHIN" });
    expect(r).toEqual({ ma: 200, chu: '{"ok":true}' });
    expect(h.nop.mock.calls[0]![1]).toMatchObject({ thanhVienId: "be1", cachLam: "TU_LAM" });
    expect(await docKhoaBe("ph1")).toMatchObject({ thanhVienId: "be1", trangThai: "xong" });
  });
  it("nộp xong thì không lưu hay nộp lại được nữa", async () => {
    await goi({ viec: "nop", ...BAI });
    expect((await goi({ viec: "luu", ...BAI })).ma).toBe(409);
    expect((await goi({ viec: "nop", ...BAI })).ma).toBe(409);
    expect(h.nop).toHaveBeenCalledTimes(1);
  });
  it("PIN sai ⇒ vẫn khoá; PIN đúng ⇒ mở và chỉ đường về báo cáo của đúng bé", async () => {
    expect((await goi({ viec: "mo-khoa", pin: "0000" })).chu).toContain("Còn 4 lần thử");
    expect(await docKhoaBe("ph1")).not.toBeNull();
    await goi({ viec: "nop", ...BAI });
    h.pin.mockResolvedValue({ ok: true });
    expect(JSON.parse((await goi({ viec: "mo-khoa", pin: "2580" })).chu)).toEqual({ ok: true, toi: "/portal/disc?muc=ca-nhan&nguoi=be1" });
    expect(await docKhoaBe("ph1")).toBeNull();
  });
  it("chưa rõ xu hướng ⇒ bé vẫn chỉ nhận lời cảm ơn, bài giữ ở bản nháp; PIN đúng mới đưa ba mẹ tới lựa chọn", async () => {
    h.nop.mockResolvedValue({ ok: false, loi: "CHUA_RO", thongBao: "BI-MAT" });
    expect(await goi({ viec: "nop", ...BAI })).toEqual({ ma: 200, chu: '{"ok":true}' });
    expect(h.luu.mock.calls[0]![1]).toMatchObject({ thanhVienId: "be1", traLoi: BAI.traLoi });
    expect(await docKhoaBe("ph1")).toMatchObject({ trangThai: "cho-chon" });
    expect((await goi({ viec: "nop", ...BAI })).ma).toBe(409);
    h.pin.mockResolvedValue({ ok: true });
    expect(JSON.parse((await goi({ viec: "mo-khoa", pin: "2580" })).chu).toi).toBe("/portal/disc/lam-bai?nguoi=be1&cach=TU_LAM&choChon=1");
  });
  it("đang bị khoá PIN 15 phút ⇒ vẫn khoá máy", async () => {
    h.pin.mockResolvedValue({ ok: false, loi: "PIN_BI_KHOA", thongBao: "Nhập sai nhiều lần." });
    await goi({ viec: "mo-khoa", pin: "2580" });
    expect(await docKhoaBe("ph1")).not.toBeNull();
  });
  it("hết phiên ⇒ 401; đăng nhập lại cùng tài khoản ⇒ vẫn khoá; tài khoản khác không dính khoá", async () => {
    h.phien = null;
    expect((await goi({ viec: "mo-khoa", pin: "2580" })).ma).toBe(401);
    h.phien = { user: { id: "ph1", role: "PARENT" } };
    expect(await docPhienDisc()).toEqual({ ok: false, loai: "DANG_KHOA_BE" });
    expect(await docPhienDisc({ choBe: true })).toEqual({ ok: true, userId: "ph1" });
    h.phien = { user: { id: "ph2", role: "PARENT" } };
    expect(await docPhienDisc()).toEqual({ ok: true, userId: "ph2" });
  });
  it("không khoá ⇒ API này không dùng được; yêu cầu từ trang lạ ⇒ 403", async () => {
    expect((await goi({ viec: "luu", ...BAI }, { "sec-fetch-site": "cross-site" })).ma).toBe(403);
    h.hop.clear();
    expect((await goi({ viec: "nop", ...BAI })).ma).toBe(409);
    expect(h.luu).not.toHaveBeenCalled();
  });
});
