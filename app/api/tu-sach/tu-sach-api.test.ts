// @vitest-environment node
/**
 * [TS-API-*] Hai route của Tủ sách (kho R2, thẻ mở khoá, giới hạn tần suất được giả).
 *   [TS-API-01] /tai: ĐÃ GỠ (HF4 02/12) ⇒ mọi yêu cầu 404 rỗng, không chạm thẻ/kho
 *   [TS-API-02] /trang: cờ tắt / sai số / quá số trang / kho chưa cấu hình ⇒ 404; hợp lệ ⇒ 302 tới ảnh CÔNG KHAI ở R2 (đọc miễn phí, không cần thẻ)
 *   [TS-API-02c] HF5 §5: trang KHOÁ + công tắc bật ⇒ stream từ bucket RIÊNG (200, không Location); đọc trọn sách (Owner 18/12/2026) ⇒ chưa mở khoá vẫn đọc; bucket riêng thiếu ⇒ 503; công tắc tắt ⇒ như cũ
 *   [TS-API-03] trang tải kèm cờ động: file page.tsx của Tủ sách phải `force-dynamic` (bài học /kich-hoat 08/11/2026)
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rateLimit: vi.fn(),
  daMoKhoa: vi.fn(),
  daCauHinh: vi.fn(),
  tonTai: vi.fn(),
  ky: vi.fn(),
  r2DaCauHinh: vi.fn(),
  docAnhTrangKhoa: vi.fn(),
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/cong-thong-tin/doc-the", () => ({ daMoKhoa: m.daMoKhoa }));
vi.mock("@/lib/tu-sach/kho-r2", () => ({ khoTepR2: { daCauHinh: m.daCauHinh, tonTai: m.tonTai, kyLinkTai: m.ky }, docAnhTrangKhoa: m.docAnhTrangKhoa }));
vi.mock("@/lib/storage/r2-client", () => ({ r2DaCauHinh: m.r2DaCauHinh, getPublicUrl: (k: string) => `https://cdn.example/${k}` }));

import { GET as TAI } from "./tai/[so]/route";
import { GET as TRANG } from "./trang/[so]/[n]/route";
import { DOC_TRON_SACH, EBOOKS, soTrangDocThu } from "@/lib/tu-sach/ebook";

const env0 = { ...process.env };
const ctxTrang = (so: string, n: string) => ({ params: Promise.resolve({ so, n }) });
const req = (u = "http://localhost/x") => new Request(u);

beforeEach(() => {
  process.env.TU_SACH_ENABLED = "true";
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.daMoKhoa.mockReset().mockResolvedValue(true);
  m.daCauHinh.mockReset().mockReturnValue(true);
  m.tonTai.mockReset().mockResolvedValue(true);
  m.ky.mockReset().mockResolvedValue("https://r2.example/sach.pdf?sig=abc");
  m.r2DaCauHinh.mockReset().mockReturnValue(true);
  m.docAnhTrangKhoa.mockReset().mockResolvedValue({ ok: true, body: new Blob([new Uint8Array([82, 73, 70, 70])]).stream(), doDai: 4 });
  delete process.env.TU_SACH_TRANG_KHOA_RIENG;
});
afterEach(() => {
  process.env = { ...env0 };
});

describe("[TS-API-01] /api/tu-sach/tai/<so> — ĐÃ GỠ (HF4): không còn tải trực tiếp ebook Sata Robo trên Public Site", () => {
  it.each([["1", true], ["7", true], ["abc", false], ["99", true]])("so=%s, thẻ mở khoá=%s ⇒ 404 rỗng đồng nhất, không đọc thẻ/không chạm kho/không ký", async (so, the) => {
    m.daMoKhoa.mockResolvedValue(the);
    const r = await TAI();
    expect(r.status).toBe(404);
    expect(await r.text()).toBe("");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(m.daMoKhoa).not.toHaveBeenCalled();
    expect(m.tonTai).not.toHaveBeenCalled();
    expect(m.ky).not.toHaveBeenCalled();
    expect(m.rateLimit).not.toHaveBeenCalled();
    expect(so).toBeTruthy();
  });
  it("mã route không còn ký link tải", () => {
    const ma = readFileSync(resolve(process.cwd(), "app/api/tu-sach/tai/[so]/route.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(ma).not.toMatch(/xinLinkTai|khoTepR2|daMoKhoa|kyLinkTai/);
  });
});

describe("[TS-API-02b] đọc TRỌN sách (Owner 18/12/2026): trang ngoài phần 1/4 đầu KHÔNG còn đòi thẻ mở khoá", () => {
  const e = EBOOKS.find((x) => x.so === 2)!;
  const g = soTrangDocThu(e.soTrang);
  it("hằng DOC_TRON_SACH bật", () => {
    expect(DOC_TRON_SACH).toBe(true);
  });
  it("trang CUỐI của phần 1/4 đầu: 302 (đệm công khai); trang kế tiếp: CHƯA mở khoá vẫn đọc được (302 private), KHÔNG hỏi thẻ", async () => {
    m.daMoKhoa.mockResolvedValue(false);
    const trong = await TRANG(req(), ctxTrang("2", String(g)));
    expect(trong.status).toBe(302);
    expect(trong.headers.get("cache-control")).toMatch(/public/);
    const ngoai = await TRANG(req(), ctxTrang("2", String(g + 1)));
    expect(ngoai.status).toBe(302);
    expect(ngoai.headers.get("cache-control")).toMatch(/private/);
    expect(m.daMoKhoa).not.toHaveBeenCalled();
  });
  it("đã mở khoá: đọc hết, nhưng đệm RIÊNG (private) cho phần ngoài đọc thử", async () => {
    m.daMoKhoa.mockResolvedValue(true);
    const r = await TRANG(req(), ctxTrang("2", String(e.soTrang)));
    expect(r.status).toBe(302);
    expect(r.headers.get("cache-control")).toMatch(/private/);
    expect(r.headers.get("cache-control")).not.toMatch(/public/);
  });
});

describe("[TS-API-02] /api/tu-sach/trang/<so>/<n>", () => {
  it("hợp lệ ⇒ 302 tới ảnh công khai; KHÔNG cần thẻ mở khoá", async () => {
    m.daMoKhoa.mockResolvedValue(false);
    const r = await TRANG(req(), ctxTrang("2", "5"));
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("https://cdn.example/tu-sach/ebook/2/p5.webp");
    expect(m.daMoKhoa).not.toHaveBeenCalled();
  });
  it.each([
    ["cờ tắt", () => delete process.env.TU_SACH_ENABLED, "2", "1"],
    ["số sách lạ", () => undefined, "99", "1"],
    ["trang 0", () => undefined, "2", "0"],
    ["quá số trang", () => undefined, "2", "999"],
    ["không phải số", () => undefined, "../2", "1"],
    ["kho chưa cấu hình", () => m.r2DaCauHinh.mockReturnValue(false), "2", "1"],
  ])("%s ⇒ 404", async (_ten, chuanBi, so, n) => {
    chuanBi();
    expect((await TRANG(req(), ctxTrang(so, n))).status).toBe(404);
  });
});

describe("[TS-API-02c] HF5 §5 — trang KHOÁ đọc qua proxy từ bucket RIÊNG khi công tắc bật", () => {
  const e = EBOOKS.find((x) => x.so === 2)!;
  const g = soTrangDocThu(e.soTrang);
  beforeEach(() => {
    process.env.TU_SACH_TRANG_KHOA_RIENG = "true";
  });
  it("đã mở khoá ⇒ 200 stream ảnh webp, KHÔNG Location, đệm private (không s-maxage), đọc đúng khoá của trang", async () => {
    const r = await TRANG(req(), ctxTrang("2", String(g + 1)));
    expect(r.status).toBe(200);
    expect(r.headers.get("location")).toBeNull();
    expect(r.headers.get("content-type")).toBe("image/webp");
    expect(r.headers.get("cache-control")).toMatch(/^private/);
    expect(r.headers.get("cache-control")).not.toMatch(/public|s-maxage/);
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(new Uint8Array([82, 73, 70, 70]));
    expect(m.docAnhTrangKhoa).toHaveBeenCalledWith(`tu-sach-khoa/ebook/2/p${g + 1}.webp`);
  });
  it("CHƯA mở khoá ⇒ vẫn 200 stream từ bucket riêng (đọc trọn sách), KHÔNG Location, KHÔNG hỏi thẻ", async () => {
    m.daMoKhoa.mockResolvedValue(false);
    const r = await TRANG(req(), ctxTrang("2", String(e.soTrang)));
    expect(r.status).toBe(200);
    expect(r.headers.get("location")).toBeNull();
    expect(m.docAnhTrangKhoa).toHaveBeenCalledWith(`tu-sach-khoa/ebook/2/p${e.soTrang}.webp`);
    expect(m.daMoKhoa).not.toHaveBeenCalled();
  });
  it("trang ĐỌC THỬ vẫn 302 công khai (không qua proxy, không đòi thẻ)", async () => {
    m.daMoKhoa.mockResolvedValue(false);
    const r = await TRANG(req(), ctxTrang("2", String(g)));
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe(`https://cdn.example/tu-sach/ebook/2/p${g}.webp`);
    expect(m.docAnhTrangKhoa).not.toHaveBeenCalled();
    expect(m.daMoKhoa).not.toHaveBeenCalled();
  });
  it.each([
    ["bucket riêng thiếu/sai", { ok: false, loai: "CHUA_CAU_HINH" }, 503],
    ["ảnh chưa chép sang bucket riêng", { ok: false, loai: "KHONG_CO" }, 404],
  ] as const)("%s ⇒ mã lỗi no-store, KHÔNG lùi về URL công khai", async (_ten, kq, ma) => {
    m.docAnhTrangKhoa.mockResolvedValue(kq);
    const r = await TRANG(req(), ctxTrang("2", String(g + 1)));
    expect(r.status).toBe(ma);
    expect(r.headers.get("location")).toBeNull();
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
  it("kho ném lỗi ⇒ 503, không Location", async () => {
    m.docAnhTrangKhoa.mockRejectedValue(new Error("R2 sập"));
    const r = await TRANG(req(), ctxTrang("2", String(g + 1)));
    expect(r.status).toBe(503);
    expect(r.headers.get("location")).toBeNull();
  });
  it("công tắc TẮT (mặc định) ⇒ hành vi cũ: 302 private, không chạm proxy", async () => {
    delete process.env.TU_SACH_TRANG_KHOA_RIENG;
    const r = await TRANG(req(), ctxTrang("2", String(g + 1)));
    expect(r.status).toBe(302);
    expect(m.docAnhTrangKhoa).not.toHaveBeenCalled();
  });
});

describe("[TS-API-03] trang phải động", () => {
  it("app/(public)/tu-sach/page.tsx export dynamic = force-dynamic", () => {
    const ma = readFileSync(resolve(process.cwd(), "app/(public)/tu-sach/page.tsx"), "utf8");
    expect(ma).toMatch(/export const dynamic = "force-dynamic"/);
    expect(ma).toMatch(/isTuSachEnabled\(\)\) notFound\(\)/);
  });
});
