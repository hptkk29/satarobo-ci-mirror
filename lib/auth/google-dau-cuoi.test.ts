// @vitest-environment node
/**
 * [GG-E2E] Chạy luồng Google qua `Auth()` THẬT của @auth/core với CHÍNH cấu hình của `lib/auth.ts` và PrismaAdapter thật; chỉ giả mạng Google và DB.
 * Lý do: phần nguy hiểm nằm ở thứ Auth.js làm SAU callback `signIn` (tự liên kết vào phiên đang có, tự tạo user) — test từng hàm không thấy được.
 */
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

type NguoiDung = Record<string, unknown> & { id: string; email: string | null };
type TaiKhoan = { userId: string; provider: string; providerAccountId: string; type: string };
const M = vi.hoisted(() => {
  process.env.PH_DANG_NHAP_GOOGLE_ENABLED = "true";
  process.env.AUTH_GOOGLE_ID = "client-gia";
  process.env.AUTH_GOOGLE_SECRET = "bi-mat-gia";
  return { cfg: null as Record<string, unknown> | null, users: [] as unknown[], accounts: [] as unknown[], audit: [] as unknown[], ve: undefined as string | undefined, noi: vi.fn(), capNhat: vi.fn() };
});
const users = M.users as NguoiDung[];
const accounts = M.accounts as TaiKhoan[];

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (ten: string) => (ten.endsWith(".lien-ket-google") && M.ve !== undefined ? { value: M.ve } : undefined),
    set: (ten: string) => void (ten.endsWith(".lien-ket-google") && (M.ve = undefined)),
  }),
}));
vi.mock("@/lib/auth/lien-ket-google", () => ({ hoanTatLienKet: M.noi, VE_HO_SO_DA_NOI: "/portal/ho-so?google=da-noi", VE_HO_SO_LOI: "/portal/ho-so?google=loi" }));
vi.mock("next-auth", () => ({
  CredentialsSignin: class extends Error {},
  default: (c: Record<string, unknown>) => {
    M.cfg = c;
    return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn(), unstable_update: M.capNhat };
  },
}));
vi.mock("@/lib/push/thu-hoi", () => ({ thuHoiKhiAuthSignOut: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }) }));
vi.mock("@/lib/audit/log", () => ({ logUserAudit: async (a: unknown) => void M.audit.push(a) }));
vi.mock("@/lib/db", () => {
  const us = M.users as NguoiDung[];
  const acc = M.accounts as TaiKhoan[];
  const cuaGoogle = (w: { provider: string; providerAccountId: string }) => {
    const a = acc.find((x) => x.provider === w.provider && x.providerAccountId === w.providerAccountId);
    return a ? { ...a, user: us.find((u) => u.id === a.userId) } : null;
  };
  const db = {
    account: {
      findUnique: async ({ where }: { where: { provider_providerAccountId: { provider: string; providerAccountId: string } } }) => cuaGoogle(where.provider_providerAccountId),
      create: async ({ data }: { data: TaiKhoan }) => void acc.push(data),
    },
    user: {
      findMany: async ({ where }: { where: { email: { equals: string } } }) => us.filter((u) => u.email?.toLowerCase() === where.email.equals),
      findFirst: async ({ where }: { where: { id: string } }) => us.find((u) => u.id === where.id) ?? null,
      findUnique: async ({ where }: { where: { id?: string; email?: string } }) => us.find((u) => (where.id ? u.id === where.id : u.email === where.email)) ?? null,
      update: async () => ({}),
      create: async ({ data: { accounts: a, ...d } }: { data: Record<string, unknown> & { accounts: { create: Omit<TaiKhoan, "userId"> } } }) => {
        const id = `moi-${us.length + 1}`;
        us.push({ ...nguoi(id), password: null, ...d } as NguoiDung);
        acc.push({ ...a.create, userId: id });
        return { id };
      },
    },
    userPermissionGrant: { findMany: async () => [] },
    $transaction: async (fn: (tx: unknown) => unknown) => fn(db),
  };
  return { db };
});

