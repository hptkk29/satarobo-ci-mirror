// @vitest-environment node
/**
 * [DISC-CHO-*] Cổng «được phép gửi thư thật» (Owner 02/12 P0; siết 06/12: fail-closed Ở MỌI MÔI TRƯỜNG kể cả PROD). Thuần: `env` tiêm vào.
 */
import { describe, expect, it, vi } from "vitest";
import { BIEN_ALLOWLIST_EMAIL, chiGuiKhiChoPhepDiscMoi, docDanhSachChoPhep, kiemTraDuocGui, kiemTraDuocGuiDiscMoi } from "./email-cho-phep-gui";

const KHOA = { RESEND_API_KEY: "re_khoa_gia" };
const TEST = { ...KHOA, NEXTAUTH_URL: "https://test.satarobo.vn", VERCEL_ENV: "preview" };
const PROD = { ...KHOA, NEXTAUTH_URL: "https://satarobo.vn", VERCEL_ENV: "production" };
const MOI_TRUONG = [
  ["TEST", TEST],
  ["PROD", PROD],
  ["không khai môi trường", KHOA],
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

describe("[DISC-CHO-03] allowlist BẮT BUỘC ở MỌI môi trường (TEST, PROD, không khai) — fail-closed", () => {
  it.each(MOI_TRUONG)("%s: có khoá nhưng allowlist vắng / rỗng / chỉ dấu phân cách ⇒ KHÔNG gửi", (_ten, env) => {
    expect(kiemTraDuocGui("a@x.vn", env)).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
    expect(kiemTraDuocGui("a@x.vn", { ...env, GGD_EMAIL_ALLOWLIST: "" })).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
    expect(kiemTraDuocGui("a@x.vn", { ...env, GGD_EMAIL_ALLOWLIST: " ; , " })).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
  });
  it("PROD vắng allowlist KHÔNG còn cho gửi địa chỉ bất kỳ (trước 06/12 là ok:true)", () => {
    expect(kiemTraDuocGui("bat.ky@gmail.com", PROD)).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
  });
  it("không có ký tự đại diện / «cho phép tất cả»: `*`, `@*`, `*@*` không khớp gì", () => {
    for (const mau of ["*", "@*", "*@*", "all", "true"]) {
      for (const [, env] of MOI_TRUONG) expect(kiemTraDuocGui("a@x.vn", { ...env, GGD_EMAIL_ALLOWLIST: mau }).ok, mau).toBe(false);
    }
  });
});

describe("[DISC-CHO-04] có allowlist ⇒ chỉ gửi tới địa chỉ/miền TRONG danh sách (TEST và PROD như nhau)", () => {
  it.each(MOI_TRUONG)("%s: trong danh sách ⇒ ok; ngoài ⇒ NGOAI_DANH_SACH", (_ten, goc) => {
    const env = { ...goc, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn,@noi-bo.vn" };
    expect(kiemTraDuocGui("chu@satarobo.vn", env)).toEqual({ ok: true });
    expect(kiemTraDuocGui("CHU@Satarobo.VN", env)).toEqual({ ok: true });
    expect(kiemTraDuocGui("ai.do@noi-bo.vn", env)).toEqual({ ok: true });
    expect(kiemTraDuocGui("nguoi.la@gmail.com", env)).toEqual({ ok: false, lyDo: "NGOAI_DANH_SACH" });
  });
  it("khớp CHÍNH XÁC: không khớp hậu tố/tiền tố/tên miền con/địa chỉ lồng", () => {
    const env = { ...PROD, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn,@noi-bo.vn" };
    for (const e of ["xchu@satarobo.vn", "chu@satarobo.vn.evil.com", "chu@satarobo.vnx", "a@sub.noi-bo.vn", "a@evil-noi-bo.vn", "a@noi-bo.vn.evil.com", "x@y@noi-bo.vn"]) {
      expect(kiemTraDuocGui(e, env).ok, e).toBe(false);
    }
  });
  it("mục «@» trơn (rỗng miền) không khớp gì", () => {
    expect(kiemTraDuocGui("a@x.vn", { ...PROD, GGD_EMAIL_ALLOWLIST: "@" }).ok).toBe(false);
  });
});

describe("[DISC-CHO-DM-*] W15 D-2 (Owner 06/12): cổng thư DISC MỚI — cờ DISC_EMAIL_SEND_ENABLED + allowlist ĐỊA CHỈ CỤ THỂ", () => {
  const BAT = { ...PROD, DISC_EMAIL_SEND_ENABLED: "true" };
  it.each([undefined, "", "false", "TRUE", "1"])("[DM-01] cờ = %j ⇒ KHÔNG gửi (CHUA_CAU_HINH_GUI) dù khoá + allowlist chứa đúng địa chỉ", (v) => {
    const env: Record<string, string | undefined> = { ...PROD, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn" };
    if (v !== undefined) env.DISC_EMAIL_SEND_ENABLED = v;
    expect(kiemTraDuocGuiDiscMoi("chu@satarobo.vn", env)).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
    expect(kiemTraDuocGui("chu@satarobo.vn", env)).toEqual({ ok: true }); // đối chứng: cổng chung (E02/E03) không đổi
  });
  it("[DM-02] cờ bật + allowlist vắng/rỗng ⇒ KHÔNG gửi; cờ bật + thiếu khoá nhà cung cấp ⇒ KHÔNG gửi", () => {
    expect(kiemTraDuocGuiDiscMoi("chu@satarobo.vn", BAT)).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
    expect(kiemTraDuocGuiDiscMoi("chu@satarobo.vn", { ...BAT, GGD_EMAIL_ALLOWLIST: " ; " })).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
    expect(kiemTraDuocGuiDiscMoi("chu@satarobo.vn", { ...BAT, RESEND_API_KEY: "", GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn" })).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH_GUI" });
  });
  it("[DM-03] cờ bật + allowlist cụ thể ⇒ CHỈ địa chỉ trong danh sách (không phân biệt hoa thường)", () => {
    const env = { ...BAT, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn, ke.toan@satarobo.vn" };
    expect(kiemTraDuocGuiDiscMoi("chu@satarobo.vn", env)).toEqual({ ok: true });
    expect(kiemTraDuocGuiDiscMoi("KE.TOAN@Satarobo.VN", env)).toEqual({ ok: true });
    expect(kiemTraDuocGuiDiscMoi("nguoi.la@satarobo.vn", env)).toEqual({ ok: false, lyDo: "NGOAI_DANH_SACH" });
  });
  it.each(["*", "*@*", "*@satarobo.vn", "@satarobo.vn", "@*", "chu@*"])("[DM-04] mục đại diện / theo miền %j KHÔNG được tính cho thư DISC MỚI", (muc) => {
    expect(kiemTraDuocGuiDiscMoi("chu@satarobo.vn", { ...BAT, GGD_EMAIL_ALLOWLIST: muc }).ok).toBe(false);
    // trộn với một địa chỉ cụ thể: chỉ địa chỉ đó đi, phần còn lại của miền thì không
    const tron = { ...BAT, GGD_EMAIL_ALLOWLIST: `${muc},duyet@satarobo.vn` };
    expect(kiemTraDuocGuiDiscMoi("duyet@satarobo.vn", tron)).toEqual({ ok: true });
    expect(kiemTraDuocGuiDiscMoi("chu@satarobo.vn", tron).ok).toBe(false);
  });
  it("[DM-05] cờ Góc gia đình V2 không ảnh hưởng", () => {
    const env = { ...BAT, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn" };
    for (const v2 of [undefined, "true", "false"]) expect(kiemTraDuocGuiDiscMoi("chu@satarobo.vn", { ...env, GOC_GIA_DINH_V2_ENABLED: v2 })).toEqual({ ok: true });
    expect(kiemTraDuocGuiDiscMoi("chu@satarobo.vn", { ...env, DISC_EMAIL_SEND_ENABLED: "", GOC_GIA_DINH_V2_ENABLED: "true" }).ok).toBe(false);
  });
  it("[DM-06] lớp thứ hai: bị chặn ⇒ KHÔNG gọi cổng gửi thật (không chạm nhà cung cấp, không EmailLog); cho phép ⇒ chuyển nguyên", async () => {
    const gui = vi.fn(async () => ({ ok: true as const }));
    const e = { to: "chu@satarobo.vn", mau: { tieuDe: "t", text: "x", html: "x" }, mauLog: { tieuDe: "t", text: "x", html: "x" }, context: { type: "DISC_PROFILE_LINK", id: "s1" }, idempotencyKey: "k" };
    expect(await chiGuiKhiChoPhepDiscMoi(gui as never, { ...PROD, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn" })(e as never)).toEqual({ ok: false, lyDo: "CHUA_CAU_HINH" });
    expect(gui).not.toHaveBeenCalled();
    expect(await chiGuiKhiChoPhepDiscMoi(gui as never, { ...BAT, GGD_EMAIL_ALLOWLIST: "chu@satarobo.vn" })(e as never)).toEqual({ ok: true });
    expect(gui).toHaveBeenCalledTimes(1);
  });
});
