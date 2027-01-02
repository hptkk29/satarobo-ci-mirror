/**
 * ĐĂNG NHẬP POST THUẦN (`/api/dang-nhap`) — sự cố iPhone 29/11/2026: JavaScript không khởi động, biểu mẫu phải vẫn gửi được.
 * Ranh giới của test: `signIn` (Auth.js) được giả lập — việc nó xác thực thật + đếm lượt do `dang-nhap-dem-luot.test.ts` và E2E gánh.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signIn = vi.fn();
vi.mock("@/lib/auth", () => ({ signIn: (...a: unknown[]) => signIn(...a) }));
const hen = vi.fn();
vi.mock("@/lib/goc-gia-dinh/server/su-kien-may-chu", () => ({ henGhiSuKien: (...a: unknown[]) => hen(...a) }));
const rateLimit = vi.fn();
vi.mock("@/lib/rate-limit", () => ({ rateLimit: (...a: unknown[]) => rateLimit(...a) }));

import { GET, POST } from "./route";

const MAT_KHAU = "matkhau-bi-mat-123";
const DINH_DANH = "ph@satarobo.vn";

function yeuCau(
  opts: {
    form?: Record<string, string>;
    headers?: Record<string, string>;
    body?: string;
  } = {},
) {
  const form = { identifier: DINH_DANH, password: MAT_KHAU, ...opts.form };
  return new Request("https://hocvien.satarobo.vn/api/dang-nhap", {
    method: "POST",
    headers: {
      host: "hocvien.satarobo.vn",
      origin: "https://hocvien.satarobo.vn",
      "content-type": "application/x-www-form-urlencoded",
      ...opts.headers,
    },
    body: opts.body ?? new URLSearchParams(form).toString(),
  });
}

function loiAuth(type: string, code?: string) {
  return Object.assign(new Error("auth"), { type, code });
}

async function chay(r: Request) {
  const res = await POST(r);
  return { status: res.status, location: res.headers.get("location") ?? "" };
}

beforeEach(() => {
  signIn.mockReset();
  hen.mockReset();
  rateLimit.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("thành công", () => {
  it("[DNH-01] đúng thông tin ⇒ 303 về đích đã làm sạch (Location TƯƠNG ĐỐI), gọi signIn dùng chung", async () => {
    signIn.mockResolvedValue("https://hocvien.satarobo.vn/portal/lich");
    const r = await chay(yeuCau({ form: { callbackUrl: "/portal/lich" } }));
    expect(r).toEqual({ status: 303, location: "/portal/lich" });
    expect(signIn).toHaveBeenCalledWith("credentials", {
      identifier: DINH_DANH,
      password: MAT_KHAU,
      coChonGhiNho: "",
      ghiNho: "",
      redirect: false,
      redirectTo: "/portal/lich",
    });
  });

  it("[DNH-GN] «Ghi nhớ đăng nhập»: chỉ chuyển nguyên chữ \"1\" của hai cờ; giá trị lạ ⇒ rỗng (authorize quyết phiên tạm)", async () => {
    signIn.mockResolvedValue("https://hocvien.satarobo.vn/portal");
    for (const [form, ky] of [
      [{ coChonGhiNho: "1" }, { coChonGhiNho: "1", ghiNho: "" }],
      [{ coChonGhiNho: "1", ghiNho: "1" }, { coChonGhiNho: "1", ghiNho: "1" }],
      [{ coChonGhiNho: "yes", ghiNho: "on" }, { coChonGhiNho: "", ghiNho: "" }],
    ] as const) {
      signIn.mockClear();
      await chay(yeuCau({ form }));
      expect(signIn).toHaveBeenCalledWith("credentials", expect.objectContaining(ky));
    }
  });

  it("[DNH-02] không khai đích ⇒ /dashboard (proxy đưa tiếp về đúng khu theo vai)", async () => {
    signIn.mockResolvedValue("");
    expect((await chay(yeuCau())).location).toBe("/dashboard");
  });

  it("[DNH-03] đích có chữ ngoài Latin-1 ⇒ percent-encode, header không ném lỗi, vẫn 303", async () => {
    signIn.mockResolvedValue("");
    const r = await chay(yeuCau({ form: { callbackUrl: "/portal/bài-tập?lớp=Đà Nẵng" } }));
    expect(r.status).toBe(303);
    expect(r.location).toMatch(/^\/portal\/b%C3%A0i-t%E1%BA%ADp\?l%E1%BB%9Bp=%C4%90/);
    expect(r.location).toMatch(/^[\x21-\x7e]+$/);
  });
});

describe("kết thúc luôn là 303, Location tương đối, không mang bí mật", () => {
  const CAC_CA: Array<[string, () => Request, () => void]> = [
    ["thành công", () => yeuCau(), () => signIn.mockResolvedValue("")],
    ["sai thông tin", () => yeuCau(), () => signIn.mockRejectedValue(loiAuth("CredentialsSignin", "credentials"))],
    ["quá nhiều lần", () => yeuCau(), () => signIn.mockRejectedValue(loiAuth("CredentialsSignin", "qua-nhieu-lan"))],
    ["lỗi hệ thống", () => yeuCau(), () => signIn.mockRejectedValue(new Error(`db down ${MAT_KHAU}`))],
    ["sai dạng", () => yeuCau({ form: { password: "ngan" } }), () => {}],
    ["sai nguồn", () => yeuCau({ headers: { origin: "https://ke-xau.test" } }), () => {}],
    ["không phải biểu mẫu", () => yeuCau({ headers: { "content-type": "application/json" }, body: "{}" }), () => {}],
  ];
  for (const [ten, tao, chuanBi] of CAC_CA) {
    it(`[DNH-04] ${ten} ⇒ 303 (không 307/308), Location bắt đầu bằng đúng một "/", không mật khẩu/định danh`, async () => {
      chuanBi();
      const r = await chay(tao());
      expect(r.status).toBe(303);
      expect(r.location).toMatch(/^\/(?!\/)/);
      expect(r.location).not.toContain(MAT_KHAU);
      expect(r.location).not.toContain("satarobo.vn");
      expect(r.location).not.toContain(encodeURIComponent(DINH_DANH));
    });
  }
});

describe("mã lỗi", () => {
  it("[DNH-05] sai thông tin ⇒ ?loi=thong-tin, giữ đích, KHÔNG log (lỗi bình thường)", async () => {
    signIn.mockRejectedValue(loiAuth("CredentialsSignin", "credentials"));
    const r = await chay(yeuCau({ form: { callbackUrl: "/portal" } }));
    expect(r.location).toBe("/login?loi=thong-tin&callbackUrl=%2Fportal");
    expect(console.error).not.toHaveBeenCalled();
  });

  it("[DNH-06] bị giới hạn lượt ⇒ ?loi=qua-nhieu-lan (lớp con CredentialsSignin, code riêng)", async () => {
    signIn.mockRejectedValue(loiAuth("CredentialsSignin", "qua-nhieu-lan"));
    expect((await chay(yeuCau())).location).toBe("/login?loi=qua-nhieu-lan");
  });

  it("[DNH-07] lỗi hệ thống ⇒ ?loi=he-thong; log chỉ có LOẠI lỗi, không có mật khẩu", async () => {
    signIn.mockRejectedValue(new Error(`db down ${MAT_KHAU} ${DINH_DANH}`));
    expect((await chay(yeuCau())).location).toBe("/login?loi=he-thong");
    const log = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(log).not.toContain(MAT_KHAU);
    expect(log).not.toContain(DINH_DANH);
  });

  it("[DNH-08] dữ liệu sai dạng ⇒ ?loi=dinh-dang và KHÔNG gọi signIn", async () => {
    expect((await chay(yeuCau({ form: { password: "ngan" } }))).location).toBe("/login?loi=dinh-dang");
    expect((await chay(yeuCau({ form: { identifier: "khong-phai-email" } }))).location).toBe("/login?loi=dinh-dang");
    expect(signIn).not.toHaveBeenCalled();
  });

  it("[DNH-09] không phải biểu mẫu / quá lớn ⇒ ?loi=dinh-dang, không gọi signIn", async () => {
    const r1 = await chay(yeuCau({ headers: { "content-type": "application/json" }, body: "{}" }));
    const r2 = await chay(yeuCau({ headers: { "content-length": "999999" } }));
    expect(r1.location).toBe("/login?loi=dinh-dang");
    expect(r2.location).toBe("/login?loi=dinh-dang");
    expect(signIn).not.toHaveBeenCalled();
  });
});

describe("trần BYTE THẬT của thân biểu mẫu", () => {
  const URL_DN = "https://hocvien.satarobo.vn/api/dang-nhap";
  const HEADERS = {
    host: "hocvien.satarobo.vn",
    origin: "https://hocvien.satarobo.vn",
    "content-type": "application/x-www-form-urlencoded",
  };

  it("[DNH-18] thân 9KB KHÔNG khai Content-Length (chunked/giấu) ⇒ ?loi=dinh-dang, KHÔNG gọi signIn", async () => {
    const lon = new URLSearchParams({ identifier: DINH_DANH, password: "a".repeat(9 * 1024) }).toString();
    const r = new Request(URL_DN, { method: "POST", headers: HEADERS, body: lon });
    expect(r.headers.get("content-length")).toBeNull();
    expect((await chay(r)).location).toBe("/login?loi=dinh-dang");
    expect(signIn).not.toHaveBeenCalled();
  });

  it("[DNH-19] Content-Length khai NHỎ nhưng thân thật lớn ⇒ vẫn chặn theo byte thật, và dừng đọc sớm (không nạp hết luồng)", async () => {
    let daDay = 0;
    const luong = new ReadableStream<Uint8Array>({
      pull(c) {
        if (daDay >= 200) return c.close();
        daDay += 1;
        c.enqueue(new TextEncoder().encode("p=" + "a".repeat(1024) + "&"));
      },
    });
    const r = new Request(URL_DN, {
      method: "POST",
      headers: { ...HEADERS, "content-length": "10" },
      body: luong,
      duplex: "half",
    } as RequestInit & { duplex: "half" });
    expect((await chay(r)).location).toBe("/login?loi=dinh-dang");
    expect(signIn).not.toHaveBeenCalled();
    expect(daDay).toBeLessThan(50); // trần 8KB ≈ 8 mảnh 1KB; còn dư để luồng đệm trước
  });

  it("[DNH-20] thân vừa dưới trần vẫn đăng nhập được (đối chứng dương); multipart ⇒ dinh-dang", async () => {
    signIn.mockResolvedValue("");
    const vua = new URLSearchParams({ identifier: DINH_DANH, password: "a".repeat(7 * 1024) }).toString();
    expect((await chay(new Request(URL_DN, { method: "POST", headers: HEADERS, body: vua }))).location).toBe("/dashboard");
    expect(signIn).toHaveBeenCalledTimes(1);
    const multipart = new Request(URL_DN, {
      method: "POST",
      headers: { ...HEADERS, "content-type": "multipart/form-data; boundary=x" },
      body: "--x--",
    });
    expect((await chay(multipart)).location).toBe("/login?loi=dinh-dang");
    expect(signIn).toHaveBeenCalledTimes(1);
  });
});

describe("signIn KHÔNG ném nhưng trả kết quả thất bại ⇒ Location LỖI, không bao giờ Location thành công", () => {
  const CA: Array<[string, unknown, string]> = [
    ["URL lỗi CredentialsSignin", "https://hocvien.satarobo.vn/login?error=CredentialsSignin&code=credentials", "/login?loi=thong-tin&callbackUrl=%2Fportal"],
    ["URL lỗi + code qua-nhieu-lan", "/login?error=CredentialsSignin&code=qua-nhieu-lan", "/login?loi=qua-nhieu-lan&callbackUrl=%2Fportal"],
    ["URL lỗi cấu hình", "https://hocvien.satarobo.vn/api/auth/error?error=Configuration", "/login?loi=he-thong&callbackUrl=%2Fportal"],
    ["tham số error rỗng", "/login?error=", "/login?loi=he-thong&callbackUrl=%2Fportal"],
    ["không phải chuỗi (undefined)", undefined, "/login?loi=he-thong&callbackUrl=%2Fportal"],
    ["không phải chuỗi (object)", { ok: false }, "/login?loi=he-thong&callbackUrl=%2Fportal"],
    ["null", null, "/login?loi=he-thong&callbackUrl=%2Fportal"],
    ["chuỗi không đọc được thành URL", "http://[khong-hop-le", "/login?loi=he-thong&callbackUrl=%2Fportal"],
  ];
  for (const [ten, ketQua, mong] of CA) {
    it(`[DNH-21] ${ten} ⇒ ${mong}`, async () => {
      signIn.mockResolvedValue(ketQua);
      const r = await chay(yeuCau({ form: { callbackUrl: "/portal" } }));
      expect(r).toEqual({ status: 303, location: mong });
      expect(r.location).not.toBe("/portal");
    });
  }

  it("[DNH-22] đối chứng dương: kết quả là URL không có error (kể cả trỏ về trang đích) ⇒ vẫn thành công", async () => {
    for (const ok of ["https://hocvien.satarobo.vn/portal", "/portal", "/portal?tab=1", ""]) {
      signIn.mockResolvedValue(ok);
      expect((await chay(yeuCau({ form: { callbackUrl: "/portal" } }))).location, ok).toBe("/portal");
    }
  });
});

describe("chống CSRF — nguồn gửi fail-closed", () => {
  const CHAN: Array<[string, Record<string, string>]> = [
    ["Origin lạ", { origin: "https://ke-xau.test" }],
    ["Origin: null", { origin: "null" }],
    ["Sec-Fetch-Site: cross-site", { "sec-fetch-site": "cross-site" }],
    ["Origin giả tiền tố (satarobo.vn.ke-xau.test)", { origin: "https://hocvien.satarobo.vn.ke-xau.test" }],
  ];
  for (const [ten, headers] of CHAN) {
    it(`[DNH-10] ${ten} ⇒ ?loi=nguon-goc, KHÔNG gọi signIn, KHÔNG đụng giới hạn lượt`, async () => {
      expect((await chay(yeuCau({ headers }))).location).toBe("/login?loi=nguon-goc");
      expect(signIn).not.toHaveBeenCalled();
      expect(rateLimit).not.toHaveBeenCalled();
    });
  }

  it("[DNH-11] thiếu CẢ Origin lẫn Referer ⇒ từ chối (fail-closed)", async () => {
    const r = new Request("https://hocvien.satarobo.vn/api/dang-nhap", {
      method: "POST",
      headers: { host: "hocvien.satarobo.vn", "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ identifier: DINH_DANH, password: MAT_KHAU }).toString(),
    });
    expect((await chay(r)).location).toBe("/login?loi=nguon-goc");
    expect(signIn).not.toHaveBeenCalled();
  });

  it("[DNH-12] trình duyệt cũ không gửi Origin nhưng có Referer cùng nguồn ⇒ vẫn đăng nhập được", async () => {
    signIn.mockResolvedValue("");
    const r = new Request("https://hocvien.satarobo.vn/api/dang-nhap", {
      method: "POST",
      headers: {
        host: "hocvien.satarobo.vn",
        referer: "https://hocvien.satarobo.vn/login?callbackUrl=%2Fportal",
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ identifier: DINH_DANH, password: MAT_KHAU }).toString(),
    });
    expect((await chay(r)).location).toBe("/dashboard");
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it("[DNH-13] môi trường test/dev: Origin trùng Host của chính request (test.satarobo.vn, localhost) ⇒ qua", async () => {
    signIn.mockResolvedValue("");
    for (const host of ["test.satarobo.vn", "localhost:3000"]) {
      const scheme = host.startsWith("localhost") ? "http" : "https";
      const r = await chay(yeuCau({ headers: { host, origin: `${scheme}://${host}` } }));
      expect(r.location, host).toBe("/dashboard");
    }
  });

  it("[DNH-14] Origin lạ nhưng cố gài Host giống ⇒ vẫn là phép so Origin với Host thật của request (không có đường vòng nào khác)", async () => {
    // Trình duyệt không cho trang lạ đặt `Host`; ở đây chỉ chứng minh phép so là Origin==Host chứ không phải "bất kỳ giá trị nào".
    expect((await chay(yeuCau({ headers: { host: "hocvien.satarobo.vn", origin: "https://admin.satarobo.vn.ke-xau.test" } }))).location).toBe(
      "/login?loi=nguon-goc",
    );
  });
});

describe("đích sau đăng nhập không thoát khỏi site", () => {
  const XAU = [
    "https://ke-xau.test",
    "//ke-xau.test",
    "/\\ke-xau.test",
    "/\t/ke-xau.test",
    "/\n/ke-xau.test",
    "/a/..//ke-xau.test",
    "/x/../..//ke-xau.test/y",
    "http://ke-xau.test",
    "javascript:alert(1)",
    "/" + "a".repeat(5000),
  ];
  it("[DNH-15] mọi đích xấu ⇒ về /dashboard; Location không bao giờ bắt đầu bằng // hay chứa host lạ", async () => {
    signIn.mockResolvedValue("");
    for (const xau of XAU) {
      const r = await chay(yeuCau({ form: { callbackUrl: xau } }));
      expect(r.status, xau).toBe(303);
      expect(r.location, xau).toBe("/dashboard");
    }
  });
});

describe("phương thức & giới hạn lượt", () => {
  it("[DNH-16] GET ⇒ 405, Allow: POST", () => {
    const res = GET();
    expect(res.status).toBe(405);
    expect(res.headers.get("allow")).toBe("POST");
  });

  it("[DNH-17] route KHÔNG tự đếm lượt: không gọi rateLimit và không import lib/rate-limit (đếm chỉ ở authorize)", async () => {
    signIn.mockResolvedValue("");
    await chay(yeuCau());
    signIn.mockRejectedValue(loiAuth("CredentialsSignin", "credentials"));
    await chay(yeuCau());
    expect(rateLimit).not.toHaveBeenCalled();
    const nguon = readFileSync(resolve(process.cwd(), "app/api/dang-nhap/route.ts"), "utf8");
    expect(nguon).not.toMatch(/from\s+["']@\/lib\/rate-limit["']/);
    expect(nguon).not.toMatch(/\brateLimit\s*\(/);
  });
});

it("[GGD-DN] phễu: được / sai mật khẩu (ném hoặc trả url lỗi) ⇒ đúng một mốc mỗi lượt; biểu mẫu sai dạng ⇒ không mốc nào", async () => {
  signIn.mockResolvedValueOnce("https://hocvien.satarobo.vn/portal").mockRejectedValueOnce(loiAuth("CredentialsSignin")).mockResolvedValueOnce("https://hocvien.satarobo.vn/login?error=CredentialsSignin");
  for (let i = 0; i < 3; i++) await chay(yeuCau());
  await chay(yeuCau({ form: { password: "" } }));
  expect(hen.mock.calls).toEqual([["auth_success", "chung"], ["auth_failure", "chung"], ["auth_failure", "chung"]]);
});