function nguoi(id: string, doi: Record<string, unknown> = {}): NguoiDung {
  return {
    id, name: "Lan", email: null, phone: null, password: "$2b$hash-bi-mat", role: "PARENT", roles: ["PARENT"], centerId: null, isActive: true,
    deletedAt: null, accountStatus: "ACTIVE", emailVerified: new Date(0), mustChangePassword: false, tokenVersion: 7, image: null, ...doi,
  } as NguoiDung;
}

const GOC = "https://satarobo.vn";
const SECRET = "khoa-ky-phien-chi-dung-trong-test";
type AuthFn = (r: Request, c: unknown) => Promise<Response>;
let Auth: AuthFn;
let boKiemCsrf: unknown;
let chuyenPhienSang: (p: { tu: string; sang: string }) => Promise<boolean>;
let jwtLib: { encode: (p: unknown) => Promise<string>; decode: (p: unknown) => Promise<Record<string, unknown> | null> };
let cauHinh: Record<string, unknown>;
const HO_SO = { sub: "1234567890", email: "me.lan@gmail.com", email_verified: true, name: "Nguyễn Thị Lan" };
let hoSo: Record<string, unknown> = HO_SO;
let nonce: string | undefined;

beforeAll(async () => {
  const core = join(realpathSync(join(process.cwd(), "node_modules/next-auth")), "../@auth/core");
  ({ Auth, skipCSRFCheck: boKiemCsrf } = (await import(/* @vite-ignore */ pathToFileURL(join(core, "index.js")).href)) as { Auth: AuthFn; skipCSRFCheck: unknown });
  jwtLib = (await import(/* @vite-ignore */ pathToFileURL(join(core, "jwt.js")).href)) as typeof jwtLib;
  ({ chuyenPhienSang } = await import("@/lib/auth"));
  cauHinh = { ...M.cfg, secret: SECRET, basePath: "/api/auth", trustHost: true, skipCSRFCheck: undefined, logger: { error: () => {}, warn: () => {}, debug: () => {} } };
}, 60_000);

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
beforeEach(() => {
  users.length = 0;
  accounts.length = 0;
  M.audit.length = 0;
  M.ve = undefined;
  M.noi.mockReset();
  hoSo = HO_SO;
  nonce = undefined;
  vi.stubGlobal("fetch", async (u: string | URL | Request) => {
    const url = String(u instanceof Request ? u.url : u);
    const tra = (o: unknown) => new Response(JSON.stringify(o), { headers: { "content-type": "application/json" } });
    if (url.includes("openid-configuration"))
      return tra({
        issuer: "https://accounts.google.com", authorization_endpoint: "https://accounts.google.com/o/oauth2/v2/auth", token_endpoint: "https://oauth2.googleapis.com/token",
        userinfo_endpoint: "https://openidconnect.googleapis.com/v1/userinfo", jwks_uri: "https://www.googleapis.com/oauth2/v3/certs",
        id_token_signing_alg_values_supported: ["RS256"], code_challenge_methods_supported: ["plain", "S256"],
      });
    if (url.startsWith("https://oauth2.googleapis.com/token")) {
      const s = Math.floor(Date.now() / 1000);
      const than = { iss: "https://accounts.google.com", aud: "client-gia", azp: "client-gia", iat: s, exp: s + 600, ...(nonce ? { nonce } : {}), ...hoSo };
      return tra({ access_token: "ACCESS-BI-MAT", token_type: "Bearer", expires_in: 600, id_token: `${b64({ alg: "RS256", kid: "k" })}.${b64(than)}.${Buffer.from("chu-ky").toString("base64url")}` });
    }
    throw new Error(`gọi mạng ngoài dự kiến: ${url}`);
  });
});
afterEach(() => vi.unstubAllGlobals());

const lon = (r: Response) => r.headers.getSetCookie().map((c) => c.split(";")[0]!);
const phien = (r: Response) => lon(r).filter((c) => /session-token(\.\d+)?=.+/.test(c));
const TEN_PHIEN = "__Secure-authjs.session-token";

