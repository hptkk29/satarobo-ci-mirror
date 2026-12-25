// @vitest-environment node
/**
 * [DISC-CHO-*] Cổng «được phép gửi thư thật» (Owner 02/12 P0; siết 06/12: fail-closed Ở MỌI MÔI TRƯỜNG kể cả PROD;
 * [ĐẢO 19/12/2026] Owner «mở thư cho mọi khách»: PRODUCTION THẬT không cần allowlist, môi trường khác vẫn fail-closed). Thuần: `env` tiêm vào.
 */
import { describe, expect, it } from "vitest";
import { BIEN_ALLOWLIST_EMAIL, docDanhSachChoPhep, kiemTraDuocGui, moChoMoiDiaChi } from "./email-cho-phep-gui";

const KHOA = { RESEND_API_KEY: "re_khoa_gia" };
const TEST = { ...KHOA, NEXTAUTH_URL: "https://test.satarobo.vn", VERCEL_ENV: "preview" };
const PROD = { ...KHOA, NEXTAUTH_URL: "https://satarobo.vn", VERCEL_ENV: "production" };
/** Production thật nhưng host ứng dụng là `test.*` (env test khai nhầm VERCEL_ENV) ⇒ vẫn coi là TEST. */
const PROD_HOST_TEST = { ...KHOA, NEXT_PUBLIC_APP_URL: "https://test.satarobo.vn", VERCEL_ENV: "production" };
/** Các môi trường KHÔNG phải production thật — allowlist vẫn bắt buộc. */
const MOI_TRUONG = [
  ["TEST", TEST],
  ["PROD khai host test.*", PROD_HOST_TEST],
  ["không khai môi trường", KHOA],
  ["NODE_ENV=production trong CI", { ...KHOA, NODE_ENV: "production", CI: "true" }],
] as const;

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
  it.each([[{}], [{ RESEND_API_KEY: "" }], [{ RESEND_API_KEY: "   " }], [{ ...PROD, RESEND_API_KEY: "" }], [{ ...PROD, RESEND_API_KEY: "", GGD_EMAIL_ALLOWLIST: "a@x.vn" }]])(
    "env %j",
    (env) => {
      expect(kiemTraDuocGui("a@x.vn", env)).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
    },
  );
});

describe("[DISC-CHO-03] allowlist BẮT BUỘC ở mọi môi trường KHÔNG phải production thật — fail-closed", () => {
  it.each(MOI_TRUONG)("%s: có khoá nhưng allowlist vắng / rỗng / chỉ dấu phân cách ⇒ KHÔNG gửi", (_ten, env) => {
    expect(kiemTraDuocGui("a@x.vn", env)).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
    expect(kiemTraDuocGui("a@x.vn", { ...env, GGD_EMAIL_ALLOWLIST: "" })).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
    expect(kiemTraDuocGui("a@x.vn", { ...env, GGD_EMAIL_ALLOWLIST: " ; , " })).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
  });
  it("TEST vắng allowlist KHÔNG gửi địa chỉ bất kỳ", () => {
    expect(kiemTraDuocGui("bat.ky@gmail.com", TEST)).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
  });
  it("không có ký tự đại diện / «cho phép tất cả»: `*`, `@*`, `*@*` không khớp gì", () => {
    for (const mau of ["*", "@*", "*@*", "all", "true"]) {
      for (const [, env] of MOI_TRUONG) expect(kiemTraDuocGui("a@x.vn", { ...env, GGD_EMAIL_ALLOWLIST: mau }).ok, mau).toBe(false);
    }
  });
});

describe("[DISC-CHO-04] ngoài production thật, có allowlist ⇒ chỉ gửi tới địa chỉ/miền TRONG danh sách", () => {
  it.each(MOI_TRUONG)("%s: trong danh sách ⇒ ok; ngoài ⇒ NGOAI_DANH_SACH", (_ten, goc) => {
    const env = { ...goc, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn,@noi-bo.vn" };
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

describe("[DISC-CHO-05] [ĐẢO 19/12/2026] PRODUCTION THẬT ⇒ gửi tới MỌI địa chỉ, không cần allowlist", () => {
  it("PROD vắng / rỗng / có allowlist ⇒ địa chỉ bất kỳ đều ok", () => {
    for (const ds of [undefined, "", " ; ", "chu@satarobo.vn"]) {
      const env = ds === undefined ? PROD : { ...PROD, GGD_EMAIL_ALLOWLIST: ds };
      expect(kiemTraDuocGui("bat.ky@gmail.com", env), String(ds)).toEqual({ ok: true });
    }
  });
  it("PROD không khai URL ứng dụng (hiện trạng VPS) vẫn là production thật", () => {
    expect(kiemTraDuocGui("bat.ky@gmail.com", { ...KHOA, VERCEL_ENV: "production" })).toEqual({ ok: true });
    expect(kiemTraDuocGui("bat.ky@gmail.com", { ...KHOA, NODE_ENV: "production" })).toEqual({ ok: true });
  });
  it("PROD thiếu khoá nhà cung cấp ⇒ vẫn KHÔNG gửi (khoá đứng trước)", () => {
    expect(kiemTraDuocGui("bat.ky@gmail.com", { ...PROD, RESEND_API_KEY: "" })).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
  });
  it("moChoMoiDiaChi: chỉ production thật, host không phải test.*", () => {
    expect(moChoMoiDiaChi(PROD)).toBe(true);
    for (const [ten, env] of MOI_TRUONG) expect(moChoMoiDiaChi(env), ten).toBe(false);
  });
});
