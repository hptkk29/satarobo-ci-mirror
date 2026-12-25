// @vitest-environment node
// Ảnh public — XEM TRƯỚC nháp (Draft Mode + vé ký) và ảnh thay ngoài CDN (Owner 04/12/2026, Task 4–5).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  draft: false,
  enable: vi.fn(),
  disable: vi.fn(),
  cookieVe: undefined as string | undefined,
  goiCookies: 0,
  dong: [] as { pageKey: string; contentKey: string; contentValue: string }[],
  // Người phát vé trong DB (hàm kiểm phiên sống THẬT đọc dòng này). null = không có user.
  nguoi: { isActive: true, tokenVersion: 0, deletedAt: null } as { isActive: boolean; tokenVersion: number; deletedAt: Date | null } | null,
  dbHong: false,
}));

vi.mock("next/headers", () => ({
  draftMode: async () => ({ isEnabled: m.draft, enable: m.enable, disable: m.disable }),
  cookies: async () => {
    m.goiCookies++;
    return { get: (n: string) => (n === "pub_anh_xt" && m.cookieVe ? { value: m.cookieVe } : undefined) };
  },
}));
vi.mock("@/lib/db", () => ({
  db: {
    sitePageContent: {
      findMany: async ({ where }: { where: { pageKey: string } }) => m.dong.filter((d) => d.pageKey === where.pageKey),
    },
    user: {
      findUnique: async () => {
        if (m.dbHong) throw new Error("db down");
        return m.nguoi;
      },
    },
  },
}));
// Kiểm người phát vé dùng `checkSessionLiveness` THẬT (chỉ đọc db.user giả); `@/lib/auth` (next-auth) không nạp được trong vitest.
vi.mock("@/lib/auth", () => ({ auth: async () => null }));
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => "k".repeat(40) }));
vi.mock("react", async (goc) => {
  const r = await goc<typeof import("react")>();
  return { ...r, cache: <T,>(f: T) => f }; // `cache` của React chỉ có nghĩa trong request RSC; test gọi nhiều lần.
});

import { PubRoot } from "@/components/public/pub-root";
import { PubAnh } from "./pub-anh";
import { PubAnhGhiDeProvider } from "./pub-anh-ghi-de";
import { taoVe } from "@/lib/pub-anh/nhap-thuan";
import { GET } from "@/app/api/pub-anh/xem-truoc/route";
import { NextRequest } from "next/server";

const ID = "659c303937fe76b0d2be11b04c59889e"; // 576×768
const NG = { uid: "nguoiphat01", tv: 0 }; // người phát vé (khớp m.nguoi mặc định)
const URL_CHAY = "https://cdn.satarobo.vn/uploads/images/chay.webp";
const URL_NHAP = "https://cdn.satarobo.vn/uploads/images/nhap.webp";

async function veTrang() {
  return renderToStaticMarkup(await PubRoot({ children: <PubAnh id={ID} alt="" sizes="100vw" />, fx: false }));
}

beforeEach(() => {
  m.draft = false;
  m.cookieVe = undefined;
  m.goiCookies = 0;
  m.nguoi = { isActive: true, tokenVersion: 0, deletedAt: null };
  m.dbHong = false;
  m.enable.mockReset();
  m.disable.mockReset();
  m.dong = [
    { pageKey: "pub-anh", contentKey: ID, contentValue: JSON.stringify({ url: URL_CHAY, w: 1200, h: 1600 }) },
    { pageKey: "pub-anh-nhap", contentKey: ID, contentValue: JSON.stringify({ url: URL_NHAP, w: 1200, h: 1600 }) },
  ];
});

describe("[PANH-XT] PubRoot: khách thường KHÔNG BAO GIỜ thấy nháp", () => {
  it("[PANH-XT01] Draft Mode tắt ⇒ ảnh bản chạy, không dải xem trước, KHÔNG gọi cookies() (giữ ISR)", async () => {
    const html = await veTrang();
    expect(html).toContain(encodeURIComponent(URL_CHAY));
    expect(html).not.toContain(encodeURIComponent(URL_NHAP));
    expect(html).not.toContain("XEM TRƯỚC");
    expect(m.goiCookies).toBe(0);
  });
  it("[PANH-XT02] Draft Mode bật nhưng thiếu vé / vé giả / vé hết hạn ⇒ vẫn bản chạy", async () => {
    m.draft = true;
    for (const ve of [undefined, "1999999999.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", taoVe("k".repeat(40), Date.now() - 31 * 60_000, NG)]) {
      m.cookieVe = ve;
      const html = await veTrang();
      expect(html).toContain(encodeURIComponent(URL_CHAY));
      expect(html).not.toContain("XEM TRƯỚC");
    }
  });
  it("[PANH-XT03] Draft Mode bật + vé hợp lệ ⇒ ảnh NHÁP + dải «Đang XEM TRƯỚC» có nút thoát", async () => {
    m.draft = true;
    m.cookieVe = taoVe("k".repeat(40), Date.now(), NG);
    const html = await veTrang();
    expect(html).toContain(encodeURIComponent(URL_NHAP));
    expect(html).toContain("XEM TRƯỚC");
    expect(html).toContain("/api/pub-anh/xem-truoc?thoat=1");
  });
  it("[PANH-XT04] vé hợp lệ nhưng NGƯỜI PHÁT bị khoá / xoá mềm / thu hồi phiên / không còn / DB lỗi ⇒ bản chạy (Owner 05/12 mục 4)", async () => {
    m.draft = true;
    m.cookieVe = taoVe("k".repeat(40), Date.now(), NG);
    const chet: [string, () => void][] = [
      ["khoá", () => (m.nguoi = { isActive: false, tokenVersion: 0, deletedAt: null })],
      ["xoá mềm", () => (m.nguoi = { isActive: true, tokenVersion: 0, deletedAt: new Date() })],
      ["thu hồi phiên", () => (m.nguoi = { isActive: true, tokenVersion: 1, deletedAt: null })],
      ["không còn user", () => (m.nguoi = null)],
      ["DB lỗi", () => (m.dbHong = true)],
    ];
    for (const [ten, lam] of chet) {
      m.nguoi = { isActive: true, tokenVersion: 0, deletedAt: null };
      m.dbHong = false;
      lam();
      const html = await veTrang();
      expect(html, ten).toContain(encodeURIComponent(URL_CHAY));
      expect(html, ten).not.toContain(encodeURIComponent(URL_NHAP));
      expect(html, ten).not.toContain("XEM TRƯỚC");
    }
  });
});