/** Đi trọn: bấm nút → Google → callback. */
async function dangNhap(o: { cookiePhien?: string; callbackUrl?: string } = {}): Promise<Response> {
  const csrf = await Auth(new Request(`${GOC}/api/auth/csrf`), cauHinh);
  const { csrfToken } = (await csrf.clone().json()) as { csrfToken: string };
  const bd = await Auth(
    new Request(`${GOC}/api/auth/signin/google`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", cookie: lon(csrf).join("; ") },
      body: new URLSearchParams({ csrfToken, callbackUrl: o.callbackUrl ?? "/dashboard" }),
    }),
    cauHinh,
  );
  const di = new URL(bd.headers.get("location")!);
  expect(di.origin).toBe("https://accounts.google.com");
  expect(di.searchParams.get("redirect_uri")).toBe(`${GOC}/api/auth/callback/google`);
  expect(di.searchParams.get("code_challenge_method")).toBe("S256");
  const q = new URLSearchParams({ code: "ma", ...(di.searchParams.get("state") ? { state: di.searchParams.get("state")! } : {}) });
  nonce = di.searchParams.get("nonce") ?? undefined;
  // Như trình duyệt: cookie cùng tên ở phản hồi sau ĐÈ bản trước.
  const hop = new Map([...lon(csrf), ...lon(bd), ...(o.cookiePhien ? [`${TEN_PHIEN}=${o.cookiePhien}`] : [])].map((c) => [c.slice(0, c.indexOf("=")), c]));
  const cookie = [...hop.values()].join("; ");
  return Auth(new Request(`${GOC}/api/auth/callback/google?${q}`, { headers: { cookie } }), cauHinh);
}
async function docPhien(r: Response) {
  const c = phien(r);
  if (c.length === 0) return null;
  return jwtLib.decode({ token: c[0]!.slice(c[0]!.indexOf("=") + 1), secret: SECRET, salt: TEN_PHIEN });
}
const TU_CHOI = "/login?loi=google";

