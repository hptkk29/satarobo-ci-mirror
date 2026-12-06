// @vitest-environment node
/**
 * [PHDK-PG-*] HF6 W4 — trang /kich-hoat: cờ tự đăng ký TẮT ⇒ ActivateForm không nhận `cheDo` (y như cũ, `?dang-ky=1` vô hiệu);
 * BẬT ⇒ `cheDo` theo `?dang-ky=1`. `callbackUrl` chỉ truyền khi an toàn (sanitizeCallbackUrl), không an toàn ⇒ không truyền.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({ default: () => null }));
vi.mock("next/link", () => ({ default: () => null }));
vi.mock("lucide-react", () => ({ ArrowLeft: () => null }));
vi.mock("./activate-form", () => ({ ActivateForm: function ActivateForm() { return null; } }));
vi.mock("./nhan-disc-form", () => ({ NhanDiscForm: function NhanDiscForm() { return null; } }));

const cu = { ggd: process.env.GOC_GIA_DINH_V2_ENABLED, disc: process.env.DISC_ENABLED };
afterEach(() => {
  for (const [k, v] of [["GOC_GIA_DINH_V2_ENABLED", cu.ggd], ["DISC_ENABLED", cu.disc]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

type Nut = { type?: unknown; props?: Record<string, unknown> & { children?: unknown } };
function propsForm(n: unknown): Record<string, unknown> | null {
  if (Array.isArray(n)) {
    for (const x of n) {
      const r = propsForm(x);
      if (r) return r;
    }
    return null;
  }
  if (n && typeof n === "object") {
    const e = n as Nut;
    if (typeof e.type === "function" && (e.type as { name: string }).name === "ActivateForm") return e.props ?? {};
    return propsForm(e.props?.children);
  }
  return null;
}
async function ve(sp: Record<string, string>) {
  const { default: Trang } = await import("./page");
  return propsForm(await Trang({ searchParams: Promise.resolve(sp) }));
}

describe("[PHDK-PG-01] cờ tự đăng ký", () => {
  it("TẮT ⇒ không cheDo, kể cả ?dang-ky=1", async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    expect(await ve({ "dang-ky": "1" })).not.toHaveProperty("cheDo");
    process.env.GOC_GIA_DINH_V2_ENABLED = "1"; // chỉ "true" mới bật
    expect(await ve({ "dang-ky": "1" })).not.toHaveProperty("cheDo");
  });
  it("BẬT ⇒ cheDo theo ?dang-ky=1", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    expect(await ve({ "dang-ky": "1" })).toMatchObject({ cheDo: "dang-ky" });
    expect(await ve({})).toMatchObject({ cheDo: "kich-hoat" });
    expect(await ve({ "dang-ky": "0" })).toMatchObject({ cheDo: "kich-hoat" });
  });
});

describe("[PHDK-PG-02] callbackUrl", () => {
  it("[THAP-5] cờ TẮT ⇒ bỏ qua callbackUrl kể cả an toàn (PROD y hệt cũ)", async () => {
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    expect((await ve({ callbackUrl: "/portal/qua-tang" }))?.callbackUrl).toBeUndefined();
  });
  it("cờ BẬT: an toàn ⇒ truyền nguyên; không an toàn / vắng ⇒ undefined", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    expect(await ve({ callbackUrl: "/portal/qua-tang" })).toMatchObject({ callbackUrl: "/portal/qua-tang" });
    for (const x of ["//evil.com", "https://evil.com", "/\t/evil.com", "/"]) {
      expect((await ve({ callbackUrl: x }))?.callbackUrl).toBeUndefined();
    }
    expect((await ve({}))?.callbackUrl).toBeUndefined();
  });
});
