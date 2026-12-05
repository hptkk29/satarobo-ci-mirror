// @vitest-environment node
/**
 * [DISC-CHO-*] Cổng «được phép gửi thư thật» (Owner 02/12 P0). Thuần: `env` tiêm vào. Fail-closed ở TEST.
 */
import { describe, expect, it } from "vitest";
import { BIEN_ALLOWLIST_EMAIL, docDanhSachChoPhep, kiemTraDuocGui } from "./email-cho-phep-gui";

const KHOA = { RESEND_API_KEY: "re_khoa_gia" };
const TEST = { ...KHOA, NEXTAUTH_URL: "https://test.satarobo.vn", VERCEL_ENV: "preview" };
const PROD = { ...KHOA, NEXTAUTH_URL: "https://satarobo.vn", VERCEL_ENV: "production" };

describe("[DISC-CHO-01] tên biến + cách đọc danh sách", () => {
  it("tên biến chốt: GGD_EMAIL_ALLOWLIST", () => {
    expect(BIEN_ALLOWLIST_EMAIL).toBe("GGD_EMAIL_ALLOWLIST");
  });
  it.each([
    ["a@x.vn,b@y.vn", ["a@x.vn", "b@y.vn"]],
    [" A@X.vn ; B@Y.vn\n@Z.vn ", ["a@x.vn", "b@y.vn", "@z.vn"]],
    ["", []],
    [" ,; \n", []],
  ])("%j ⇒ %j (chữ thường, bỏ rỗng)", (v, kq) => {
    expect(docDanhSachChoPhep({ [BIEN_ALLOWLIST_EMAIL]: v })).toEqual(kq);
  });
  it("biến không đặt ⇒ rỗng", () => {
    expect(docDanhSachChoPhep({})).toEqual([]);
  });
});

describe("[DISC-CHO-02] chưa có cấu hình gửi thật ⇒ không bao giờ ok", () => {
  it.each([[{}], [{ RESEND_API_KEY: "" }], [{ RESEND_API_KEY: "   " }], [{ ...PROD, RESEND_API_KEY: "" }]])("env %j", (env) => {
    expect(kiemTraDuocGui("a@x.vn", env)).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
  });
});

describe("[DISC-CHO-03] TEST: allowlist BẮT BUỘC, fail-closed", () => {
  it("TEST + có khoá nhưng allowlist chưa đặt / rỗng ⇒ KHÔNG gửi", () => {
    expect(kiemTraDuocGui("a@x.vn", TEST)).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
    expect(kiemTraDuocGui("a@x.vn", { ...TEST, GGD_EMAIL_ALLOWLIST: "" })).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
    expect(kiemTraDuocGui("a@x.vn", { ...TEST, GGD_EMAIL_ALLOWLIST: " ; , " })).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
  });
  it("nhận diện TEST theo CẢ HAI lớp của chan-gui-hoa-don: host test.* HOẶC không phải production thật", () => {
    // host test.* dù VERCEL_ENV=production
    expect(kiemTraDuocGui("a@x.vn", { ...KHOA, NEXTAUTH_URL: "https://test.satarobo.vn", VERCEL_ENV: "production" }).ok).toBe(false);
    // host thường nhưng VERCEL_ENV=preview
    expect(kiemTraDuocGui("a@x.vn", { ...KHOA, NEXTAUTH_URL: "https://satarobo.vn", VERCEL_ENV: "preview" }).ok).toBe(false);
  });
  it("chỉ gửi tới địa chỉ TRONG allowlist; ngoài ⇒ NGOAI_DANH_SACH", () => {
    const env = { ...TEST, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn,@noi-bo.vn" };
    expect(kiemTraDuocGui("chu@satarobo.vn", env)).toEqual({ ok: true });
    expect(kiemTraDuocGui("CHU@Satarobo.VN", env)).toEqual({ ok: true });
    expect(kiemTraDuocGui("ai.do@noi-bo.vn", env)).toEqual({ ok: true });
    expect(kiemTraDuocGui("nguoi.la@gmail.com", env)).toEqual({ ok: false, lyDo: "NGOAI_DANH_SACH" });
  });
  it("khớp CHÍNH XÁC: không khớp hậu tố/tiền tố/tên miền con/địa chỉ lồng", () => {
    const env = { ...TEST, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn,@noi-bo.vn" };
    for (const e of ["xchu@satarobo.vn", "chu@satarobo.vn.evil.com", "chu@satarobo.vnx", "a@sub.noi-bo.vn", "a@evil-noi-bo.vn", "a@noi-bo.vn.evil.com", "x@y@noi-bo.vn"]) {
      expect(kiemTraDuocGui(e, env).ok, e).toBe(false);
    }
  });
  it("mục «@» trơn (rỗng miền) không khớp gì", () => {
    expect(kiemTraDuocGui("a@x.vn", { ...TEST, GGD_EMAIL_ALLOWLIST: "@" }).ok).toBe(false);
  });
});

describe("[DISC-CHO-04] PROD: không bắt buộc allowlist, nhưng nếu ĐÃ đặt thì vẫn áp", () => {
  it("PROD + có khoá + không allowlist ⇒ ok (hành vi cũ không đổi)", () => {
    expect(kiemTraDuocGui("bat.ky@gmail.com", PROD)).toEqual({ ok: true });
  });
  it("PROD + allowlist đã đặt ⇒ vẫn lọc", () => {
    expect(kiemTraDuocGui("bat.ky@gmail.com", { ...PROD, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn" })).toEqual({ ok: false, lyDo: "NGOAI_DANH_SACH" });
    expect(kiemTraDuocGui("chu@satarobo.vn", { ...PROD, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn" })).toEqual({ ok: true });
  });
});