describe("[GG-E2E] luồng Google qua Auth.js thật", () => {
  it("[GG-E2E-01] người mới ⇒ tạo PARENT + Account, vào được; KHÔNG lưu token nào của Google; audit không mang email / sub", async () => {
    const r = await dangNhap();
    expect(r.headers.get("location")).toBe(`${GOC}/dashboard`);
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ email: "me.lan@gmail.com", role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", password: null });
    expect(accounts).toEqual([{ userId: users[0]!.id, type: "oidc", provider: "google", providerAccountId: "1234567890" }]);
    expect(JSON.stringify(M.audit)).not.toMatch(/me\.lan|1234567890|Nguyễn/);
    expect(await docPhien(r)).toMatchObject({ id: users[0]!.id, role: "PARENT" });
  });

  it("[GG-E2E-02] claim trong JWT = đúng bộ của đường mật khẩu; không có hash mật khẩu", async () => {
    users.push(nguoi("ph1", { email: "me.lan@gmail.com", phone: "84905123456" }));
    const t = (await docPhien(await dangNhap()))!;
    expect(t).toMatchObject({ id: "ph1", role: "PARENT", roles: ["PARENT"], centerId: null, grants: [], tokenVersion: 7, phone: "84905123456" });
    expect(Object.keys(t).filter((k) => !["iat", "exp", "jti", "sub", "name", "email", "picture"].includes(k)).sort()).toEqual(["centerId", "grants", "id", "phone", "role", "roles", "tokenVersion"]);
    expect(JSON.stringify(t)).not.toContain("hash-bi-mat");
    expect(accounts).toHaveLength(1);
  });

  it("[GG-E2E-03] 🔴 nhân sự trùng email ⇒ câu từ chối chung, không Account, không phiên", async () => {
    users.push(nguoi("ns", { email: "me.lan@gmail.com", role: "ADMIN", roles: ["ADMIN"] }));
    const r = await dangNhap();
    expect(r.headers.get("location")).toContain(TU_CHOI);
    expect(accounts).toEqual([]);
    expect(phien(r)).toEqual([]);
  });

  it("[GG-E2E-04] 🔴 đang có cookie phiên của NHÂN SỰ (hoặc JWT đã thu hồi) + Google lạ ⇒ KHÔNG liên kết vào tài khoản đó", async () => {
    users.push(nguoi("ns", { email: "sep@satarobo.vn", role: "ADMIN", roles: ["ADMIN"], tokenVersion: 9 }));
    const cookiePhien = await jwtLib.encode({ token: { sub: "ns", id: "ns", role: "ADMIN", tokenVersion: 1 }, secret: SECRET, salt: TEN_PHIEN });
    const r = await dangNhap({ cookiePhien });
    expect(accounts.filter((a) => a.userId === "ns")).toEqual([]);
    // Vào đúng tài khoản phụ huynh vừa tạo (cookie cũ bị bỏ qua, không phải bị coi là «đang đăng nhập»).
    expect((await docPhien(r))?.id).toBe(users.find((u) => u.id !== "ns")!.id);
  });

  it("[GG-E2E-05] 🔴 tài khoản đã liên kết nhưng bị khoá ⇒ không phiên", async () => {
    users.push(nguoi("ph1", { email: "x@y.vn", isActive: false }));
    accounts.push({ userId: "ph1", provider: "google", providerAccountId: "1234567890", type: "oidc" });
    const r = await dangNhap();
    expect(r.headers.get("location")).toContain(TU_CHOI);
    expect(phien(r)).toEqual([]);
  });

  it("[GG-E2E-06] 🔴 email chưa được Google xác minh ⇒ không tạo gì", async () => {
    hoSo = { ...HO_SO, email_verified: false };
    const r = await dangNhap();
    expect(r.headers.get("location")).toContain(TU_CHOI);
    expect([users.length, accounts.length, phien(r).length]).toEqual([0, 0, 0]);
  });

  it("[GG-E2E-07] 🔴 callbackUrl sang host lạ ⇒ vẫn về site", async () => {
    const r = await dangNhap({ callbackUrl: "https://evil.example/x" });
    expect(new URL(r.headers.get("location")!).origin).toBe(GOC);
  });

  it("[GG-E2E-08] huỷ ở Google / callback không có cookie state ⇒ về /login kèm error, không phiên, không ghi", async () => {
    const r = await Auth(new Request(`${GOC}/api/auth/callback/google?error=access_denied`), cauHinh);
    expect(new URL(r.headers.get("location")!).pathname).toBe("/login");
    expect(new URL(r.headers.get("location")!).searchParams.get("error")).toBeTruthy();
    expect([users.length, phien(r).length]).toEqual([0, 0]);
  });

  it("[GG-E2E-09] 🔴 có vé liên kết ⇒ chỉ nối hoặc từ chối: không tạo tài khoản, không cấp phiên mới, vé dùng một lần", async () => {
    for (const [noi, dich] of [[true, "da-noi"], [false, "loi"]] as const) {
      M.ve = "ve-tho";
      M.noi.mockResolvedValue(noi);
      const r = await dangNhap();
      expect(r.headers.get("location")).toContain(`/portal/ho-so?google=${dich}`);
      expect(M.noi).toHaveBeenLastCalledWith(expect.objectContaining({ sub: "1234567890" }), "ve-tho");
      expect([users.length, accounts.length, phien(r).length, M.ve]).toEqual([0, 0, 0, undefined]);
    }
  });
});

