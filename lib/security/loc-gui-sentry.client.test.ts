// @vitest-environment jsdom
/**
 * TRÌNH DUYỆT: không dữ liệu nhạy cảm nào lên Sentry, và Session Replay TẮT Ở NGUỒN.
 *
 * Chạy SDK trình duyệt THẬT (`@sentry/react` — đúng bản `@sentry/nextjs` dùng) với ĐÚNG `instrumentation-client.ts`,
 * trong jsdom, transport GIẢ giữ envelope trong bộ nhớ (không máy chủ, không gói nào ra mạng).
 * ⚠️ Đây KHÔNG phải trình duyệt thật trên bản build: tích hợp riêng của Next phía client không có trong bộ này.
 *
 * Replay đi vòng qua MỌI hook (`replay_event` + bản ghi DOM gửi thẳng ở transport, kèm URL đầy đủ và `href` không che)
 * nên cách duy nhất đóng được là KHÔNG THU.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const goi = vi.hoisted(() => ({
  phong: [] as unknown[],
  hong: { loi: false, giaoDich: false, span: false, crumb: false, dsc: false, daNem: [] as string[] },
}));

type Sdk = typeof import("@sentry/nextjs");

vi.mock("@sentry/nextjs", async () => {
  const { createRequire: tao } = await import("node:module");
  const goc = tao(`${process.cwd()}/package.json`).resolve("@sentry/nextjs/package.json");
  const sdk = tao(goc)("@sentry/react") as Record<string, unknown> & { init: (o: Record<string, unknown>) => unknown };
  return {
    ...sdk,
    captureRouterTransitionStart: () => {},
    init: (o: Record<string, unknown>) =>
      sdk.init({
        ...o,
        transport: () => ({
          send: async (phongBi: unknown) => {
            goi.phong.push(phongBi);
            return {};
          },
          flush: async () => true,
        }),
      }),
  };
});

vi.mock("./loc-gui-sentry", async (nhap) => {
  const that = await nhap<typeof import("./loc-gui-sentry")>();
  const nem = (cua: string): never => {
    goi.hong.daNem.push(cua);
    throw new Error(`bo-loc-hong-${cua} MoiHongClient0a1b`);
  };
  return {
    ...that,
    locSuKienGui: <T extends object>(e: T) => {
      const gd = (e as { type?: string }).type === "transaction";
      if (gd && goi.hong.giaoDich) nem("giaoDich");
      if (!gd && goi.hong.loi) nem("loi");
      return that.locSuKienGui(e);
    },
    locSpanGui: <T extends object>(s: T) => (goi.hong.span ? nem("span") : that.locSpanGui(s)),
    locBreadcrumbGui: <T extends object>(b: T) => (goi.hong.crumb ? nem("crumb") : that.locBreadcrumbGui(b)),
    locDscGui: (d: { transaction?: string }) => (goi.hong.dsc ? nem("dsc") : that.locDscGui(d)),
  };
});

/**
 * Ghép lúc chạy từ mảnh ngắn: bộ quét secret của gương CI coi chuỗi dài đặt cạnh tên như `token`/`apiKey` là khoá
 * thật và chặn cả ảnh chụp. Đây là mồi bịa; xử lý bằng cách sửa tệp test, KHÔNG nới luật quét (REL-06).
 */
const g = (...manh: string[]) => manh.join("");

/** Mồi tổng hợp. */
const M = {
  matKhau: g("CanaryP", "wClient", "-7f3a91"),
  sdt: g("0933555", "188"),
  email: g("phuhuyn", "h.clien", "t@vidu.", "test"),
  queryT: g("MoiClie", "ntT0a1b", "2c3d"),
  token: g("MoiClie", "ntToken", "0a1b2c"),
  maOAuth: g("MoiClie", "ntCode0", "a1b2c"),
  maTrenDuong: g("MaClien", "t0a1b2c", "3d4e"),
  tenHocVien: g("HocVien", "ClientM", "oi"),
  disc: g("DiscCli", "entMoi"),
  sucKhoe: g("SucKhoe", "ClientM", "oi"),
  hocPhi: g("HocPhiC", "lientMo", "i"),
  tepDinhKem: g("NoiDung", "TepClie", "ntMoi"),
} as const;
const MOI_HONG = "MoiHongClient0a1b";

const chuoiTat = (tu = 0) => goi.phong.slice(tu).map((p) => JSON.stringify(p)).join("\n");
type Muc = { type: string; than: Record<string, unknown> };
const cacMuc = (tu = 0): Muc[] =>
  (goi.phong.slice(tu) as [unknown, [{ type: string }, Record<string, unknown>][]][]).flatMap(([, muc]) => muc.map(([dau, than]) => ({ type: dau.type, than })));
