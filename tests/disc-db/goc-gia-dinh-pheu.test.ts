// @vitest-environment node
/** [GGD-PHEU-DB] /api/goc-gia-dinh/su-kien + `ghiSuKienMayChu` + báo cáo phễu trên Postgres thật: ẩn danh, danh sách trắng, đếm máy. */
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { writeConsent } from "../../lib/cookie-consent";
import { db } from "../../lib/db";
import { docBaoCaoPheu } from "../../lib/goc-gia-dinh/bao-cao/pheu";
import { docBaoCaoTheoQua } from "../../lib/goc-gia-dinh/bao-cao/theo-qua";
import { ghiSuKienMayChu } from "../../lib/goc-gia-dinh/server/su-kien-may-chu";
import { POST } from "../../app/api/goc-gia-dinh/su-kien/route";
import { ATTRIBUTION_COOKIE, serializeAttribution } from "../../lib/marketing/attribution";
import { P, RUN, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const goiTho = (body: string, cookie = "", h: Record<string, string> = {}) =>
  POST(new Request("http://localhost/api/goc-gia-dinh/su-kien", { method: "POST", body, headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", cookie, ...h } }));
/** Khách ĐÃ ĐỒNG Ý cookie phân tích. */
const goi = (ds: unknown, cookie = "", h?: Record<string, string>) => goiTho(JSON.stringify({ ds }), `${ckDongY(true)}; ${cookie}`, h);
/** Khách CHƯA CHỌN gì ở banner; `luot` = mã tạm mà trang bản cũ còn mở có thể vẫn gửi. */
const goiTam = (ds: unknown, luot: string | undefined, cookie = "") => goiTho(JSON.stringify({ luot, ds }), cookie);
const sk = (ten: string, tinhNang = "disc") => ({ ten, tinhNang });
const maMay = (r: Response) => /sr_ggd_tb=([0-9a-f]{32})/.exec(r.headers.get("set-cookie") ?? "")?.[1];
/** Cookie do CHÍNH hàm của trang ghi ra, không gõ tay hình dạng. */
const ckNguon = (a: { utmCampaign?: string; utmSource?: string }) => `${ATTRIBUTION_COOKIE}=${serializeAttribution(a)}`;
const ckDongY = (analytics: boolean) => {
  const document = { cookie: "" };
  vi.stubGlobal("document", document);
  vi.stubGlobal("window", { localStorage: { setItem() {} }, dispatchEvent() {} });
  writeConsent({ necessary: true, analytics, marketing: false });
  vi.unstubAllGlobals();
  return document.cookie.split(";")[0]!;
};
const luiNgay = (n: number) => db.$executeRaw`UPDATE "FamilyFunnelEvent" SET "day" = "day" - ${n}::int`;
const xoa = async () => {
  await db.familyFunnelEvent.deleteMany({});
  await db.familyGiftUsage.deleteMany({});
};

describeDb("[GGD-PHEU-DB]", () => {
  beforeEach(async () => {
    // Như `assertCiTest` của `_fx`, thêm DB riêng `ci_test_qua` (cùng cách với `goc-gia-dinh-qua-tai-khoan.test.ts`).
    const [r] = await db.$queryRaw<{ ten: string }[]>`select current_database() as ten`;
    if (!["ci_test", "satarobo_test", "ci_test_qua"].includes(r?.ten ?? "")) throw new Error(`[disc-db] TỪ CHỐI: database "${r?.ten}"`);
    for (const k of ["GOC_GIA_DINH_V2_ENABLED", "TU_SACH_ENABLED", "SUC_KHOE_ENABLED", "DISC_ENABLED"]) process.env[k] = "true";
    await xoa();
  });
  afterAll(xoa);

  it("[PH-01] lô đầu: 204, MỘT cookie, một máy; trường lạ không vào DB; DB không giữ mã gốc", async () => {
    const r = await goi([{ ...sk("family_feature_view"), phone: "0900000000", nhom: "D" }, sk("gift_offer_view")], "sr_ggd_ql=lead");
    expect(r.status).toBe(204);
    expect(await r.text()).toBe("");
    expect(r.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect(r.headers.get("set-cookie")).toContain(`Max-Age=${90 * 24 * 3600}`);
    const dong = await db.familyFunnelEvent.findMany();
    expect(dong).toHaveLength(2);
    expect(new Set(dong.map((x) => x.deviceKey)).size).toBe(1);
    expect(Object.keys(dong[0]!).sort()).toEqual(["assetId", "campaign", "count", "day", "deviceKey", "event", "feature", "id", "persistent"]);
    expect(dong[0]!.day.toISOString()).toMatch(/T00:00:00\.000Z$/);
    expect(JSON.stringify(dong)).not.toMatch(new RegExp(`${maMay(r)}|0900000000`));
  });

  it("[PH-02] cùng máy, cùng ngày: một dòng, cộng lượt (kể cả song song và trùng trong một lô); báo cáo đếm MỘT máy", async () => {
    const c = `sr_ggd_tb=${maMay(await goi([sk("family_feature_view")]))}`;
    const rs = await Promise.all(Array.from({ length: 6 }, () => goi([sk("family_feature_view"), sk("experience_start"), sk("family_feature_view")], c)));
    expect(rs.map((r) => r.status)).toEqual(Array(6).fill(204));
    expect(rs[0]!.headers.get("set-cookie")).toBeNull();
    expect(await db.familyFunnelEvent.findMany({ select: { event: true, count: true }, orderBy: { event: "asc" } })).toEqual([{ event: "experience_start", count: 6 }, { event: "family_feature_view", count: 13 }]);
    const bac = (await docBaoCaoPheu({})).tinhNang.find((t) => t.nguon === "disc")!.bac;
    expect(bac.slice(0, 2).map((b) => b.may)).toEqual([1, 1]);
  });

  it("[PH-03] tên ngoài danh sách, mốc của máy chủ, tính năng lạ, lô rỗng / quá dài, JSON hỏng ⇒ 400; quá cỡ ⇒ 413 — không dòng nào", async () => {
    for (const ds of [[sk("xyz")], [sk("account_created", "chung")], [sk("auth_success", "chung")], [sk("return_visit", "chung")], [sk("experience_step")], [sk("family_feature_view", "la")], [], Array(11).fill(sk("result_view"))]) {
      expect((await goi(ds)).status, JSON.stringify(ds).slice(0, 60)).toBe(400);
    }
    // Một tên sai trong lô ⇒ bỏ cả lô.
    expect((await goi([sk("family_feature_view"), sk("auth_success")])).status).toBe(400);
    expect((await goiTho("{")).status).toBe(400);
    expect((await goiTho(JSON.stringify({ ds: [sk("result_view")], x: "a".repeat(2000) }))).status).toBe(413);
    expect(await db.familyFunnelEvent.count()).toBe(0);
  });

  it("[PH-04] trang khác gọi ⇒ 403; không phải JSON ⇒ 415 — không dòng nào, không cookie", async () => {
    const r = await goi([sk("family_feature_view")], "", { "sec-fetch-site": "cross-site" });
    expect(r.status).toBe(403);
    expect(r.headers.get("set-cookie")).toBeNull();
    expect((await goi([sk("family_feature_view")], "", { "content-type": "text/plain" })).status).toBe(415);
    expect(await db.familyFunnelEvent.count()).toBe(0);
  });

  it("[PH-05] cờ V2 tắt ⇒ 404; cờ một tính năng tắt ⇒ chỉ bỏ phần đó, trang tổng vẫn đếm", async () => {
    process.env.GOC_GIA_DINH_V2_ENABLED = "false";
    expect((await goi([sk("gift_hub_view", "chung")])).status).toBe(404);
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    process.env.DISC_ENABLED = "false";
    expect((await goi([sk("family_feature_view")])).status).toBe(404);
    expect(await db.familyFunnelEvent.count()).toBe(0);
    expect((await goi([sk("family_feature_view"), sk("gift_hub_view", "chung")])).status).toBe(204);
    expect(await db.familyFunnelEvent.findMany({ select: { feature: true } })).toEqual([{ feature: "chung" }]);
  });

  it("[PH-06] từ chối cookie phân tích ⇒ 204, không ghi, không cookie, dù có mã tạm lẫn cookie máy", async () => {
    const r = await goiTam([sk("family_feature_view")], "c".repeat(32), `${ckDongY(false)}; sr_ggd_tb=${"b".repeat(32)}`);
    expect(r.status).toBe(204);
    expect(r.headers.get("set-cookie")).toBeNull();
    expect(await db.familyFunnelEvent.count()).toBe(0);
  });

  it("[PH-12] chưa chọn ⇒ 204, KHÔNG ghi dòng nào, không cookie, kể cả khi còn cookie máy hoặc trang cũ gửi mã tạm", async () => {
    for (const ck of ["", `sr_ggd_tb=${"b".repeat(32)}`]) {
      const r = await goiTam([sk("family_feature_view")], "c".repeat(32), ck);
      expect([r.status, r.headers.get("set-cookie")]).toEqual([204, null]);
    }
    expect(await db.familyFunnelEvent.count()).toBe(0);
  });

  it("[PH-14] dòng mã tạm của bản trước còn trong bảng ⇒ không vào con số nào của hai báo cáo", async () => {
    await db.familyFunnelEvent.create({ data: { id: `cu-${Date.now()}`, deviceKey: "tam", persistent: false, feature: "disc", event: "family_feature_view", day: new Date("2026-12-20T00:00:00Z") } });
    const p = await docBaoCaoPheu({});
    expect([p.ngayDau, p.tinhNang.some((x) => x.coDuLieu), p.quayLai]).toEqual([null, false, { tu: 0, mau: 0 }]);
    expect((await docBaoCaoTheoQua({ sdb: { lead: { findMany: async () => [] } } as never, khoang: {} })).disc.truyCap.so).toBeNull();
  });

  it("[PH-07] chiến dịch: đúng dạng mới ghi, sai dạng lùi về utm_source, giống SĐT ⇒ bỏ; không đè giá trị đầu", async () => {
    const thu = async (a: Parameters<typeof ckNguon>[0]) => {
      await db.familyFunnelEvent.deleteMany({});
      await goi([sk("family_feature_view")], ckNguon(a));
      return (await db.familyFunnelEvent.findFirst())!.campaign;
    };
    expect(await thu({ utmCampaign: "tet-2027_a", utmSource: "fb" })).toBe("tet-2027_a");
    expect(await thu({ utmCampaign: "Chị Lan 0900", utmSource: "fb" })).toBe("fb");
    expect(await thu({ utmCampaign: "0905123456" })).toBeNull();
    expect(await thu({ utmCampaign: "a".repeat(41) })).toBeNull();
    const c = `sr_ggd_tb=${maMay(await goi([sk("result_view")], ckNguon({ utmCampaign: "dau" })))}`;
    await goi([sk("result_view")], `${c}; ${ckNguon({ utmCampaign: "sau" })}`);
    expect((await db.familyFunnelEvent.findFirst({ where: { event: "result_view" } }))!.campaign).toBe("dau");
  });

  it("[PH-08] quay lại: chỉ khi máy có dòng ở ngày TRƯỚC và lần này là lượt xem; một dòng một ngày", async () => {
    const c = `sr_ggd_tb=${maMay(await goi([sk("family_feature_view")]))}`;
    await goi([sk("family_feature_view")], c);
    const dem = () => db.familyFunnelEvent.count({ where: { event: "return_visit", feature: "chung" } });
    expect(await dem()).toBe(0);
    await luiNgay(1);
    await goi([sk("experience_start")], c);
    expect(await dem()).toBe(0);
    await goi([sk("family_feature_view")], c);
    await goi([sk("gift_hub_view", "chung")], c);
    expect(await dem()).toBe(1);
    expect((await docBaoCaoPheu({})).quayLai).toEqual({ tu: 1, mau: 1 });
  });

  it("[PH-09] `ghiSuKienMayChu`: ghi khi máy đã có mã; chưa có mã / cờ tắt / chưa chọn / từ chối phân tích ⇒ bỏ qua, không ném", async () => {
    await ghiSuKienMayChu("account_created", "chung", null);
    await ghiSuKienMayChu("account_created", "chung", `${ckDongY(true)}; sr_ggd_tb=sai-dang`);
    const may = `sr_ggd_tb=${"a".repeat(32)}`;
    const c = `${ckDongY(true)}; ${may}`;
    await ghiSuKienMayChu("account_created", "chung", may);
    await ghiSuKienMayChu("account_created", "chung", `${ckDongY(false)}; ${may}`);
    process.env.GOC_GIA_DINH_V2_ENABLED = "false";
    await ghiSuKienMayChu("account_created", "chung", c);
    process.env.GOC_GIA_DINH_V2_ENABLED = "true";
    expect(await db.familyFunnelEvent.count()).toBe(0);
    await ghiSuKienMayChu("account_created", "chung", c);
    expect(await db.familyFunnelEvent.findMany({ select: { event: true, feature: true } })).toEqual([{ event: "account_created", feature: "chung" }]);
    await ghiSuKienMayChu("gift_granted", "disc", c);
    expect((await docBaoCaoPheu({})).tinhNang.find((x) => x.nguon === "disc")!.bac.at(-1)).toMatchObject({ suKien: "gift_granted", may: 1 });
  });

  it("[PH-15] MỘT phiên đã đồng ý cookie đi hết các bước của từng quà ⇒ bảng «Từng món quà» có đủ; từ chối ⇒ mọi bước «không đo được», không phải 0", async () => {
    const doc = async () => docBaoCaoTheoQua({ sdb: { lead: { findMany: async () => [] } } as never, khoang: {} });
    const buoc = ["family_feature_view", "experience_start", "experience_complete", "result_view", "value_view", "portal_cta_click", "auth_start"];
    for (const qua of ["disc", "tu-sach", "suc-khoe"] as const) {
      await xoa();
      await goiTam(buoc.map((b) => sk(b, qua)), "c".repeat(32), ckDongY(false));
      const kin = (await doc())[qua];
      for (const k of ["truyCap", "batDau", "bamCta", "bamGoogle", "dangNhap", "taiKhoanMoi"] as const) expect(kin[k].so, `${qua} ${k}`).toBeNull();

      const may = `sr_ggd_tb=${maMay(await goi(buoc.slice(0, 1).map((b) => sk(b, qua))))}`;
      await luiNgay(1);
      await goi(buoc.map((b) => sk(b, qua)), may);
      for (const ten of ["account_created", "auth_success"] as const) await ghiSuKienMayChu(ten, "chung", `${ckDongY(true)}; ${may}`, qua);
      const { leadMoi: _a, leadCoSo: _b, leadNhieuQua: _c, ...o } = (await doc())[qua];
      expect((await doc()).tong.quayLai.so).toBe(1);
      expect(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.so])), qua).toEqual({
        truyCap: 2, batDau: 1, hoanThanh: 1, xemKetQua: 1, xemGiaTri: 1, bamCta: 1, bamGoogle: 1, dangNhap: 1, taiKhoanMoi: 1,
      });
    }
  });

  it("[PH-10] lọc ngày hai đầu đều tính; ngày bắt đầu đếm không theo bộ lọc; bảng rỗng ⇒ null", async () => {
    expect((await docBaoCaoPheu({})).ngayDau).toBeNull();
    await goi([sk("family_feature_view")]);
    await db.familyFunnelEvent.updateMany({ data: { day: new Date("2026-12-10T00:00:00Z") } });
    const may = async (tu?: string, den?: string) => (await docBaoCaoPheu({ tu, den })).tinhNang.find((t) => t.nguon === "disc")!.bac[0]!.may;
    expect(await may("2026-12-10", "2026-12-10")).toBe(1);
    expect(await may("2026-12-11")).toBe(0);
    expect(await may(undefined, "2026-12-09")).toBe(0);
    expect((await docBaoCaoPheu({ tu: "2026-12-20" })).ngayDau).toBe("2026-12-10");
  });

  it("[PH-12] khách theo quà đưa họ vào: hai quà một người, hồ sơ trùng EMAIL (khác hoa thường) là khách cũ, email chưa xác minh không tính mới", async () => {
    const truoc = await docBaoCaoPheu({});
    const so = (b: typeof truoc) => b.khachTheoNguon.find((k) => k.qua === "tu-sach")!;
    const ma = `ph12-${Date.now()}`;
    const tk = (ten: string, o: Record<string, unknown> = {}) =>
      db.user.create({ data: { email: `${ma}-${ten}@example.invalid`, name: `${P} PH12`, role: "PARENT", roles: ["PARENT"], accountStatus: "ACTIVE", isActive: true, emailVerified: new Date(), ...o }, select: { id: true } });
    const lead = await db.lead.create({ data: { parentName: `${P} PH12`, phone: sdtChuan(sdtMoi()), email: `${ma.toUpperCase()}-CU@example.invalid`, source: "web", status: "MOI" }, select: { id: true } });
    const ds = [await tk("moi", { contactPhone: sdtChuan(sdtMoi()) }), await tk("cu"), await tk("chua", { emailVerified: null })];
    try {
      const luc = Date.now();
      await db.familyGiftEntitlement.createMany({
        data: [
          ...ds.map((u) => ({ userId: u.id, giftSet: "tu-sach", source: "ACCOUNT" as const, claimedAt: new Date(luc + 1000) })),
          { userId: ds[0]!.id, giftSet: "suc-khoe", source: "ACCOUNT" as const, claimedAt: new Date(luc + 2000) },
        ],
      });
      const sau = await docBaoCaoPheu({});
      const lech = Object.fromEntries(Object.entries(so(sau)).flatMap(([k, v]) => (typeof v === "number" ? [[k, v - (so(truoc)[k as "nguoi"] ?? 0)]] : [])));
      expect(lech).toEqual({ nguoi: 3, taiKhoanMoi: 2, lienHeMoi: 1, lienHeMoiCoSdt: 1, daCo: 1, daCoHocVien: 0, thamBoKhac: 1 });
      expect(sau.khachTheoNguon.find((k) => k.qua === "suc-khoe")!.nguoi).toBe(truoc.khachTheoNguon.find((k) => k.qua === "suc-khoe")!.nguoi);
      expect(JSON.stringify(sau)).not.toContain(ma);
    } finally {
      await db.user.deleteMany({ where: { id: { in: ds.map((u) => u.id) } } });
      await db.lead.deleteMany({ where: { id: lead.id } });
    }
  });

  it("[PH-11] bảng bật RLS", async () => {
    expect(await db.$queryRaw`SELECT relrowsecurity FROM pg_class WHERE oid = '"FamilyFunnelEvent"'::regclass`).toEqual([{ relrowsecurity: true }]);
  });
});