describe("[GG-CP] gộp xong đổi phiên tại chỗ, không bắt đăng nhập lại (Owner 28/12/2026)", () => {
  const kyPhien = (token: Record<string, unknown>) => jwtLib.encode({ token, secret: SECRET, salt: TEN_PHIEN });
  const PHIEN_MOI = { sub: "moi", id: "moi", role: "PARENT", roles: ["PARENT"], name: "Tên Google", email: "me.lan@gmail.com", picture: "https://anh/cu.png", tokenVersion: 0, phone: null, grants: [], centerId: null };
  let ra: Response | undefined;
  /** Như `update()` của next-auth: POST /api/auth/session bằng cookie của người gửi, bỏ kiểm CSRF vì chạy ở máy chủ. */
  const capNhatThat = (cookiePhien: string) => async (data: unknown) => {
    ra = await Auth(
      new Request(`${GOC}/api/auth/session`, { method: "POST", headers: { "content-type": "application/json", cookie: `${TEN_PHIEN}=${cookiePhien}` }, body: JSON.stringify({ data }) }),
      { ...cauHinh, skipCSRFCheck: boKiemCsrf },
    );
    return ra.clone().json();
  };
  beforeEach(() => {
    ra = undefined;
    users.push(nguoi("cu", { name: "Lan Cũ", email: "cu@x.vn", phone: "84905123456" }), nguoi("moi", { isActive: false, deletedAt: new Date(), tokenVersion: 1 }));
  });

  it("[GG-CP-01] phiên đổi sang tài khoản cũ: đúng bộ claim như đăng nhập, tokenVersion hiện hành, không sót tên / email / ảnh của tài khoản vừa khoá", async () => {
    M.capNhat.mockImplementation(capNhatThat(await kyPhien(PHIEN_MOI)));
    expect(await chuyenPhienSang({ tu: "moi", sang: "cu" })).toBe(true);
    const t = (await docPhien(ra!))!;
    expect(t).toMatchObject({ id: "cu", sub: "cu", name: "Lan Cũ", email: "cu@x.vn", role: "PARENT", tokenVersion: 7, phone: "84905123456" });
    expect(JSON.stringify(t)).not.toMatch(/moi|Tên Google|me\.lan|cu\.png|hash-bi-mat/);
  });

  it("[GG-CP-02] 🔴 cửa công khai POST /api/auth/session + CSRF hợp lệ + thân nêu tên tài khoản khác ⇒ phiên giữ nguyên chủ", async () => {
    const csrf = await Auth(new Request(`${GOC}/api/auth/csrf`), cauHinh);
    const { csrfToken } = (await csrf.clone().json()) as { csrfToken: string };
    const data = { tu: "moi", sang: "cu", id: "cu", user: { id: "cu", role: "ADMIN" }, token: { id: "cu" } };
    const r = await Auth(
      new Request(`${GOC}/api/auth/session`, { method: "POST", headers: { "content-type": "application/json", cookie: [...lon(csrf), `${TEN_PHIEN}=${await kyPhien(PHIEN_MOI)}`].join("; ") }, body: JSON.stringify({ csrfToken, data }) }),
      cauHinh,
    );
    expect(await docPhien(r)).toMatchObject({ id: "moi", role: "PARENT", tokenVersion: 0 }); // đi tới callback thật, không phải bị CSRF chặn
  });

  it("[GG-CP-03] 🔴 phiên không phải của `tu`, tài khoản đích bị khoá, hoặc đích là nhân sự ⇒ không đổi", async () => {
    users.push(nguoi("khoa", { isActive: false }), nguoi("ns", { role: "ADMIN", roles: ["ADMIN"] }));
    for (const [chu, sang] of [["nguoi-khac", "cu"], ["moi", "khoa"], ["moi", "ns"], ["moi", "khong-co"]] as const) {
      M.capNhat.mockImplementation(capNhatThat(await kyPhien({ ...PHIEN_MOI, sub: chu, id: chu })));
      expect(await chuyenPhienSang({ tu: "moi", sang }), `${chu}→${sang}`).toBe(false);
      expect((await docPhien(ra!))?.id).toBe(chu);
    }
  });

  it("[GG-CP-04] 🔴 phiên «không ghi nhớ» đã hết (mất cookie đánh dấu) ⇒ không đổi, cookie phiên bị xoá", async () => {
    M.capNhat.mockImplementation(capNhatThat(await kyPhien({ ...PHIEN_MOI, phienTam: "bam-khong-khop" })));
    expect(await chuyenPhienSang({ tu: "moi", sang: "cu" })).toBe(false);
    expect(phien(ra!)).toEqual([]);
  });

  it("[GG-CP-05] lệnh chỉ sống trong đúng lượt gọi: update sau đó không còn đổi phiên", async () => {
    const goi = capNhatThat(await kyPhien(PHIEN_MOI));
    M.capNhat.mockImplementation(goi);
    await chuyenPhienSang({ tu: "moi", sang: "cu" });
    await goi({});
    expect((await docPhien(ra!))?.id).toBe("moi");
  });
});
