/**
 * BỘ LỌC NÉM LỖI ⇒ KHÔNG GỬI PAYLOAD CHƯA LỌC, APP KHÔNG SẬP — chứng minh bằng BYTE ở máy thu cho TỪNG hook.
 *
 * Vì sao cần đo thật: khi một hook hay bộ xử lý ném, SDK bỏ sự kiện gốc NHƯNG tự gửi một sự kiện nội bộ mang chính
 * lỗi đó (kèm dữ liệu scope), bỏ qua MỌI event processor lẫn `beforeSend` (@sentry/core `prepareEvent.js`).
 * "SDK bỏ sự kiện" chỉ đúng một nửa; chỗ duy nhất còn thấy sự kiện đó là chốt cuối `beforeSendEvent`.
 */
import { createServer, request as httpRequest, type Server } from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const CHO_SDK_MS = 120_000;
const MOI = "MoiFailClosed0a1b2c3d";
const hong = vi.hoisted(() => ({ loi: false, giaoDich: false, span: false, crumb: false, dsc: false, daNem: [] as string[] }));

vi.mock("./loc-gui-sentry", async (nhap) => {
  const that = await nhap<typeof import("./loc-gui-sentry")>();
  const nem = (cua: string): never => {
    hong.daNem.push(cua);
    throw new Error(`bo-loc-hong-${cua} ${MOI}`);
  };
  return {
    ...that,
    locSuKienGui: <T extends object>(e: T) => {
      const gd = (e as { type?: string }).type === "transaction";
      if (gd && hong.giaoDich) nem("giaoDich");
      if (!gd && hong.loi) nem("loi");
      return that.locSuKienGui(e);
    },
    locSpanGui: <T extends object>(s: T) => (hong.span ? nem("span") : that.locSpanGui(s)),
    locBreadcrumbGui: <T extends object>(b: T) => (hong.crumb ? nem("crumb") : that.locBreadcrumbGui(b)),
    locDscGui: (d: { transaction?: string }) => (hong.dsc ? nem("dsc") : that.locDscGui(d)),
  };
});

const nghe = (s: Server) =>
  new Promise<number>((ok) => s.listen(0, "127.0.0.1", () => ok((s.address() as { port: number }).port)));
const dong = (s: Server) => new Promise<void>((ok) => s.close(() => ok()));