describe("[PANH-RT] route /api/pub-anh/xem-truoc", () => {
  const goi = (q: string) => GET(new NextRequest(`https://test.satarobo.vn/api/pub-anh/xem-truoc?${q}`));
  it("[PANH-RT01] vé sai ⇒ 403, KHÔNG bật Draft Mode, không đặt cookie", async () => {
    const r = await goi("ve=abc&p=/");
    expect(r.status).toBe(403);
    expect(m.enable).not.toHaveBeenCalled();
    expect(r.headers.get("set-cookie")).toBeNull();
  });
  it("[PANH-RT02] vé đúng ⇒ bật Draft Mode, cookie httpOnly hết hạn cùng vé, chuyển về đường nội bộ (đường lạ ⇒ /)", async () => {
    const ve = taoVe("k".repeat(40), Date.now(), NG);
    const r = await goi(`ve=${ve}&p=/khoa-hoc`);
    expect(m.enable).toHaveBeenCalledTimes(1);
    expect(r.status).toBe(303);
    expect(new URL(r.headers.get("location")!).pathname).toBe("/khoa-hoc");
    const ck = r.headers.get("set-cookie")!;
    expect(ck).toMatch(/pub_anh_xt=/);
    expect(ck).toMatch(/HttpOnly/i);
    expect(ck).toMatch(/Max-Age=(17\d\d|1800)/);
    const r2 = await goi(`ve=${ve}&p=//evil.com`);
    expect(new URL(r2.headers.get("location")!).host).toBe("test.satarobo.vn");
    expect(new URL(r2.headers.get("location")!).pathname).toBe("/");
  });
  it("[PANH-RT04] link phát TRƯỚC khi người phát bị khoá, đổi SAU khi khoá ⇒ 403, không bật Draft Mode, không đặt cookie", async () => {
    const ve = taoVe("k".repeat(40), Date.now(), NG);
    m.nguoi = { isActive: false, tokenVersion: 1, deletedAt: null }; // nút khoá Admin: isActive=false + tokenVersion+1
    const r = await goi(`ve=${ve}&p=/khoa-hoc`);
    expect(r.status).toBe(403);
    expect(m.enable).not.toHaveBeenCalled();
    expect(r.headers.get("set-cookie")).toBeNull();
  });
  it("[PANH-RT03] thoát ⇒ tắt Draft Mode, xoá cookie vé", async () => {
    const r = await goi("thoat=1");
    expect(m.disable).toHaveBeenCalledTimes(1);
    expect(r.headers.get("set-cookie")).toMatch(/pub_anh_xt=;/);
  });
});

describe("[PANH-CDN] ảnh thay ngoài cdn.satarobo.vn bỏ qua /_next/image (NIC-01 ghim host — KHÔNG nới)", () => {
  const ve = (url: string) =>
    renderToStaticMarkup(
      <PubAnhGhiDeProvider ghiDe={{ [ID]: { url, w: 1200, h: 1600 } }}>
        <PubAnh id={ID} alt="" sizes="100vw" />
      </PubAnhGhiDeProvider>,
    );
  it("[PANH-CDN01] TEST (r2.dev) ⇒ src trực tiếp; PROD (cdn) ⇒ qua bộ tối ưu", () => {
    const r2 = "https://pub-8fd17fc7d46d42239297603d984d041a.r2.dev/uploads/images/a.webp";
    expect(ve(r2)).toContain(`src="${r2}"`);
    expect(ve(r2)).not.toContain("/_next/image");
    expect(ve(URL_CHAY)).toContain("/_next/image?url=" + encodeURIComponent(URL_CHAY));
  });
});
