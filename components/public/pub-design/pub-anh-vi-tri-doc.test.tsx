// @vitest-environment node
// D2 — PubRoot đọc ảnh THEO VỊ TRÍ (bản chạy; nháp chỉ khi Draft Mode + vé). Dòng hỏng bị bỏ, trang không sập.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  draft: false,
  cookieVe: undefined as string | undefined,
  dong: [] as { pageKey: string; contentKey: string; contentValue: string }[],
  hong: false,
}));
const NG = vi.hoisted(() => ({ uid: "nguoiphat01", tv: 0 }));

vi.mock("next/headers", () => ({
  draftMode: async () => ({ isEnabled: m.draft, enable: vi.fn(), disable: vi.fn() }),
  cookies: async () => ({ get: (n: string) => (n === "pub_anh_xt" && m.cookieVe ? { value: m.cookieVe } : undefined) }),
}));
vi.mock("@/lib/db", () => ({
  db: {
    sitePageContent: {
      findMany: async ({ where }: { where: { pageKey: string } }) => {
        if (m.hong && where.pageKey.startsWith("pub-anh-vt")) throw new Error("DB sập");
        return m.dong.filter((d) => d.pageKey === where.pageKey);
      },
    },
    // Người phát vé còn sống (hàm kiểm THẬT `checkSessionLiveness` đọc dòng này).
    user: { findUnique: async () => ({ isActive: true, tokenVersion: NG.tv, deletedAt: null }) },
  },
}));
// Kiểm người phát vé dùng `checkSessionLiveness` THẬT (chỉ đọc db.user giả); `@/lib/auth` (next-auth) không nạp được trong vitest.
vi.mock("@/lib/auth", () => ({ auth: async () => null }));
vi.mock("@/lib/security/signing-key", () => ({ getSigningSecret: () => "k".repeat(40) }));
vi.mock("react", async (goc) => {
  const r = await goc<typeof import("react")>();
  return { ...r, cache: <T,>(f: T) => f };
});

import { PubRoot } from "@/components/public/pub-root";
import { PubAnh } from "./pub-anh";
import { taoVe } from "@/lib/pub-anh/nhap-thuan";

const MA = "ae64602080af6eeebb18341c8404c4e4";
const CS1 = "lien-he/co-so/anh/cs1";
const CS2 = "lien-he/co-so/anh/cs2";
const U_MA = "https://cdn.satarobo.vn/uploads/images/ma.webp";
const U_CS1 = "https://cdn.satarobo.vn/uploads/images/cs1.webp";
const U_NHAP2 = "https://cdn.satarobo.vn/uploads/images/nhap-cs2.webp";
const g = (url: string) => JSON.stringify({ url, w: 726, h: 682 });

async function veTrang() {
  const html = renderToStaticMarkup(
    await PubRoot({
      children: (
        <>
          <PubAnh id={MA} vt={CS1} alt="" sizes="100vw" />
          <PubAnh id={MA} vt={CS2} alt="" sizes="100vw" />
        </>
      ),
      fx: false,
    }),
  );
  const img = [...html.matchAll(/<img[^>]*>/g)].map((x) => x[0]);
  return img.map((t) => decodeURIComponent(t));
}

beforeEach(() => {
  m.draft = false;
  m.cookieVe = undefined;
  m.hong = false;
  m.dong = [
    { pageKey: "pub-anh", contentKey: MA, contentValue: g(U_MA) },
    { pageKey: "pub-anh-vt", contentKey: CS1, contentValue: g(U_CS1) },
    { pageKey: "pub-anh-vt", contentKey: "Sai/Dang", contentValue: g(U_CS1) }, // khoá sai dạng ⇒ bỏ
    { pageKey: "pub-anh-vt", contentKey: CS2, contentValue: g("https://evil.example/x.webp") }, // host lạ ⇒ bỏ
    { pageKey: "pub-anh-vt-nhap", contentKey: CS2, contentValue: g(U_NHAP2) },
    { pageKey: "pub-anh-vt-nhap", contentKey: CS1, contentValue: JSON.stringify({ macDinh: true }) },
  ];
});

describe("[PAV-R] PubRoot + ảnh theo vị trí", () => {
  it("[PAV-R1] khách thường: cs1 = ảnh riêng; cs2 (dòng hỏng bị bỏ) = ảnh theo mã; KHÔNG thấy nháp", async () => {
    const [cs1, cs2] = await veTrang();
    expect(cs1).toContain(U_CS1);
    expect(cs2).toContain(U_MA);
    expect(cs2).not.toContain(U_NHAP2);
    expect(cs2).not.toContain("evil.example");
  });
  it("[PAV-R2] Draft Mode + vé hợp lệ ⇒ trộn nháp vị trí: cs2 thấy nháp riêng; cs1 nháp «theo ảnh chung» ⇒ về ảnh theo mã", async () => {
    m.draft = true;
    m.cookieVe = taoVe("k".repeat(40), Date.now(), NG);
    const [cs1, cs2] = await veTrang();
    expect(cs1).toContain(U_MA);
    expect(cs2).toContain(U_NHAP2);
  });
  it("[PAV-R3] đọc bảng vị trí lỗi ⇒ trang KHÔNG sập, mọi vị trí theo ảnh mã", async () => {
    m.hong = true;
    const [cs1, cs2] = await veTrang();
    expect(cs1).toContain(U_MA);
    expect(cs2).toContain(U_MA);
  });
});
