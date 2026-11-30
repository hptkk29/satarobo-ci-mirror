/**
 * KHÔNG DỮ LIỆU NHẠY CẢM NÀO LÊN SENTRY (sự cố P0 30/11/2026).
 *
 * [SBT-A] chạy SDK THẬT với ĐÚNG `sentry.server.config.ts`, máy chủ HTTP thật và máy thu Sentry giả ở 127.0.0.1
 * (không gói tin nào rời máy). Mồi tổng hợp được rải theo LOẠI dữ liệu × VỊ TRÍ; soi đúng byte máy thu nhận.
 * Hai lớp được đo RIÊNG: nguồn (soi sự kiện trước `beforeSend`) và cửa ra (byte nhận được).
 *
 * ⚠️ Giới hạn đã biết, cố ý KHÔNG có ca nào khẳng định ngược lại: tên người / nội dung hồ sơ viết thành CÂU trong
 * thông điệp lỗi không nhận ra được bằng mẫu.
 */
import { createServer, get as httpGet, request as httpRequest, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { chanVanChuyen, cheChuTuDo, chotCuoiTruocKhiGui, locBreadcrumbGui, locDuongDan, locPhongBi, locSuKienGui, tuocSpan } from "./loc-gui-sentry";

// SDK thật + máy chủ thật: lần nạp đầu của @sentry/nextjs trên máy bận/đĩa chậm vượt trần mặc định 30 s (đo 30/11/2026).
const CHO_SDK_MS = 120_000;

/**
 * Ghép lúc chạy từ mảnh ngắn: bộ quét secret của gương CI coi chuỗi dài đặt cạnh tên như `token`/`apiKey` là khoá
 * thật và chặn cả ảnh chụp. Đây là mồi bịa; xử lý bằng cách sửa tệp test, KHÔNG nới luật quét (REL-06).
 */
const g = (...manh: string[]) => manh.join("");

/** Mồi TỔNG HỢP, mỗi thứ một giá trị riêng để biết cái nào lọt. */
const M = {
  matKhau: g("CanaryP", "w-7f3a9", "1"),
  matKhauCu: g("CanaryC", "u-1b2c3", "d"),
  matKhauMoi: g("CanaryM", "oi-4e5f", "6a"),
  sdt: g("0933555", "177"),
  email: g("phuhuyn", "h.moi@v", "idu.tes", "t"),
  cccd: g("0790990", "01234"),
  cookie: g("eyJhbGc", "iOiJkaX", "IifQ..c", "ookiePh", "ienGia0", "1234567", "89abcde", "f"),
  setCookie: g("setCook", "ieGia0a", "1b2c"),
  bearer: g("MoiBear", "er0a1b2", "c3d4e5f"),
  basic: g("TW9pQmF", "zaWMwYT", "FiMmMzZ", "DRl"),
  jwt: g("eyJhbGc", "iOiJIUz", "I1NiJ9.", "eyJzdWI", "iOiJtb2", "kifQ.ch", "uKyGia0", "a1b2c3d", "4e"),
  accessToken: g("MoiAcce", "ss0a1b2", "c3d"),
  refreshToken: g("MoiRefr", "esh0a1b", "2c3d"),
  otp: "918273",
  pin: "556677",
  resetToken: g("MoiRese", "t0a1b2c", "3d"),
  apiKey: g("MoiApiK", "ey0a1b2", "c3d"),
  webhookSecret: g("MoiWebh", "ook0a1b", "2c3d"),
  queryT: g("MoiTham", "SoT0a1b", "2c3d"),
  queryKey: g("MoiKhoa", "0a1b2c3", "d"),
  querySig: g("MoiChuK", "y0a1b2c", "3d"),
  oauthCode: g("MoiCode", "0a1b2c3", "d4e"),
  maTrenDuong: g("MaTrenD", "uong0a1", "b2c3d"),
  tenHocVien: g("Nguyen-", "Van-Moi", "-HocVie", "n"),
  disc: g("DiscMoi", "-ThienH", "uongD"),
  sucKhoe: g("SucKhoe", "Moi-DiU", "ngPhan"),
  hocPhi: g("HocPhiM", "oi-4500", "000"),
  thanhToan: g("ThanhTo", "anMoi-S", "TK00710", "00"),
  tepDinhKem: g("NoiDung", "TepDinh", "KemMoi"),
} as const;

const nghe = (s: Server) =>
  new Promise<number>((ok) => s.listen(0, "127.0.0.1", () => ok((s.address() as { port: number }).port)));
const dong = (s: Server) => new Promise<void>((ok) => s.close(() => ok()));
const conTrong = (chuoi: string) => Object.entries(M).filter(([, v]) => chuoi.includes(v)).map(([k]) => k);
/** Bỏ DÒNG MÃ NGUỒN của stack frame (chính tệp test này) khi soi CẤU TRÚC; ca soi mồi vẫn soi toàn bộ byte. */
const boDongMaNguon = (chuoi: string) => chuoi.replace(/"(pre_context|post_context)":\[("(?:[^"\\]|\\.)*",?)*\]|"context_line":"(?:[^"\\]|\\.)*"/g, '"_":0');

describe("[SBT-A] SDK thật + sentry.server.config.ts", () => {
  const nhanDuoc: string[] = [];
  const truocBeforeSend: { loai: string; coThan: boolean; coCookie: boolean; coQuery: boolean }[] = [];
  const doiTuongApp = { password: M.matKhau, token: M.accessToken, email: M.email, code: "DEPTH_ZERO_SELF_SIGNED_CERT" };
  const thanSdkDangGiu: unknown[] = [];
  let mayThu: Server;
  let ungDung: Server;
  let tat = "";

  beforeAll(async () => {
    mayThu = createServer((rq, rs) => {
      const ch: Buffer[] = [];
      rq.on("data", (c: Buffer) => ch.push(c));
      rq.on("end", () => {
        if (rq.url?.startsWith("/api/")) nhanDuoc.push(Buffer.concat(ch).toString("utf8"));
        rs.end("{}");
      });
    });
    const cong = await nghe(mayThu);
    vi.stubEnv("SENTRY_DSN", `http://khoagia@127.0.0.1:${cong}/1`);
    vi.spyOn(console, "log").mockImplementation(() => {});

    await import("../../sentry.server.config");
    const Sentry = await import("@sentry/nextjs");
    Sentry.getClient()!.addEventProcessor((e) => {
      truocBeforeSend.push({
        loai: e.type ?? "error",
        coThan: e.request?.data !== undefined,
        coCookie: e.request?.cookies !== undefined || e.request?.headers?.cookie !== undefined,
        coQuery: e.request?.query_string !== undefined,
      });
      return e;
    });

    // Máy chủ dựng SAU khi init (như `next start`): đọc HẾT thân rồi mới ném — đúng lúc SDK đã gom xong thân.
    ungDung = createServer((rq, rs) => {
      const ch: Buffer[] = [];
      rq.on("data", (c: Buffer) => ch.push(c));
      rq.on("end", () => {
        expect(Buffer.concat(ch).toString("utf8")).toContain(M.matKhau);
        // Bộ nghe `end` của SDK đăng ký trước bộ nghe này ⇒ nếu nó có chụp thân thì giờ đã nằm trong scope.
        thanSdkDangGiu.push(Sentry.getIsolationScope().getScopeData().sdkProcessingMetadata.normalizedRequest?.data);
        // Dữ liệu người dùng đi vào mọi "túi" mà app/SDK có thể dùng.
        Sentry.setUser({ id: M.maTrenDuong, email: M.email, username: M.sdt, ip_address: "203.0.113.9" });
        Sentry.setExtra("hoSo", { lop: [{ tenHocVien: M.tenHocVien, disc: M.disc, sucKhoe: M.sucKhoe }], matKhau: M.matKhauMoi });
        Sentry.setContext("hocPhi", { soTien: M.hocPhi, taiKhoan: M.thanhToan });
        Sentry.setTag("hocVien", M.tenHocVien);
        Sentry.addBreadcrumb({ category: "app", message: `gui ${M.email}`, data: { ten: M.tenHocVien, url: `/x?token=${M.resetToken}` } });
        Sentry.addBreadcrumb({ category: "ui.click", message: `button[aria-label="Xoa ${M.tenHocVien}"]` });
        Sentry.getCurrentScope().addAttachment({ filename: "ho-so.txt", data: M.tepDinhKem });
        console.log("dang nhap", doiTuongApp);
        Sentry.startSpan(
          { name: `GET /tai/${M.maTrenDuong}?t=${M.queryT}`, attributes: { "ghi.chu": M.sucKhoe, "db.statement": `select '${M.sdt}'`, "http.request.header.authorization": `Basic ${M.basic}` } },
          () => {},
        );
        // Gọi ra ngoài: URL mang bí mật đi vào span + breadcrumb của SDK.
        httpGet(`http://127.0.0.1:${cong}/ra-ngoai/${M.maTrenDuong}?apiKey=${M.apiKey}&t=${M.queryT}`, (r) => r.resume()).on("close", () => {
          Sentry.captureException(
            new Error(`loi-gia ${rq.method} sdt=${M.sdt} email ${M.email} cccd ${M.cccd} Authorization: Bearer ${M.bearer} jwt ${M.jwt} password=${M.matKhauCu} otp: ${M.otp} pin ${M.pin}`),
          );
          Sentry.captureException(
            new Error(`\nInvalid \`prisma.user.create()\` invocation:\n\n{ data: { name: "${M.tenHocVien}", note: "${M.sucKhoe}" } }\n\nUnique constraint failed on the fields: (\`phone\`)`),
          );
          rs.setHeader("set-cookie", `a=${M.setCookie}`);
          rs.end("ok");
        });
      });
    });
    const congApp = await nghe(ungDung);

    const truyVan = `access_token=${M.accessToken}&refresh_token=${M.refreshToken}&code=${M.oauthCode}&t=${M.queryT}&otp=${M.otp}&key=${M.queryKey}&sig=${M.querySig}&phone=${M.sdt}&email=${M.email}&password=${M.matKhau}`;
    const gui = (path: string, contentType: string, body: string) =>
      new Promise<void>((ok, hong) => {
        const r = httpRequest(
          {
            host: "127.0.0.1",
            port: congApp,
            method: "POST",
            path,
            headers: {
              "content-type": contentType,
              "content-length": Buffer.byteLength(body),
              "user-agent": "kiem-thu/1",
              cookie: `authjs.session-token=${M.cookie}`,
              authorization: `Bearer ${M.bearer}`,
              "proxy-authorization": `Basic ${M.basic}`,
              "x-api-key": M.apiKey,
              "x-webhook-secret": M.webhookSecret,
              "x-khoa-la-chua-ai-biet": M.queryKey,
              referer: `http://h/truoc/${M.maTrenDuong}?code=${M.oauthCode}`,
            },
          },
          (res) => {
            res.resume();
            res.on("end", () => ok());
          },
        );
        r.on("error", hong);
        r.end(body);
      });

    const bien = "----sbt";
    const phan = (ten: string, giaTri: string) => `--${bien}\r\nContent-Disposition: form-data; name="${ten}"\r\n\r\n${giaTri}\r\n`;
    await gui("/login", `multipart/form-data; boundary=${bien}`, `${phan("identifier", M.sdt)}${phan("password", M.matKhau)}--${bien}--\r\n`);
    await gui("/api/auth/callback/credentials", "application/x-www-form-urlencoded", new URLSearchParams({ identifier: M.sdt, password: M.matKhau }).toString());
    await gui("/doi-mat-khau", "application/json", JSON.stringify([{ a: { b: [{ password: M.matKhau, oldPassword: M.matKhauCu, newPassword: M.matKhauMoi, confirmPassword: M.matKhauMoi, otp: M.otp }] } }]));
    await gui(`/thong-tin-hoa-don/${M.maTrenDuong}?${truyVan}`, "text/plain", `password=${M.matKhau}`);

    // Mọi đường gửi KHÁC event/transaction mà SDK (hoặc mã sau này) có thể dùng.
    Sentry.startSession();
    Sentry.captureSession();
    Sentry.endSession();
    Sentry.captureFeedback({ message: M.tenHocVien, email: M.email });
    for (const loai of ["session", "sessions", "client_report", "replay_event", "attachment", "check_in", "log", "loai_la_chua_ai_biet"]) {
      await Sentry.getClient()!.sendEnvelope([{}, [[{ type: loai }, { noiDung: M.sucKhoe, did: M.email }]]] as never);
    }

    await Sentry.flush(5000);
    await vi.waitFor(() => expect(nhanDuoc.join("").match(/"type":"transaction"/g)?.length ?? 0).toBeGreaterThanOrEqual(4), { timeout: 30_000 });
    await Sentry.flush(5000);
    tat = nhanDuoc.join("\n");
  }, CHO_SDK_MS);

  afterAll(async () => {
    const Sentry = await import("@sentry/nextjs");
    await Sentry.close(2000);
    await Promise.all([dong(mayThu), dong(ungDung)]);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("[SBT-01] đối chứng dương: vẫn nhận event lỗi + transaction, còn giữ thứ cần để giám sát", () => {
    expect(tat.match(/"type":"event"/g)?.length ?? 0).toBeGreaterThanOrEqual(8);
    expect(tat.match(/"type":"transaction"/g)?.length ?? 0).toBeGreaterThanOrEqual(4);
    for (const can of ['"type":"Error"', "loi-gia POST", '"stacktrace"', '"lineno"', '"method":"POST"', "/api/auth/callback/credentials", "kiem-thu/1", "Unique constraint failed", '"trace_id"', '"start_timestamp"']) {
      expect(tat, can).toContain(can);
    }
  });

  it("[SBT-02] NGUỒN: SDK không thu thân, cookie, query_string — trước cả beforeSend", () => {
    expect(truocBeforeSend.filter((x) => x.loai === "error").length).toBeGreaterThanOrEqual(8);
    expect(truocBeforeSend.filter((x) => x.loai === "transaction").length).toBeGreaterThanOrEqual(4);
    expect(truocBeforeSend.filter((x) => x.coThan || x.coCookie || x.coQuery)).toEqual([]);
  });

  it("[SBT-16] NGUỒN: SDK không CHỤP thân vào bộ nhớ (độc lập với việc có gắn vào sự kiện hay không)", () => {
    expect(thanSdkDangGiu).toHaveLength(4);
    expect(thanSdkDangGiu.filter((x) => x !== undefined)).toEqual([]);
  });

  it("[SBT-03] CỬA RA: không mồi nào trong byte nào máy thu nhận", () => {
    expect(conTrong(tat)).toEqual([]);
  });

  it("[SBT-08] CỬA RA: không còn user, extra, context lạ, tag lạ, breadcrumb console, tệp đính kèm, biến cục bộ, query", () => {
    const cauTruc = boDongMaNguon(tat);
    for (const cam of ['"user":{', '"extra":', '"hocPhi":', '"hocVien":', '"category":"console"', '"type":"attachment"', '"vars":', '"query_string"', "db.statement", "x-khoa-la-chua-ai-biet", '"referer"', '"cookie"']) {
      expect(cauTruc.includes(cam), cam).toBe(false);
    }
    // Mọi trường mang URL: không còn `?`. (Không soi cả chuỗi: `context_line` là dòng MÃ NGUỒN, có dấu `?` hợp lệ.)
    const coTruyVan: string[] = [];
    const di = (x: unknown, khoa: string) => {
      if (typeof x === "string") {
        if (/^(url|url\.full|url\.path|http\.url|http\.target|description|transaction|from|to)$/.test(khoa) && x.includes("?")) coTruyVan.push(`${khoa}=${x}`);
      } else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) di(v, k);
    };
    let soDong = 0;
    for (const dongChu of tat.split("\n")) {
      try {
        di(JSON.parse(dongChu), "");
        soDong++;
      } catch {
        // dòng không phải JSON
      }
    }
    expect(soDong).toBeGreaterThan(20);
    expect(coTruyVan).toEqual([]);
  });

  it("[SBT-22] MẶC ĐỊNH CHẶN: máy thu không nhận loại envelope nào ngoài event/transaction/span", () => {
    for (const loai of ["session", "sessions", "client_report", "replay_event", "attachment", "check_in", "log", "feedback", "loai_la_chua_ai_biet"]) {
      expect(tat.includes(`{"type":"${loai}"`), loai).toBe(false);
    }
    expect(tat).not.toContain('"did":');
  });

  it("[SBT-11] đối tượng app đưa vào console.* KHÔNG bị Sentry sửa", () => {
    expect(doiTuongApp).toEqual({ password: M.matKhau, token: M.accessToken, email: M.email, code: "DEPTH_ZERO_SELF_SIGNED_CERT" });
  });
});

describe("[SBT-B] bộ lọc allowlist (thuần)", () => {
  it("[SBT-04] sự kiện: bỏ mọi khoá lạ; request chỉ còn method + url đã lọc + header trong danh sách", () => {
    const ra = locSuKienGui({
      user: { id: "u1" },
      extra: { a: 1 },
      khoaMoiCuaSdk: { gi: "do" },
      request: { method: "POST", url: "https://h/portal/hoc-phi?token=x#y", data: "d", cookies: { a: "b" }, query_string: "token=x", env: { A: "1" }, headers: { Cookie: "c", "User-Agent": "ua", "x-la": "v" } },
    }) as Record<string, unknown>;
    expect(ra).toEqual({ request: { method: "POST", url: "https://h/portal/hoc-phi", headers: { "User-Agent": "ua" } } });
  });

  it("[SBT-09] đường dẫn: tên route giữ, đoạn mang dữ liệu thay ':x', query/fragment bỏ", () => {
    expect(locDuongDan("https://u:p@satarobo.vn/portal/lich-hoc?x=1#z")).toBe("https://satarobo.vn/portal/lich-hoc");
    expect(locDuongDan("/api/auth/callback/credentials")).toBe("/api/auth/callback/credentials");
    expect(locDuongDan("/r/[token]")).toBe("/r/[token]");
    expect(locDuongDan("/thong-tin-hoa-don/abcdef")).toBe("/thong-tin-hoa-don/:x");
    expect(locDuongDan("/xac-thuc/abc")).toBe("/xac-thuc/:x");
    expect(locDuongDan("/admin/students/cm1abc23def456/ho-so")).toBe("/admin/students/:x/ho-so");
    expect(locDuongDan("/media/Nguyen_Van_A.jpg")).toBe("/media/:x");
    expect(locDuongDan("/api/ai-lead-agent/v1/heartbeats")).toBe("/api/ai-lead-agent/v1/heartbeats");
    expect(locDuongDan("/_next/static/chunks/0a1b2c.js")).toBe("/_next/static/chunks/0a1b2c.js");
  });

  it("[SBT-10] chữ tự do: che theo mẫu, cắt ngắn; lỗi Prisma chỉ giữ dòng đầu và dòng lý do; chữ thường giữ", () => {
    expect(cheChuTuDo("Không tìm thấy lớp học của cơ sở")).toBe("Không tìm thấy lớp học của cơ sở");
    expect(cheChuTuDo("gửi tới 0905 123 456 và 84905123456")).toBe("gửi tới [DA_CHE] và [DA_CHE]");
    expect(cheChuTuDo('{"password":"abc12345"} secret=zzz999')).not.toMatch(/abc12345|zzz999/);
    expect(cheChuTuDo("x".repeat(5) + " " + "y".repeat(400)).length).toBeLessThanOrEqual(301);
    expect(cheChuTuDo("Invalid `prisma.lead.create()` invocation:\n\n{ data: { ten: 'An' } }\n\nArgument `x` is missing.")).toBe(
      "Invalid `prisma.lead.create()` invocation: … Argument `x` is missing.",
    );
  });

  it("[SBT-17] chữ tự do: mật khẩu trong chuỗi kết nối MỌI lược đồ, và tham số trên URL tương đối giữa câu", () => {
    for (const [vao, moi] of [
      ["Can't connect postgresql://app_user:MatKhauDbGia99@db:5432/satarobo", "MatKhauDbGia99"],
      ["redis://:MatKhauRedisGia@cache:6379 timeout", "MatKhauRedisGia"],
      ["amqp://u:Mat@KhauMqGia@localhost/vhost", "KhauMqGia"],
      ["render failed for /goc-gia-dinh/qua/mo?t=QuaGia12", "QuaGia12"],
      ["GET /cham-cong/checkin?c=CS1&t=QrGia789 loi", "QrGia789"],
    ] as const) {
      expect(cheChuTuDo(vao), vao).not.toContain(moi);
    }
    // Đối chứng: chữ còn đủ để điều tra; đường tệp không có tham số giữ nguyên.
    expect(cheChuTuDo("Can't connect postgresql://app_user:MatKhauDbGia99@db:5432/satarobo")).toContain("@db:5432");
    expect(cheChuTuDo("ENOENT: /app/.next/server/chunks/x.js")).toBe("ENOENT: /app/.next/server/chunks/x.js");
    expect(cheChuTuDo("Bạn có chắc? a/b = c")).toBe("Bạn có chắc? a/b = c");
  });

  it("[SBT-18] bí mật TRONG đoạn đường: tên có tiền tố bất kỳ, và đường dẫn trần nằm giữa chữ tự do", () => {
    const ra = locSuKienGui({ transaction: "pageload /r/MaTienTo123", spans: [{ description: "xu ly /thong-tin-hoa-don/MaSpan456", op: "function" }] }) as unknown as { transaction: string; spans: { description: string }[] };
    expect(ra.transaction).toBe("pageload /r/:x");
    expect(ra.spans[0]!.description).toBe("xu ly /thong-tin-hoa-don/:x");
    expect(cheChuTuDo("khong mo duoc /xac-thuc/MaChu789 cho khach")).toBe("khong mo duoc /xac-thuc/:x cho khach");
    expect(cheChuTuDo("xem https://h/chung-nhan/MaUrl000/pdf")).not.toContain("MaUrl000");
    expect(cheChuTuDo("route /r/[token] loi")).toBe("route /r/[token] loi");
  });

  it("[SBT-19] span ui.* của trình duyệt: mô tả là bộ chọn DOM ⇒ thay bằng op; thuộc tính bộ chọn bị bỏ", () => {
    const ra = locSuKienGui({ spans: [{ op: "ui.webvital.lcp", description: 'img[alt="Ten Hoc Vien"]', data: { "lcp.element": 'p[title="A"]', "cls.source.1": 'div[aria-label="B"]', "lcp.size": 9 } }] }) as unknown as { spans: unknown[] };
    expect(ra.spans).toEqual([{ op: "ui.webvital.lcp", description: "ui.webvital.lcp", data: { "lcp.size": 9 } }]);
  });

  it("[SBT-25] stack frame và debug_meta: URL (kể cả app://, blob:) bỏ query/fragment/đoạn đường; đường tệp máy chủ giữ nguyên", () => {
    const khung = (f: string) => ({ filename: f, abs_path: f });
    const vao = [
      "https://h/xac-thuc/MaKhung111?t=MoiKhungT222#MoiKhungF333",
      "app:///thong-tin-hoa-don/MaKhung444?otp=MoiKhungO555",
      "blob:https://h/MaKhung666?x=1",
      "/goc-gia-dinh/qua/mo?t=MoiKhungT777",
      "/xac-thuc/MaKhung888",
      "https://h/_next/static/chunks/0a1b2c.js?dpl=MoiDpl999",
    ];
    const giu = ["app:///_next/server/chunks/ssr/[root-of-the-server]__0a1b2c._.js", "app:///_next/static/chunks/9f8e7d.js", "/app/.next/server/chunks/ssr/[root]_a1.js", "E:\\du-an\\.next\\server\\app\\page.js", "node:internal/process/task_queues", "<anonymous>"];
    const ra = locSuKienGui({
      exception: { values: [{ type: "Error", stacktrace: { frames: [...vao, ...giu].map(khung) } }] },
      debug_meta: { images: [{ type: "sourcemap", debug_id: "d1", code_file: "https://h/xac-thuc/MaKhung000?t=MoiAnhT111", la: "MoiAnhLa222" }] },
    });
    const chuoi = JSON.stringify(ra);
    expect(chuoi).not.toMatch(/MaKhung|MoiKhung|MoiDpl|MoiAnh/);
    const frames = (ra as unknown as { exception: { values: { stacktrace: { frames: { filename: string; abs_path: string }[] } }[] } }).exception.values[0]!.stacktrace.frames;
    expect(frames.slice(vao.length).map((f) => f.filename)).toEqual(giu);
    expect(frames[5]!.filename).toBe("https://h/_next/static/chunks/0a1b2c.js");
    expect(frames[5]!.abs_path).toBe(frames[5]!.filename);
    expect((ra as unknown as { debug_meta: unknown }).debug_meta).toEqual({ images: [{ type: "sourcemap", debug_id: "d1", code_file: "https://h/xac-thuc/:x" }] });
  });

  it("[SBT-26] tag dạng chuỗi và React componentStack cũng qua bộ lọc", () => {
    const ra = locSuKienGui({
      tags: { route: "/xac-thuc/MaTag111?t=MoiTagT222", handled: "yes", mechanism: "otp=MoiTagO333", turbopack: true },
      contexts: { react: { version: "19", componentStack: "at A (https://h/xac-thuc/MaStack444?t=MoiStackT555:1:2)" } },
    });
    expect(JSON.stringify(ra)).not.toMatch(/MaTag|MoiTag|MaStack|MoiStack/);
    expect((ra as unknown as { tags: Record<string, unknown> }).tags).toMatchObject({ route: "/xac-thuc/:x", handled: "yes", turbopack: true });
  });

  it("[SBT-12] breadcrumb: console không thu; ui.* mất thông điệp; không sửa đối tượng đầu vào", () => {
    expect(locBreadcrumbGui({ category: "console", message: "m" })).toBeNull();
    const goc = { category: "fetch", data: { url: "https://h/a?t=1", method: "GET", body: "b" }, la: 1 };
    const chup = structuredClone(goc);
    expect(locBreadcrumbGui(goc)).toEqual({ category: "fetch", data: { url: "https://h/a", method: "GET" } });
    expect(goc).toEqual(chup);
    expect(locBreadcrumbGui({ category: "ui.click", message: 'a[title="Tên"]' })).toEqual({ category: "ui.click" });
  });

  it("[SBT-13] đường hỏng của span: chỉ còn định danh và thời gian, kể cả khi đọc một khoá bị ném", () => {
    const span = { span_id: "s", trace_id: "t", description: "bi mat", data: { a: "bi mat" }, start_timestamp: 1 };
    Object.defineProperty(span, "parent_span_id", { enumerable: true, get: () => { throw new Error("x"); } });
    expect(tuocSpan(span)).toEqual({ span_id: "s", trace_id: "t", start_timestamp: 1, description: "[DA_CHE]", data: {} });
  });

  it("[SBT-06] sự kiện không có request/span giữ phần được phép", () => {
    expect(locSuKienGui({ message: "m", level: "error" })).toEqual({ message: "m", level: "error" });
  });
});

/** Chép từ kiểu `EnvelopeItemType` của @sentry/core 10.53.1 (`types/envelope.d.ts`). */
const LOAI_CUA_SDK = [
  "client_report", "user_report", "feedback", "session", "sessions", "transaction", "attachment", "event", "profile", "profile_chunk",
  "replay_event", "replay_recording", "check_in", "span", "log", "metric", "trace_metric", "raw_security",
];

describe("[SBT-E] cửa phong bì: MẶC ĐỊNH CHẶN theo loại", () => {
  it("[SBT-20] chỉ event/transaction/span qua được; loại mới chưa ai biết bị chặn; header chỉ còn khoá được phép", () => {
    for (const loai of [...LOAI_CUA_SDK, "loai_la_chua_ai_biet", undefined]) {
      const ra = locPhongBi([{ event_id: "e" }, [[{ type: loai }, { a: 1 }]]]);
      expect(ra !== null, String(loai)).toBe(["event", "transaction", "span"].includes(String(loai)));
    }
    const ra = locPhongBi([
      { event_id: "e", sent_at: "s", sdk: { name: "n" }, dsn: "d", user: { email: "x@y.vn" }, trace: { trace_id: "t", public_key: "k", transaction: "GET /r/MaDsc999?t=1", replay_id: "rp", user_segment: "vip" } },
      [[{ type: "attachment" }, "bi mat"], [{ type: "event" }, { event_id: "e" }], [{ type: "client_report" }, { x: 1 }]],
    ]);
    expect(ra).toEqual([
      { event_id: "e", sent_at: "s", sdk: { name: "n" }, dsn: "d", trace: { trace_id: "t", public_key: "k", transaction: "GET /r/:x" } },
      [[{ type: "event" }, { event_id: "e" }]],
    ]);
    for (const hong of [null, "chuoi", [], [{}], [{}, "x"], [{}, [null]]]) expect(locPhongBi(hong), JSON.stringify(hong)).toBeNull();
  });

  it("[SBT-23] bọc transport: chỉ gửi bản đã lọc; bộ lọc ném ⇒ KHÔNG gửi gì và không ném ra app", async () => {
    const daGui: unknown[] = [];
    const vc = { send: async (pb: unknown) => (daGui.push(pb), { statusCode: 200 }) };
    chanVanChuyen({ getTransport: () => vc });
    await vc.send([{}, [[{ type: "session" }, { did: "x" }]]]);
    expect(daGui).toEqual([]);
    const no = [{}, [[{ get type(): string { throw new Error("hong"); } }, {}]]];
    await expect(Promise.resolve(vc.send(no))).resolves.toEqual({});
    expect(daGui).toEqual([]);
    await vc.send([{}, [[{ type: "event" }, { event_id: "e" }]]]);
    expect(daGui).toHaveLength(1);
    expect(() => chanVanChuyen(undefined)).not.toThrow();
  });
});

describe("[SBT-F] hiệu năng: chữ dài không được làm nghẽn tiến trình", () => {
  const n = 200_000;
  const DOC_HAI: [string, string][] = [
    ["một từ dài", "a".repeat(n)],
    ["a- lặp", "a-".repeat(n / 2)],
    ["code + khoảng trắng", "code" + " ".repeat(n)],
    ["chữ số xen chữ", "a1".repeat(n / 2)],
    ["gần giống email", "a".repeat(n / 2) + "@" + "a.".repeat(n / 4)],
    ["gần giống JWT", "eyJaaaa".repeat(Math.floor(n / 7))],
    ["gần giống lỗi Prisma", "Invalid `" + "prisma".repeat(Math.floor(n / 6))],
    ["đường dẫn có dấu cách", "a /x ".repeat(n / 5)],
  ];

  it("[SBT-21] 200 000 ký tự: lọc chữ tự do, tên giao dịch và thông điệp xong trong 450 ms mỗi mẫu", () => {
    const cham: string[] = [];
    for (const [ten, s] of DOC_HAI) {
      const t = performance.now();
      const ra = cheChuTuDo(s);
      locSuKienGui({ transaction: `GET ${s}`, message: s });
      const ms = performance.now() - t;
      expect(ra.length, ten).toBeLessThanOrEqual(301);
      if (ms > 450) cham.push(`${ten}: ${Math.round(ms)} ms cho 3 lượt`);
      if (ms > 5000) break; // đã đủ kết luận, không đốt thêm thời gian
    }
    expect(cham).toEqual([]);
  }, 600_000);

  it("[SBT-24] cắt đầu vào KHÔNG chẻ đôi bí mật rồi để nửa đầu lọt ra", () => {
    // Một khối dài bị che thành vài ký tự, kéo phần đuôi lọt vào 300 ký tự đầu ra.
    const khoi = "eyJ" + "a".repeat(10) + "." + "b".repeat(1900) + ".c";
    const lot: string[] = [];
    for (let lech = -60; lech <= 60; lech += 3) {
      for (const duoi of ["postgresql://u:MatKhauBienCat99@db/x", "gọi 0933 555 144 ngay", "password=MatKhauBienCat99"]) {
        const dem = " ".repeat(Math.max(1, 2000 - khoi.length - 15 + lech));
        const ra = cheChuTuDo(`${khoi}${dem}${duoi} ${"z ".repeat(500)}`);
        if (/MatKhauB|0933 555/.test(ra)) lot.push(`${lech} ${duoi}`);
      }
    }
    expect(lot).toEqual([]);
  });
});

describe("[SBT-C] dây nối vào cấu hình", () => {
  const doc = (p: string) =>
    readFileSync(resolve(process.cwd(), p), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");

  it.each(["sentry.server.config.ts", "sentry.edge.config.ts"])("[SBT-07] %s: mọi hook đi qua allowlist, trong try; nguồn không thu", (tep) => {
    const src = doc(tep);
    const moc = [...src.matchAll(/\b(beforeSend|beforeSendTransaction|beforeSendSpan|beforeBreadcrumb)\(|\.on\("(createDsc|beforeSendEvent)"/g)];
    const doan = (ten: string) => {
      const i = moc.findIndex((m) => (m[1] ?? m[2]) === ten);
      expect(i, `${tep}: thiếu ${ten}`).toBeGreaterThanOrEqual(0);
      return src.slice(moc[i]!.index, moc[i + 1]?.index);
    };
    for (const [hook, ham] of [["beforeSend", "locSuKienGui("], ["beforeSendTransaction", "locSuKienGui("], ["beforeSendSpan", "locSpanGui("], ["beforeBreadcrumb", "locBreadcrumbGui("], ["createDsc", "locDscGui("]] as const) {
      expect(doan(hook), `${tep}: ${hook}`).toContain(ham);
      expect(doan(hook), `${tep}: ${hook} phải tự bắt lỗi`).toMatch(/try \{[\s\S]*catch/);
    }
    expect(src).toMatch(/"Console"/);
    expect(src).toMatch(/requestDataIntegration\(\{ include: \{ cookies: false, data: false, query_string: false, ip: false,/);
    expect(src).toMatch(/sendDefaultPii: false/);
    expect(src, `${tep}: không gửi client_report`).toMatch(/sendClientReports: false/);
    expect(src, `${tep}: cửa phong bì`).toMatch(/chanVanChuyen\(Sentry\.getClient\(\)\)/);
    if (tep === "sentry.server.config.ts") {
      expect(src).toMatch(/"ProcessSession"/);
      expect(src).toMatch(/trackIncomingRequestsAsSessions: false/);
    }
    expect(src, `${tep}: chốt cuối`).toMatch(/\.on\("beforeSendEvent", \(event, hint\) => chotCuoiTruocKhiGui\(event, hint\)\)/);
  });
});

describe("[SBT-D] chốt cuối beforeSendEvent (thuần)", () => {
  it("[SBT-14] sự kiện nội bộ của SDK ⇒ tước còn khung; tệp đính kèm bị gỡ", () => {
    const e = { event_id: "a", level: "error", user: { email: "x" }, exception: { values: [{ value: "bi mat" }] }, breadcrumbs: [{ message: "bi mat" }], extra: { a: 1 } } as Record<string, unknown>;
    const hint = { data: { __sentry__: true }, attachments: [{ data: "bi mat" }] };
    chotCuoiTruocKhiGui(e, hint);
    expect(Object.keys(e).sort()).toEqual(["event_id", "level", "message"]);
    expect(JSON.stringify(e)).not.toContain("bi mat");
    expect(hint.attachments).toEqual([]);
  });

  it("[SBT-15] bộ lọc ném giữa chừng ⇒ không ném ra ngoài, sự kiện bị tước còn khung", () => {
    const e = { event_id: "a", request: { method: "GET" } } as Record<string, unknown>;
    Object.defineProperty(e, "exception", { enumerable: true, configurable: true, get: () => { throw new Error("hong"); } });
    expect(() => chotCuoiTruocKhiGui(e)).not.toThrow();
    expect(Object.keys(e).sort()).toEqual(["event_id", "message"]);
  });
});