describe("[SBF] fail-closed từng hook, SDK thật", () => {
  const nhanDuoc: string[] = [];
  let mayThu: Server;
  let ungDung: Server;
  let congApp = 0;

  beforeAll(async () => {
    mayThu = createServer((rq, rs) => {
      const ch: Buffer[] = [];
      rq.on("data", (c: Buffer) => ch.push(c));
      rq.on("end", () => {
        nhanDuoc.push(Buffer.concat(ch).toString("utf8"));
        rs.end("{}");
      });
    });
    const cong = await nghe(mayThu);
    vi.stubEnv("SENTRY_DSN", `http://khoagia@127.0.0.1:${cong}/1`);
    await import("../../sentry.server.config");
    const Sentry = await import("@sentry/nextjs");
    ungDung = createServer((rq, rs) => {
      rq.resume();
      rq.on("end", () => {
        // Cookie, header và query mang mồi: nếu bất kỳ thứ gì chưa lọc được gửi thì mồi sẽ tới máy thu.
        // Mồi ở dạng bộ lọc NHẬN RA (`password=`): lượt khoẻ mạnh che được, lượt hook hỏng thì không được đi.
        Sentry.addBreadcrumb({ category: "app", message: `vun-banh-mi password=${MOI}`, data: { url: `/a?code=${MOI}` } });
        Sentry.startSpan({ name: `GET /xac-thuc/${MOI}`, attributes: { "ghi.chu": MOI } }, () => {});
        Sentry.captureException(new Error(`loi password=${MOI}`));
        rs.end("app-van-chay");
      });
    });
    congApp = await nghe(ungDung);
  }, CHO_SDK_MS);

  afterAll(async () => {
    const Sentry = await import("@sentry/nextjs");
    await Sentry.close(2000);
    await Promise.all([dong(mayThu), dong(ungDung)]);
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    Object.assign(hong, { loi: false, giaoDich: false, span: false, crumb: false, dsc: false });
    hong.daNem.length = 0;
  });

  async function luot(): Promise<{ than: string; byte: string; loaiMuc: Record<string, number> }> {
    const Sentry = await import("@sentry/nextjs");
    await Sentry.flush(5000);
    const tu = nhanDuoc.length;
    const than = await new Promise<string>((ok, loi) => {
      const r = httpRequest(
        { host: "127.0.0.1", port: congApp, method: "POST", path: `/xac-thuc/${MOI}?t=${MOI}`, headers: { cookie: `authjs.session-token=${MOI}`, authorization: `Bearer ${MOI}`, "content-type": "text/plain" } },
        (res) => {
          let s = "";
          res.on("data", (c: Buffer) => (s += c.toString()));
          res.on("end", () => ok(s));
        },
      );
      r.on("error", loi);
      r.end(`password=${MOI}`);
    });
    await new Promise((x) => setTimeout(x, 1500));
    await Sentry.flush(5000);
    await new Promise((x) => setTimeout(x, 500));
    const byte = nhanDuoc.slice(tu).join("\n");
    const loaiMuc: Record<string, number> = {};
    for (const m of byte.matchAll(/^\{"type":"([a-z_]+)"/gm)) loaiMuc[m[1]!] = (loaiMuc[m[1]!] ?? 0) + 1;
    return { than, byte, loaiMuc };
  }

  it("[SBF-00] đối chứng: không hook nào hỏng ⇒ có cả event lẫn transaction (kèm breadcrumb đã che), không mồi nào", async () => {
    const r = await luot();
    expect(r.than).toBe("app-van-chay");
    expect(r.loaiMuc.event ?? 0).toBeGreaterThanOrEqual(1);
    expect(r.loaiMuc.transaction ?? 0).toBeGreaterThanOrEqual(1);
    expect(r.byte).toMatch(/"message":"vun-banh-mi password=\[DA_CHE\]"/);
    expect(r.byte).not.toContain(MOI);
  }, 30_000);

  it("[SBF-01] beforeSend ném ⇒ KHÔNG event nào đi (kể cả sự kiện nội bộ của SDK), app vẫn trả lời", async () => {
    hong.loi = true;
    const r = await luot();
    expect(hong.daNem).toContain("loi");
    expect(r.than).toBe("app-van-chay");
    expect(r.loaiMuc.event ?? 0).toBe(0);
    expect(r.byte).not.toContain(MOI);
  }, 30_000);

  it("[SBF-02] beforeSendTransaction ném ⇒ KHÔNG transaction nào đi, app vẫn trả lời", async () => {
    hong.giaoDich = true;
    const r = await luot();
    expect(hong.daNem).toContain("giaoDich");
    expect(r.than).toBe("app-van-chay");
    expect(r.loaiMuc.transaction ?? 0).toBe(0);
    expect(r.byte).not.toContain(MOI);
  }, 30_000);

  it("[SBF-03] beforeSendSpan ném ⇒ span bị TƯỚC (SDK giữ span gốc nếu trả null), không mồi nào đi", async () => {
    hong.span = true;
    const r = await luot();
    expect(hong.daNem).toContain("span");
    expect(r.than).toBe("app-van-chay");
    expect(r.byte).toContain('"description":"[DA_CHE]"');
    expect(r.byte).not.toContain(MOI);
  }, 30_000);

  it("[SBF-04] beforeBreadcrumb ném ⇒ không thu breadcrumb, `addBreadcrumb` không ném vào app", async () => {
    hong.crumb = true;
    const r = await luot();
    expect(hong.daNem).toContain("crumb");
    expect(r.than).toBe("app-van-chay");
    expect(r.loaiMuc.event ?? 0).toBeGreaterThanOrEqual(1); // sự kiện vẫn đi…
    // …nhưng không mang breadcrumb nào bộ lọc chưa xử lý (soi trường `message`: dòng mã nguồn trong stack có cùng chữ).
    expect(r.byte).not.toMatch(/"message":"vun-banh-mi/);
    expect(r.byte).not.toContain(MOI);
  }, 30_000);

  it("[SBF-06] thứ NGOÀI hook ném khi xử lý sự kiện ⇒ sự kiện nội bộ của SDK (vòng qua beforeSend) cũng KHÔNG đi", async () => {
    const Sentry = await import("@sentry/nextjs");
    let bat = true;
    let daNem = 0;
    Sentry.getGlobalScope().addEventProcessor((e) => {
      // SDK dựng một sự kiện nội bộ từ lỗi này và bỏ qua mọi processor + beforeSend: chỉ chốt cuối còn thấy nó.
      if (bat && e.exception?.values?.some((v) => v.value?.startsWith("loi "))) {
        daNem++;
        throw new Error(`bo-xu-ly-ngoai-hook ${MOI}`);
      }
      return e;
    });
    try {
      const r = await luot();
      expect(daNem).toBeGreaterThanOrEqual(1);
      expect(r.than).toBe("app-van-chay");
      expect(r.byte).not.toMatch(/"value":"bo-xu-ly-ngoai-hook/);
      expect(r.byte).not.toContain(MOI);
      expect(r.byte).toContain("[sentry-internal]"); // vẫn thấy là có sự cố trong đường gửi
    } finally {
      bat = false;
    }
  }, 30_000);

  it("[SBF-05] createDsc ném ⇒ header envelope không mang tên giao dịch, app vẫn trả lời", async () => {
    hong.dsc = true;
    const r = await luot();
    expect(hong.daNem).toContain("dsc");
    expect(r.than).toBe("app-van-chay");
    expect(r.byte).not.toContain(MOI);
    for (const dau of r.byte.split("\n").filter((d) => d.includes('"trace":{'))) expect(dau).not.toMatch(/"trace":\{[^}]*"transaction"/);
  }, 30_000);
});
