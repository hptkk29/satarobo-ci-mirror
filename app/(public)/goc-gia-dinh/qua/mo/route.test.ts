// @vitest-environment node
/** [GGD-MO-*] Link mở lại quà: token, route GET, và trang quà đọc thẻ do chính link đặt (cấu hình quản trị được giả ở lớp đọc setting). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rateLimit: vi.fn(), setting: vi.fn(), cookie: "" }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: m.rateLimit }));
vi.mock("@/lib/settings/service", () => ({ getSetting: m.setting }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (n: string) => (n === "sr_qua" && m.cookie ? { value: m.cookie } : undefined) }), headers: async () => new Headers() }));
vi.mock("@/lib/goc-gia-dinh/qua/catalog", () => {
  const bo = {
    nguon: "tu-sach",
    ten: "Bộ thử",
    moTa: "x",
    phienBan: "1",
    mon: [
      { id: "a", ten: "Món A", moTa: "a", loai: "xem", quyMo: "1", bat: true },
      { id: "b", ten: "Món B", moTa: "b", loai: "in", quyMo: "1", bat: true },
    ],
  };
  const co = (n: string) => (n === "tu-sach" ? bo : null);
  return { CATALOG_QUA: { "tu-sach": bo }, boQuaDangBat: co, timMonDangBat: (n: string, id: string) => co(n)?.mon.find((x) => x.id === id) ?? null };
});

import { COOKIE_QUA, docBoQuaTrongThe, docTheQua, kyTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { HAN_LINK_MO_LAI_NGAY, docLinkMoLai, duongDanMoLai, kyLinkMoLai, linkMoLaiChoThe } from "@/lib/goc-gia-dinh/server/link-mo-lai";
import Trang from "../[nguon]/page";
import { GET } from "./route";

const KHOA = "m".repeat(48);
const T0 = new Date("2026-12-01T00:00:00.000Z");
const NGAY = 86_400_000;
const mo = (duongDan: string, headers: Record<string, string> = {}) => GET(new Request(`http://ke-xau.example${duongDan}`, { headers }));
const theCua = (r: Response) => decodeURIComponent((r.headers.get("set-cookie") ?? "").split(`${COOKIE_QUA}=`)[1]?.split(";")[0] ?? "");
const hopLe = () => duongDanMoLai({ boQua: ["tu-sach"], bayGio: new Date(), khoa: KHOA });

const env0 = { ...process.env };
beforeEach(() => {
  process.env.GOC_GIA_DINH_V2_ENABLED = "true";
  process.env.TU_SACH_ENABLED = "true";
  process.env.NEXTAUTH_SECRET = KHOA;
  m.rateLimit.mockReset().mockResolvedValue({ success: true, remaining: 1, resetAt: 0 });
  m.setting.mockReset().mockResolvedValue({});
  m.cookie = "";
});
afterEach(() => {
  process.env = { ...env0 };
});

describe("[GGD-MO-01] token", () => {
  it("chỉ chứa bộ quà + hạn; đúng hạn thì mở, quá hạn thì HET_HAN", () => {
    const t = kyLinkMoLai({ boQua: ["disc"], bayGio: T0, khoa: KHOA });
    const noi = JSON.parse(Buffer.from(t.split(".")[0]!, "base64url").toString());
    expect(Object.keys(noi).sort()).toEqual(["e", "g", "v"]);
    expect(docLinkMoLai(t, { bayGio: new Date(T0.getTime() + (HAN_LINK_MO_LAI_NGAY - 1) * NGAY), khoa: KHOA })).toEqual({ ok: true, boQua: ["disc"], het: Math.floor(T0.getTime() / 1000) + HAN_LINK_MO_LAI_NGAY * 86_400 });
    expect(docLinkMoLai(t, { bayGio: new Date(T0.getTime() + HAN_LINK_MO_LAI_NGAY * NGAY), khoa: KHOA })).toEqual({ ok: false, lyDo: "HET_HAN" });
  });
  it("sửa một ký tự / khoá khác / rác / quá dài ⇒ KHONG_HOP_LE; cookie KHÔNG dùng được làm link và ngược lại", () => {
    const t = kyLinkMoLai({ boQua: ["disc"], bayGio: T0, khoa: KHOA });
    const [p, k] = t.split(".") as [string, string];
    const sua = Buffer.from(JSON.stringify({ v: 1, g: ["disc", "tu-sach"], e: 9_999_999_999 })).toString("base64url");
    const cookie = kyTheQua({ boQua: ["disc"], bayGio: T0, khoa: KHOA });
    for (const sai of [`${sua}.${k}`, `${p}.${k.slice(0, -2)}AA`, kyLinkMoLai({ boQua: ["disc"], bayGio: T0, khoa: "z".repeat(48) }), "abc", "", "a.b.c", "x".repeat(400), cookie]) {
      expect(docLinkMoLai(sai, { bayGio: T0, khoa: KHOA })).toEqual({ ok: false, lyDo: "KHONG_HOP_LE" });
    }
    expect(docBoQuaTrongThe(t, { bayGio: T0, khoa: KHOA })).toEqual([]);
  });
});

describe("[GGD-MO-02] route", () => {
  it("hợp lệ ⇒ 303 tới đường TƯƠNG ĐỐI cố định, thẻ httpOnly đúng bộ, no-store + no-referrer + noindex; cộng dồn thẻ cũ", async () => {
    const r = await mo(`${hopLe()}&url=https://ke-xau.example&next=//ke-xau.example`, { cookie: `${COOKIE_QUA}=${kyTheQua({ boQua: ["disc"], bayGio: new Date(), khoa: KHOA })}` });
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("/goc-gia-dinh/qua/tu-sach");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("referrer-policy")).toBe("no-referrer");
    expect(r.headers.get("x-robots-tag")).toContain("noindex");
    expect((r.headers.get("set-cookie") ?? "").toLowerCase()).toContain("httponly");
    expect(docBoQuaTrongThe(theCua(r), { bayGio: new Date(), khoa: KHOA })).toEqual(["disc", "tu-sach"]);
  });
  it.each([
    ["hết hạn", () => duongDanMoLai({ boQua: ["tu-sach"], bayGio: new Date(Date.now() - (HAN_LINK_MO_LAI_NGAY + 1) * NGAY), khoa: KHOA }), "het-han"],
    ["chữ ký sai", () => `${hopLe()}x`, "khong-dung"],
    ["không có token", () => "/goc-gia-dinh/qua/mo", "khong-dung"],
    ["tính năng đang tắt", () => duongDanMoLai({ boQua: ["suc-khoe"], bayGio: new Date(), khoa: KHOA }), "tam-dong"],
  ])("%s ⇒ trang giải thích, KHÔNG thẻ", async (_t, duong, lyDo) => {
    const r = await mo(duong());
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe(`/goc-gia-dinh/qua/link-khong-dung?ly-do=${lyDo}`);
    expect(r.headers.get("set-cookie")).toBeNull();
  });
  it("quá tần suất ⇒ trang «thử lại sau», không thẻ; khoá tần suất không chứa token", async () => {
    m.rateLimit.mockResolvedValue({ success: false, remaining: 0, resetAt: 0 });
    const d = hopLe();
    const r = await mo(d);
    expect(r.headers.get("location")).toContain("thu-lai-sau");
    expect(r.headers.get("set-cookie")).toBeNull();
    expect(JSON.stringify(m.rateLimit.mock.calls)).not.toContain(d.split("t=")[1]);
  });
  it("cờ V2 tắt ⇒ 404; không lượt nào in token ra log", async () => {
    const log = [vi.spyOn(console, "log"), vi.spyOn(console, "error"), vi.spyOn(console, "warn"), vi.spyOn(console, "info")];
    const d = hopLe();
    await mo(d);
    await mo(`${d}x`);
    expect(JSON.stringify(log.flatMap((s) => s.mock.calls))).not.toContain(d.split("t=")[1]);
    log.forEach((s) => s.mockRestore());
    delete process.env.GOC_GIA_DINH_V2_ENABLED;
    expect((await mo(d)).status).toBe(404);
  });
});

describe("[GGD-MO-04] route không gia hạn (W13/F4) và không sập khi thiếu khoá", () => {
  const hanCua = (the: string) => JSON.parse(Buffer.from(the.split(".")[0]!, "base64url").toString()) as { e: number; h?: Record<string, number> };

  it("máy mới mở link còn ngắn ⇒ thẻ VÀ tuổi cookie không dài hơn link", async () => {
    const token = kyLinkMoLai({ boQua: ["tu-sach"], bayGio: new Date(), khoa: KHOA, tranHet: Math.floor(Date.now() / 1000) + 3 * 86_400 });
    const r = await mo(`/goc-gia-dinh/qua/mo?t=${token}`);
    const hanLink = (docLinkMoLai(token, { bayGio: new Date(), khoa: KHOA }) as { het: number }).het;
    expect(hanCua(theCua(r)).e).toBe(hanLink);
    const maxAge = Number(/Max-Age=(\d+)/i.exec(r.headers.get("set-cookie") ?? "")![1]);
    expect(maxAge).toBeLessThanOrEqual(3 * 86_400);
    expect(maxAge).toBeGreaterThan(3 * 86_400 - 60);
  });

  it("chuỗi qua route THẬT: thẻ do /mo đặt ⇒ link trang quà dựng từ nó giữ ĐÚNG hạn gốc", async () => {
    const han = Math.floor(Date.now() / 1000) + 20 * 86_400;
    const r = await mo(`/goc-gia-dinh/qua/mo?t=${kyLinkMoLai({ boQua: ["tu-sach"], bayGio: new Date(), khoa: KHOA, tranHet: han })}`);
    const sau = new Date(Date.now() + 5 * NGAY);
    const trongThe = docTheQua(theCua(r), { bayGio: sau, khoa: KHOA });
    expect(trongThe).toEqual([{ nguon: "tu-sach", het: han, tuLink: true }]);
    const moi = linkMoLaiChoThe("tu-sach", trongThe, { bayGio: sau, khoa: KHOA })!;
    expect(docLinkMoLai(new URL(moi.duongDan, "https://x.test").searchParams.get("t"), { bayGio: sau, khoa: KHOA })).toMatchObject({ ok: true, het: han });
    expect(moi.hanNgay).toBeLessThanOrEqual(15);
  });

  it("máy đang giữ quà sắp hết mở link bộ khác ⇒ bộ đang giữ không được làm mới", async () => {
    const cu = kyTheQua({ boQua: ["disc"], bayGio: new Date(), khoa: KHOA, tuoiGiay: 86_400 });
    const r = await mo(hopLe(), { cookie: `${COOKIE_QUA}=${cu}` });
    expect(hanCua(theCua(r)).h?.disc).toBe(hanCua(cu).e);
  });

  it("thiếu khoá ký ⇒ 303 «tạm đóng», không đặt thẻ, không 500", async () => {
    const duong = hopLe();
    delete process.env.NEXTAUTH_SECRET;
    delete process.env.AUTH_SECRET;
    const im = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await mo(duong);
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("/goc-gia-dinh/qua/link-khong-dung?ly-do=tam-dong");
    expect(r.headers.get("set-cookie")).toBeNull();
    expect(JSON.stringify(im.mock.calls)).not.toContain(duong.split("t=")[1]!);
    im.mockRestore();
  });
});

describe("[GGD-MO-03] sau khi mở link: quản trị ngừng mời vẫn mở được; món bị thu hồi thì không", () => {
  type PhanTu = { type: { name: string }; props: { boQua?: { mon: { id: string }[] }; duongDanMoLai?: string | null } };
  // Phiếu của người CHƯA có thẻ nằm trong thẻ chặn theo mốc ẩn OD-06 (cả ba bộ từ B5): bóc lớp bọc.
  const dung = async () => {
    const el = (await Trang({ params: Promise.resolve({ nguon: "tu-sach" }) })) as unknown as PhanTu & { props: { children?: PhanTu } };
    return (el.type.name === "ChanPhieuTheoMocAn" ? el.props.children! : el) as PhanTu;
  };

  it("ngừng lời mời + thu hồi món b: người mở link thấy món a; người KHÔNG có thẻ bị 404", async () => {
    const r = await mo(hopLe());
    m.setting.mockResolvedValue({ "tu-sach": { tat: true, monTat: ["b"], tieuDe: "", moTa: "", nutNhan: "" } });
    m.cookie = theCua(r);
    const co = await dung();
    expect(co.type.name).toBe("TrangMoQua");
    expect(co.props.boQua!.mon.map((x) => x.id)).toEqual(["a"]);
    expect(co.props.duongDanMoLai).toMatch(/^\/goc-gia-dinh\/qua\/mo\?t=/);
    m.cookie = "";
    await expect(dung()).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/);
  });
  it("đối chứng: chưa có thẻ, lời mời còn bật ⇒ khối nhận quà, KHÔNG có link mở lại", async () => {
    const co = await dung();
    expect(co.type.name).toBe("KhoiNhanQua");
    expect(co.props.duongDanMoLai).toBeUndefined();
  });
});