const demLoai = (tu: number, loai: string) => cacMuc(tu).filter((m) => m.type === loai).length;

let Sentry: Sdk;
const doiTuongApp = { password: M.matKhau, email: M.email, token: M.token };

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://khoagia@o1.ingest.sentry.io/2");
  vi.spyOn(console, "log").mockImplementation(() => {});
  window.history.pushState({}, "", `/portal/hoc-phi?t=${M.queryT}&phone=${M.sdt}`);
  await import("../../instrumentation-client");
  Sentry = await import("@sentry/nextjs");
}, 120_000);

afterAll(async () => {
  await Sentry.close(1000);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function xa() {
  await new Promise((x) => setTimeout(x, 50));
  await Sentry.flush(3000);
  await new Promise((x) => setTimeout(x, 50));
}

describe("[SBC-A] SDK trình duyệt thật + instrumentation-client.ts", () => {
  let tat = "";

  beforeAll(async () => {
    window.history.pushState({}, "", `/xac-thuc/${M.maTrenDuong}?token=${M.token}`);
    document.body.innerHTML = `<button id="b" aria-label="${M.tenHocVien}" title="${M.disc}">x</button><a href="/goc-gia-dinh/qua/mo?t=${M.queryT}">q</a>`;
    document.getElementById("b")!.click();
    console.log("dang nhap", doiTuongApp);
    Sentry.setUser({ id: "u", email: M.email, username: M.sdt });
    Sentry.setExtra("hoSo", { ten: M.tenHocVien, sucKhoe: M.sucKhoe });
    Sentry.setContext("hocPhi", { so: M.hocPhi });
    Sentry.setTag("hocVien", M.tenHocVien);
    Sentry.getCurrentScope().addAttachment({ filename: "a.txt", data: M.tepDinhKem });
    Sentry.addBreadcrumb({ category: "fetch", data: { method: "GET", url: `https://h/api/x?code=${M.maOAuth}`, body: M.matKhau } });
    await Sentry.startSpan({ name: `pageload /portal/hoc-phi?token=${M.token}`, op: "pageload" }, async () => {
      // Đúng hình dạng SDK tự sinh cho LCP/CLS/INP: mô tả là BỘ CHỌN DOM (aria-label/title/alt).
      Sentry.startSpan({ name: `body > button[aria-label="${M.tenHocVien}"]`, op: "ui.interaction.click" }, () => {});
      Sentry.startSpan({ name: `div[title="${M.sucKhoe}"]`, op: "ui.webvital.cls", attributes: { "cls.source.1": `img[alt="${M.disc}"]`, "lcp.element": `p[title="${M.hocPhi}"]` } }, () => {});
      Sentry.startSpan({ name: `https://h/api/y?code=${M.maOAuth}`, op: "resource.fetch" }, () => {});
    });
    // Mọi đường gửi KHÁC event/transaction.
    Sentry.startSession();
    Sentry.captureSession();
    Sentry.captureFeedback({ message: M.tenHocVien, email: M.email });
    for (const loai of ["session", "client_report", "replay_event", "replay_recording", "loai_la_chua_ai_biet"]) {
      await Sentry.getClient()!.sendEnvelope([{}, [[{ type: loai }, { noiDung: M.sucKhoe, did: M.email }]]] as never);
    }
    // Lỗi KHÔNG có stack frame (ném chuỗi, script nội tuyến): SDK ghi `location.href` vào `frame.filename`.
    (window.onerror as OnErrorEventHandlerNonNull)("chuoi-loi-khong-frame", "", 1, 1, "chuoi-loi-khong-frame" as unknown as Error);
    Sentry.captureException(new Error(`loi-client sdt=${M.sdt} email ${M.email} password=${M.matKhau} tai /goc-gia-dinh/qua/mo?t=${M.queryT}`));
    await xa();
    tat = chuoiTat();
  }, 60_000);

  it("[SBC-01] đối chứng dương: vẫn có event lỗi + transaction, còn thứ cần để giám sát", () => {
    expect(demLoai(0, "event")).toBeGreaterThanOrEqual(1);
    expect(demLoai(0, "transaction")).toBeGreaterThanOrEqual(1);
    for (const can of ["loi-client", '"type":"Error"', "/portal/hoc-phi", '"op":"pageload"', '"op":"ui.interaction.click"', "https://h/api/y"]) expect(tat.includes(can), can).toBe(true);
  });

  it("[SBC-02] Session Replay TẮT Ở NGUỒN: không tích hợp, hai tỉ lệ bằng 0, không mục replay nào", () => {
    const o = Sentry.getClient()!.getOptions() as unknown as { integrations: { name: string }[]; replaysSessionSampleRate?: number; replaysOnErrorSampleRate?: number };
    expect(o.integrations.map((i) => i.name).filter((n) => /replay|feedback/i.test(n))).toEqual([]);
    expect([o.replaysSessionSampleRate, o.replaysOnErrorSampleRate]).toEqual([0, 0]);
    expect(cacMuc().map((m) => m.type).filter((t) => /^replay|^feedback/.test(t))).toEqual([]);
  });

  it("[SBC-06] MẶC ĐỊNH CHẶN: mọi phong bì tới transport chỉ chứa event/transaction/span; không thu phiên ở nguồn", () => {
    expect([...new Set(cacMuc().map((m) => m.type))].filter((t) => !["event", "transaction", "span"].includes(t))).toEqual([]);
    const o = Sentry.getClient()!.getOptions() as unknown as { integrations: { name: string }[]; sendClientReports?: boolean };
    expect(o.integrations.map((i) => i.name)).not.toContain("BrowserSession");
    expect(o.sendClientReports).toBe(false);
  });

  it("[SBC-07] đối chứng: lỗi không có stack frame vẫn tới transport, kèm frame đã lọc", () => {
    expect(tat).toContain("chuoi-loi-khong-frame");
    expect(tat).toMatch(/"filename":"[^"?#]*\/xac-thuc\/:x"/);
  });

  it("[SBC-03] không mồi nào trong envelope nào", () => {
    expect(Object.entries(M).filter(([, v]) => tat.includes(v)).map(([k]) => k)).toEqual([]);
  });

  it("[SBC-04] không user, extra, context lạ, tag lạ, tệp đính kèm, breadcrumb console/DOM", () => {
    for (const cam of ['"user":{', '"extra":', '"hocPhi":', '"hocVien":', '"type":"attachment"', '"category":"console"', '"category":"ui.', "cls.source", "lcp.element", '"Referer"']) {
      expect(tat.includes(cam), cam).toBe(false);
    }
  });

  it("[SBC-05] đối tượng app đưa vào console.* không bị sửa", () => {
    expect(doiTuongApp).toEqual({ password: M.matKhau, email: M.email, token: M.token });
  });
});

describe("[SBC-B] fail-closed từng hook phía trình duyệt", () => {
  beforeEach(() => {
    Object.assign(goi.hong, { loi: false, giaoDich: false, span: false, crumb: false, dsc: false });
    goi.hong.daNem.length = 0;
  });

  async function luot() {
    await xa();
    const tu = goi.phong.length;
    window.history.pushState({}, "", `/xac-thuc/${MOI_HONG}?t=${MOI_HONG}`);
    Sentry.withIsolationScope(() => {});
    Sentry.getIsolationScope().clearBreadcrumbs();
    Sentry.addBreadcrumb({ category: "app", message: `vun-banh-mi password=${MOI_HONG}` });
    Sentry.startSpan({ name: `pageload /r/${MOI_HONG}`, op: "pageload" }, () => {
      Sentry.startSpan({ name: `GET /xac-thuc/${MOI_HONG}?t=${MOI_HONG}`, op: "resource.fetch" }, () => {});
    });
    expect(() => Sentry.captureException(new Error(`loi password=${MOI_HONG}`))).not.toThrow();
    await xa();
    return { tu, tat: chuoiTat(tu) };
  }

  it("[SBC-10] đối chứng: không hook nào hỏng ⇒ có event + transaction, không mồi", async () => {
    const r = await luot();
    expect(demLoai(r.tu, "event")).toBeGreaterThanOrEqual(1);
    expect(demLoai(r.tu, "transaction")).toBeGreaterThanOrEqual(1);
    expect(r.tat).toContain("vun-banh-mi password=[DA_CHE]");
    expect(r.tat).not.toContain(MOI_HONG);
  }, 30_000);

  it("[SBC-11] beforeSend ném ⇒ không event nào đi", async () => {
    goi.hong.loi = true;
    const r = await luot();
    expect(goi.hong.daNem).toContain("loi");
    expect(demLoai(r.tu, "event")).toBe(0);
    expect(r.tat).not.toContain(MOI_HONG);
  }, 30_000);

  it("[SBC-12] beforeSendTransaction ném ⇒ không transaction nào đi", async () => {
    goi.hong.giaoDich = true;
    const r = await luot();
    expect(goi.hong.daNem).toContain("giaoDich");
    expect(demLoai(r.tu, "transaction")).toBe(0);
    expect(r.tat).not.toContain(MOI_HONG);
  }, 30_000);

  it("[SBC-13] beforeSendSpan ném ⇒ span bị tước, không mồi", async () => {
    goi.hong.span = true;
    const r = await luot();
    expect(goi.hong.daNem).toContain("span");
    expect(r.tat).toContain('"description":"[DA_CHE]"');
    expect(r.tat).not.toContain(MOI_HONG);
  }, 30_000);

  it("[SBC-14] beforeBreadcrumb ném ⇒ không thu breadcrumb, không ném vào app", async () => {
    goi.hong.crumb = true;
    const r = await luot();
    expect(goi.hong.daNem).toContain("crumb");
    expect(r.tat).not.toContain("vun-banh-mi p");
    expect(r.tat).not.toContain(MOI_HONG);
  }, 30_000);

  it("[SBC-15] createDsc ném ⇒ header envelope không mang tên giao dịch", async () => {
    goi.hong.dsc = true;
    const r = await luot();
    expect(goi.hong.daNem).toContain("dsc");
    expect(r.tat).not.toContain(MOI_HONG);
    for (const [dau] of goi.phong.slice(r.tu) as [{ trace?: { transaction?: string } }][]) expect(dau.trace?.transaction).toBeUndefined();
  }, 30_000);

  it("[SBC-16] thứ ngoài hook ném khi xử lý sự kiện ⇒ sự kiện nội bộ của SDK cũng không mang nội dung", async () => {
    let bat = true;
    Sentry.getGlobalScope().addEventProcessor((e) => {
      if (bat && e.exception?.values?.some((v) => v.value?.startsWith("loi "))) throw new Error(`bo-xu-ly-ngoai-hook ${MOI_HONG}`);
      return e;
    });
    try {
      const r = await luot();
      expect(r.tat).not.toContain(MOI_HONG);
      expect(r.tat).toContain("[sentry-internal]");
    } finally {
      bat = false;
    }
  }, 30_000);
});

describe("[SBC-C] dây nối instrumentation-client.ts", () => {
  const src = readFileSync(resolve(process.cwd(), "instrumentation-client.ts"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

  it("[SBC-20] không còn replay trong mã; tắt console + DOM ở nguồn", () => {
    expect(src).not.toMatch(/replayIntegration|replayCanvasIntegration|feedbackIntegration/);
    expect(src).toMatch(/replaysSessionSampleRate: 0,/);
    expect(src).toMatch(/replaysOnErrorSampleRate: 0,/);
    expect(src).toMatch(/breadcrumbsIntegration\(\{ console: false, dom: false \}\)/);
    expect(src).toMatch(/sendDefaultPii: false/);
    expect(src).toMatch(/sendClientReports: false/);
    expect(src).toMatch(/chanVanChuyen\(Sentry\.getClient\(\)\)/);
  });

  it("[SBC-22] mã vào bundle trình duyệt KHÔNG có lookbehind (Safari < 16.4: SyntaxError lúc nạp ⇒ chết cả chunk)", () => {
    const TEP = ["instrumentation-client.ts", "lib/security/loc-gui-sentry.ts", "lib/security/che-bi-mat.ts", "lib/observability/che-bi-mat.ts"];
    const noiBo = new Set<string>();
    for (const t of TEP) {
      const ma = readFileSync(resolve(process.cwd(), t), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      expect(ma.match(/\(\?<[=!]/g), t).toBeNull();
      for (const m of ma.matchAll(/(?:from|import\()\s*"(\.[^"]+)"/g)) noiBo.add(m[1]!);
    }
    // Thêm một import nội bộ vào đường này thì phải thêm tệp đó vào `TEP` ở trên.
    expect([...noiBo].sort()).toEqual(["./che-bi-mat", "./lib/observability/che-bi-mat", "./lib/security/che-bi-mat", "./lib/security/loc-gui-sentry"]);
  });

  it("[SBC-21] mọi hook đi qua allowlist trong try, và có chốt cuối", () => {
    const moc = [...src.matchAll(/\b(beforeSend|beforeSendTransaction|beforeSendSpan|beforeBreadcrumb)\(|\.on\("(createDsc|beforeSendEvent)"/g)];
    for (const [hook, ham] of [["beforeSend", "locSuKienGui("], ["beforeSendTransaction", "locSuKienGui("], ["beforeSendSpan", "locSpanGui("], ["beforeBreadcrumb", "locBreadcrumbGui("], ["createDsc", "locDscGui("]] as const) {
      const i = moc.findIndex((m) => (m[1] ?? m[2]) === hook);
      expect(i, `thiếu ${hook}`).toBeGreaterThanOrEqual(0);
      const doan = src.slice(moc[i]!.index, moc[i + 1]?.index);
      expect(doan, hook).toContain(ham);
      expect(doan, `${hook} phải tự bắt lỗi`).toMatch(/try \{[\s\S]*catch/);
    }
    expect(src).toMatch(/\.on\("beforeSendEvent", \(event, hint\) => chotCuoiTruocKhiGui\(event, hint\)\)/);
  });
});
