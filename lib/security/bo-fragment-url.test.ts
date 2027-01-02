// @vitest-environment node
/**
 * [XEM-SEN-*] Token hồ sơ DISC ở FRAGMENT không được lọt vào Sentry: transaction, span, breadcrumb, Replay (W6 02/12).
 * Dùng ĐÚNG chuỗi che mà `instrumentation-client.ts` dùng (bỏ fragment → cheSauBiMat → locSuKienSentry). Dữ liệu GIẢ.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cheSauBiMat } from "@/lib/observability/che-bi-mat";
import { boFragmentChuoi, boFragmentTrongSuKien } from "./bo-fragment-url";
import { locBreadcrumbSentry, locSuKienSentry } from "./che-bi-mat";

const TOK = "v2.cmabc123def456ghi789jkl0.AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-";
const trang = `https://test.satarobo.vn/disc/xem#${TOK}`;
const chuoiChe = <T extends object>(x: T): T => locSuKienSentry(cheSauBiMat(boFragmentTrongSuKien(x)));

describe("[XEM-SEN-01] boFragmentChuoi: chỉ bỏ fragment của chuỗi trông như URL/đường dẫn", () => {
  it.each([
    [trang, "https://test.satarobo.vn/disc/xem"],
    [`/disc/xem#${TOK}`, "/disc/xem"],
    [`GET /disc/xem#${TOK}`, "GET /disc/xem"],
    ["https://satarobo.vn/lien-he#form", "https://satarobo.vn/lien-he"],
    [`https://satarobo.vn/a?x=1#${TOK}`, "https://satarobo.vn/a?x=1"],
  ])("%j ⇒ %j", (vao, ra) => {
    expect(boFragmentChuoi(vao)).toBe(ra);
  });
  it.each([["Mục #1 chưa xong"], ["lỗi ở #hash không phải URL"], ["#chi-co-fragment"], [""], ["https://satarobo.vn/khong-co-fragment"], ["tel:0837312860"]])("không đụng %j", (s) => {
    expect(boFragmentChuoi(s)).toBe(s);
  });
});

describe("[XEM-SEN-02] TRANSACTION (không đi qua beforeSend) mang #token ⇒ sau chuỗi che không còn token ở MỌI chỗ", () => {
  const giaoDich = () => ({
    type: "transaction",
    transaction: `/disc/xem#${TOK}`,
    request: { url: trang, headers: { Referer: trang } },
    contexts: { trace: { op: "pageload", data: { "url.full": trang, "http.url": trang, "sentry.source": "url" } } },
    spans: [
      { description: `GET ${trang}`, op: "browser", data: { url: trang, "url.full": trang, "http.url": trang } },
      { description: "POST /api/disc/xem", op: "http.client", data: { url: "/api/disc/xem", "http.query": "" } },
    ],
    breadcrumbs: [{ category: "navigation", data: { from: "/", to: `/disc/xem#${TOK}` } }],
    extra: { href: trang },
    tags: { route: "/disc/xem" },
  });
  it("không còn token (cả dạng thô lẫn dạng đã mã hoá)", () => {
    const ra = JSON.stringify(chuoiChe(giaoDich()));
    expect(ra).not.toContain(TOK);
    expect(ra).not.toContain(encodeURIComponent(TOK));
    expect(ra).not.toMatch(/cmabc123def456/);
  });
  it("URL còn lại KHÔNG có `#` nào (bỏ hẳn, không thay bằng nhãn che)", () => {
    const e = chuoiChe(giaoDich()) as ReturnType<typeof giaoDich>;
    for (const u of [e.request.url, e.contexts.trace.data["url.full"], e.contexts.trace.data["http.url"], e.spans[0]!.data.url, e.spans[0]!.data["url.full"], e.spans[0]!.data["http.url"], e.breadcrumbs[0]!.data.to, e.extra.href]) {
      expect(u).not.toContain("#");
    }
    expect(e.transaction).toBe("/disc/xem");
    expect(e.spans[0]!.description).toBe("GET https://test.satarobo.vn/disc/xem");
  });
  it("dữ liệu khác nguyên vẹn (đường dẫn, thẻ, op, URL không có fragment)", () => {
    const e = chuoiChe(giaoDich()) as ReturnType<typeof giaoDich>;
    expect(e.request.url).toBe("https://test.satarobo.vn/disc/xem");
    expect(e.tags.route).toBe("/disc/xem");
    expect(e.spans[1]!.data.url).toBe("/api/disc/xem");
    expect(e.contexts.trace.op).toBe("pageload");
  });
  it("idempotent; sự kiện lỗi (beforeSend) cùng chuỗi cũng sạch", () => {
    const e = chuoiChe(giaoDich());
    expect(JSON.stringify(chuoiChe(e))).toBe(JSON.stringify(e));
    const loi = chuoiChe({ message: "x", request: { url: trang }, breadcrumbs: [{ data: { to: `/disc/xem#${TOK}` } }] });
    expect(JSON.stringify(loi)).not.toContain(TOK);
  });
  it("breadcrumb riêng lẻ (beforeBreadcrumb) cũng sạch", () => {
    const bc = locBreadcrumbSentry(cheSauBiMat(boFragmentTrongSuKien({ category: "navigation", data: { to: `/disc/xem#${TOK}`, url: trang } })));
    expect(JSON.stringify(bc)).not.toContain(TOK);
  });
});

describe("[XEM-SEN-03] span (beforeSendSpan) và Replay (beforeAddRecordingEvent)", () => {
  it("span mang url.full/http.url/description ⇒ sạch fragment", () => {
    const sp = boFragmentTrongSuKien({ description: `GET ${trang}`, op: "http.client", data: { "url.full": trang, "http.url": trang, "server.address": "test.satarobo.vn" } });
    expect(JSON.stringify(sp)).not.toContain(TOK);
    expect(sp.data["server.address"]).toBe("test.satarobo.vn");
  });
  it("rrweb Meta (type 4) `href` mang #token ⇒ sạch; breadcrumb tuỳ biến của Replay (type 5) ⇒ sạch; DOM snapshot (type 2) không bị đổi nội dung chữ", () => {
    const meta = { type: 4, timestamp: 1, data: { href: trang, width: 375, height: 800 } };
    const bc = { type: 5, timestamp: 2, data: { tag: "breadcrumb", payload: { category: "navigation", data: { from: "/", to: `/disc/xem#${TOK}` }, message: "Mục #1" } } };
    const dom = { type: 2, timestamp: 3, data: { node: { type: 0, childNodes: [{ type: 3, textContent: "Mục #1 và /đường#không-phải-URL" }] } } };
    const ra = [meta, bc, dom].map((e) => boFragmentTrongSuKien(e));
    expect(JSON.stringify(ra)).not.toContain(TOK);
    expect((ra[0] as typeof meta).data.href).toBe("https://test.satarobo.vn/disc/xem");
    expect((ra[1] as typeof bc).data.payload.message).toBe("Mục #1");
    expect(JSON.stringify(ra[2])).toContain("Mục #1 và /đường#không-phải-URL");
  });
});

describe("[XEM-SEN-04] an toàn: vòng tham chiếu, getter ném, kiểu lạ, độ sâu", () => {
  it("vòng tham chiếu không làm treo; getter ném bị bỏ qua; Date/null/số giữ nguyên", () => {
    const a: Record<string, unknown> = { u: trang, n: 1, d: new Date(0), z: null };
    a.tuTro = a;
    Object.defineProperty(a, "hong", { enumerable: true, get() { throw new Error("x"); } });
    const ra = boFragmentTrongSuKien(a);
    expect(ra.u).toBe("https://test.satarobo.vn/disc/xem");
    expect(ra.n).toBe(1);
    expect(ra.d).toEqual(new Date(0));
    expect(ra.z).toBeNull();
  });
  it("cấu trúc rất sâu không ném", () => {
    let o: Record<string, unknown> = { u: trang };
    for (let i = 0; i < 100; i++) o = { c: o };
    expect(() => boFragmentTrongSuKien(o)).not.toThrow();
  });
});

describe("[XEM-SEN-05] đã CẮM vào cấu hình Sentry của trình duyệt (lưới ghim mã nguồn)", () => {
  const ma = readFileSync("instrumentation-client.ts", "utf8").replace(/\r/g, "");
  it("có beforeSendTransaction, beforeSendSpan, beforeAddRecordingEvent và đều gọi bộ bỏ fragment", () => {
    expect(ma).toMatch(/beforeSendTransaction\(event\)\s*\{\s*return locSuKienSentry\(cheSauBiMat\(boFragmentTrongSuKien\(event\)\)\)/);
    expect(ma).toMatch(/beforeSendSpan:\s*\(span\)\s*=>\s*boFragmentTrongSuKien\(span\)/);
    expect(ma).toMatch(/beforeAddRecordingEvent:\s*\(event\)\s*=>\s*\(laThaoTacManRiengTu\(event\) \? null : boFragmentTrongSuKien\(event\)\)/);
    expect(ma).toMatch(/beforeSend\(event, hint\)/);
    expect(ma).toMatch(/locSuKienSentry\(cheSauBiMat\(boFragmentTrongSuKien\(event\)\)\);\s*\},\s*beforeBreadcrumb/);
  });
  it("`giuTokenXemSom()` chạy TRƯỚC `Sentry.init` và không nằm trong `if (dsn)`", () => {
    const iGoi = ma.indexOf("\ngiuTokenXemSom();");
    const iInit = ma.indexOf("Sentry.init(");
    const iDsn = ma.indexOf("if (dsn)");
    expect(iGoi).toBeGreaterThan(-1);
    expect(iGoi).toBeLessThan(iDsn);
    expect(iGoi).toBeLessThan(iInit);
  });
});
