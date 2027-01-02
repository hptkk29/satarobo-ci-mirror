// @vitest-environment node
/** [GGD-DUNG-DB] /api/goc-gia-dinh/qua-su-dung + báo cáo mức dùng quà trên Postgres thật: ẩn danh, chỉ đếm khi có thẻ ký, mức chỉ tăng. */
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { CONSENT_COOKIE_NAME } from "../../lib/cookie-consent";
import { db } from "../../lib/db";
import { kyTheQua } from "../../lib/goc-gia-dinh/the-qua";
import { docBaoCaoDungQua } from "../../lib/goc-gia-dinh/bao-cao/dung-qua";
import { POST } from "../../app/api/goc-gia-dinh/qua-su-dung/route";
import { RUN, assertCiTest } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
const the = () => `sr_qua=${kyTheQua({ boQua: ["tu-sach"], bayGio: new Date(), khoa: process.env.NEXTAUTH_SECRET! })}`;
const ckDongY = (analytics: boolean) => `${CONSENT_COOKIE_NAME}=${encodeURIComponent(JSON.stringify({ necessary: true, analytics, marketing: false }))}`;
/** Khách ĐÃ ĐỒNG Ý cookie phân tích. */
const goi = (body: unknown, cookie = the(), h?: Record<string, string>) => goiTho(body, `${ckDongY(true)}; ${cookie}`, h);
const goiTho = (body: unknown, cookie: string, h: Record<string, string> = {}) =>
  POST(new Request("http://localhost/api/goc-gia-dinh/qua-su-dung", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", cookie, ...h } }));
const mon = { nguon: "tu-sach", mon: "robot-giay" };
const maMay = (r: Response) => /sr_ggd_tb=([0-9a-f]{32})/.exec(r.headers.get("set-cookie") ?? "")?.[1];

describeDb("[GGD-DUNG-DB]", () => {
  beforeEach(async () => {
    await assertCiTest();
    for (const k of ["GOC_GIA_DINH_V2_ENABLED", "TU_SACH_ENABLED", "SUC_KHOE_ENABLED", "DISC_ENABLED"]) process.env[k] = "true";
    await db.familyGiftUsage.deleteMany({});
  });
  afterAll(async () => {
    await db.familyGiftUsage.deleteMany({});
  });

  it("lần đầu: 204 + cookie máy 90 ngày httpOnly; DB giữ HMAC, không giữ mã gốc, không có cột nào ngoài sổ", async () => {
    const r = await goi({ ...mon, muc: "mo", leadId: "x", phone: "0900000000" }, `${the()}; sr_ggd_ql=lead`);
    expect(r.status).toBe(204);
    expect(r.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect(r.headers.get("set-cookie")).toContain(`Max-Age=${90 * 24 * 3600}`);
    const dong = await db.familyGiftUsage.findMany();
    expect(dong).toHaveLength(1);
    expect(Object.keys(dong[0]!).sort()).toEqual(["assetId", "deviceKey", "firstDay", "giftId", "giftSet", "id", "lastDay", "level", "opens"]);
    expect(dong[0]).toMatchObject({ level: 1, opens: 1, assetId: null });
    expect(JSON.stringify(dong)).not.toContain(maMay(r)!);
  });

  it("cùng máy: một dòng, mức chỉ tăng, chỉ «mở» mới cộng lượt; không đặt lại cookie", async () => {
    const ma = maMay(await goi({ ...mon, muc: "mo" }))!;
    const ck = `${the()}; sr_ggd_tb=${ma}`;
    await goi({ ...mon, muc: "xong" }, ck);
    const r = await goi({ ...mon, muc: "mo" }, ck);
    expect(r.headers.get("set-cookie")).toBeNull();
    expect(await db.familyGiftUsage.findMany({ select: { level: true, opens: true } })).toEqual([{ level: 3, opens: 2 }]);
    const bc = (await docBaoCaoDungQua({})).find((x) => x.nguon === "tu-sach")!;
    expect(bc.bo).toEqual({ luotMo: 2, mo: 1, dung: 1, xong: 1, caBo: 0 });
  });

  it("không thẻ / thẻ bộ khác ⇒ 403; món lạ ⇒ 404; trang khác gọi ⇒ 403; body sai ⇒ 400 — không ghi dòng nào", async () => {
    expect((await goi({ ...mon, muc: "mo" }, "")).status).toBe(403);
    expect((await goi({ nguon: "disc", mon: "cam-nang", muc: "mo" })).status).toBe(403);
    expect((await goi({ nguon: "tu-sach", mon: "khong-co", muc: "mo" })).status).toBe(404);
    expect((await goi({ ...mon, muc: "mo" }, the(), { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await goi({ ...mon, muc: "9" })).status).toBe(400);
    expect(await db.familyGiftUsage.count()).toBe(0);
  });

  it("chưa chọn hoặc từ chối cookie ⇒ không dòng nào, không cookie; dòng mã tạm của bản trước không vào báo cáo", async () => {
    const may = `sr_ggd_tb=${"b".repeat(32)}`;
    const than = { ...mon, muc: "mo", luot: "c".repeat(32) };
    for (const c of [`${ckDongY(false)}; ${the()}; ${may}`, `${the()}; ${may}`, the()]) {
      const r = await goiTho(than, c);
      expect([r.status, r.headers.get("set-cookie")]).toEqual([204, null]);
    }
    expect(await db.familyGiftUsage.count()).toBe(0);
    const ngay = new Date("2026-12-28T00:00:00Z");
    const khoa = `tam-${Date.now()}`;
    await db.familyGiftUsage.create({ data: { id: khoa, deviceKey: khoa, giftSet: "tu-sach", giftId: "robot-giay", level: 1, opens: 1, firstDay: ngay, lastDay: ngay } });
    await db.familyFunnelEvent.create({ data: { id: khoa, deviceKey: khoa, persistent: false, feature: "tu-sach", event: "gift_view", day: ngay } });
    try {
      await goi({ ...mon, muc: "mo" });
      expect((await docBaoCaoDungQua({})).find((x) => x.nguon === "tu-sach")!.bo.mo).toBe(1);
    } finally {
      await db.familyFunnelEvent.deleteMany({ where: { deviceKey: khoa } });
    }
  });

  it("lọc ngày theo ngày mở đầu, hai đầu đều tính", async () => {
    await goi({ ...mon, muc: "mo" });
    await db.familyGiftUsage.updateMany({ data: { firstDay: new Date("2026-12-10T00:00:00Z") } });
    const may = async (tu?: string, den?: string) => (await docBaoCaoDungQua({ tu, den })).find((x) => x.nguon === "tu-sach")!.bo.mo;
    expect(await may("2026-12-10", "2026-12-10")).toBe(1);
    expect(await may("2026-12-11")).toBe(0);
    expect(await may(undefined, "2026-12-09")).toBe(0);
  });
});
