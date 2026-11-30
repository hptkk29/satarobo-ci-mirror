// lib/security/loc-gui-sentry.ts — CỬA RA DUY NHẤT của dữ liệu sang Sentry: ALLOWLIST, không phải danh sách cấm.
//
// Đo 30/11/2026 (next build + next start, máy thu Sentry giả 127.0.0.1) trên cấu hình cũ:
//   mật khẩu/SĐT trong thân (`request.data`), cookie PHIÊN, `code=`/`refresh_token=`/`password=` trên URL và Referer,
//   `t=`/`otp=`/`key=`/`sig=`, bí mật nằm trong đoạn đường, tên giao dịch trong header envelope.
// Che theo tên khoá/tham số không đóng được lớp lỗi này: mỗi đường mới là một tên mới. Nên ở đây chỉ những gì CÓ TÊN
// trong danh sách mới đi ra; trường lạ bị bỏ.
//
//   · Có cấu trúc (request, header, context, thuộc tính span, breadcrumb, stack frame): allowlist.
//   · URL (mọi nơi): bỏ HẾT query + fragment; đoạn đường không mang dạng tên route bị thay bằng ":x".
//   · Chữ tự do (message, giá trị exception, thông điệp breadcrumb): KHÔNG allowlist được ⇒ che theo MẪU và cắt ngắn.
//     ⚠️ Tên người, nội dung hồ sơ (DISC, sức khoẻ, học phí) viết thành câu trong chữ tự do thì mẫu KHÔNG nhận ra.
//
// Lớp "không thu ở NGUỒN" nằm ở các tệp `sentry.*.config.ts` / `instrumentation-client.ts`.
//
// ⚠️ THUẦN, chỉ import bộ che chung (cũng thuần): chạy ở cả Node, Edge và trình duyệt. Không lookbehind (Safari cũ).
// ⚠️ Hàm ở đây ĐƯỢC PHÉP ném. Mỗi hook gọi nó phải tự bắt và KHÔNG GỬI: để lỗi văng ra thì SDK tự gửi một sự kiện
//    nội bộ BỎ QUA `beforeSend`, mang theo nguyên `request` chưa lọc (@sentry/core client.js `_processEvent`).

import { cheBiMat, CHO_CHE } from "./che-bi-mat";

type Tui = Record<string, unknown>;

const laTui = (x: unknown): x is Tui => typeof x === "object" && x !== null && !Array.isArray(x);

/** Xoá khoá lạ trên đối tượng NGOÀI CÙNG (sự kiện/span của SDK). */
function giuKhoa(tui: Tui, giu: ReadonlySet<string>): void {
  for (const k of Object.keys(tui)) if (!giu.has(k)) delete tui[k];
}

/**
 * BẢN SAO chỉ gồm khoá được phép. Đối tượng lồng bên trong có thể là CHÍNH đối tượng của app (đối số `console.*`,
 * `data` của breadcrumb, cookie của request): sửa tại chỗ là làm hỏng dữ liệu app — bộ che cũ từng làm vậy
 * (đo 30/11/2026: `error.code` trong log của app thành "[DA_CHE]" chỉ khi Sentry bật). Không sửa, luôn chép.
 */
function chon(tui: Tui, giu: ReadonlySet<string>): Tui {
  const ra: Tui = {};
  for (const k of Object.keys(tui)) if (giu.has(k)) ra[k] = tui[k];
  return ra;
}

const tap = (s: string): ReadonlySet<string> => new Set(s.split(/\s+/).filter(Boolean));

// ─── Chữ tự do ──────────────────────────────────────────────────────────────

const DAI_TOI_DA = 300;

/** Sau các route này, đoạn kế tiếp LUÔN là bí mật, kể cả khi trông như tên route. */
const ROUTE_BI_MAT = ["thong-tin-hoa-don", "xac-thuc", "r", "chung-nhan"];
/** Cho chữ tự do. Đoạn dạng tham số (`[ma]`) và đoạn đã thay giữ nguyên. Không lookbehind. */
const MAU_SAU_BI_MAT = new RegExp(`(/(?:${ROUTE_BI_MAT.join("|")})/)(?!\\[|:x)[^\\s"'<>/?#]+`, "g");

const MAU_CHU: readonly [RegExp, string][] = [
  // JWT / JWE
  [/eyJ[A-Za-z0-9_-]{4,}(\.[A-Za-z0-9_-]*){2,4}/g, CHO_CHE],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, CHO_CHE],
  // `mật khẩu: x`, `otp=1`, `"secret":"y"`, `api_key y`…
  [/((?:pass(?:word|wd)?|pwd|mat_?khau|otp|pin|token|secret|api[_-]?key|authorization|code)["'`]?\s*(?:[:=]|\s)\s*["'`]?)[^\s"'`,;&}{)(]{3,}/gi, `$1${CHO_CHE}`],
  // SĐT Việt Nam (liền hoặc cách), CCCD/CMND
  [/(^|[^\d])(?:\+?84|0)(?:[ .-]?\d){9}(?!\d)/g, `$1${CHO_CHE}`],
  [/(^|[^\d])\d{12}(?!\d)/g, `$1${CHO_CHE}`],
  // Chuỗi ngẫu nhiên dài có cả chữ lẫn số: khoá, băm, mã phiên, cuid
  [/\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{24,}\b/g, CHO_CHE],
];

/**
 * Trần ĐẦU VÀO cho các mẫu che. Vài mẫu quét lại từ mỗi vị trí nên thời gian tăng theo BÌNH PHƯƠNG độ dài (đo
 * 30/11/2026: một từ 200 000 ký tự chiếm CPU 99 giây cho 3 lượt lọc ⇒ một thông điệp lỗi dài là treo cả tiến trình).
 */
const VAO_TOI_DA = 2000;
const DEM_CAT = 64;

/** Cắt TRƯỚC khi che mà không chẻ đôi bí mật: nửa đầu của một bí mật không còn khớp mẫu nên sẽ lọt. */
function catDauVao(s: string): string {
  if (s.length <= VAO_TOI_DA) return s;
  const luiVeKhoangTrang = (i: number) => {
    while (i > 0 && !/\s/.test(s.charAt(i - 1))) i--;
    return i;
  };
  // Lùi về ranh giới từ, rồi lùi thêm một đoạn đệm cho bí mật viết CÓ dấu cách (SĐT, `password: x`).
  const i = luiVeKhoangTrang(Math.max(0, luiVeKhoangTrang(VAO_TOI_DA) - DEM_CAT));
  return `${s.slice(0, i)}${CHO_CHE}`;
}

/** Che chữ tự do. Lỗi Prisma in cả đối số của câu truy vấn (dữ liệu người dùng) ⇒ chỉ giữ dòng đầu và dòng lý do. */
export function cheChuTuDo(s: string): string {
  let t = s;
  // Lặp CÓ TRẦN và chỉ soi phần đầu: bản không trần cũng tăng theo bình phương.
  if (/Invalid `[^`]{0,100}prisma[^`]{0,100}` invocation/i.test(t.slice(0, VAO_TOI_DA))) {
    const dong = t.split("\n").map((d) => d.trim()).filter(Boolean);
    const dau = dong.find((d) => /invocation/i.test(d)) ?? "";
    const cuoi = dong[dong.length - 1] ?? "";
    t = cuoi && cuoi !== dau ? `${dau} … ${cuoi}` : dau;
  }
  t = cheBiMat(catDauVao(t))
    // Mật khẩu trong chuỗi kết nối, MỌI lược đồ (postgresql://, redis://, amqp://…): bỏ cả phần trước `@` cuối của authority.
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/?#"'<>]*@/gi, `$1${CHO_CHE}@`)
    .replace(/https?:\/\/[^\s"'<>]+/g, (u) => locDuongDan(u))
    // URL TƯƠNG ĐỐI mang tham số nằm giữa câu. Chỉ khi có `?a=` — đường tệp trong thông điệp lỗi giữ nguyên.
    .replace(/(^|[\s"'(=])(\/[^\s"'<>?#]*\?[^\s"'<>=]*=[^\s"'<>]*)/g, (_m, dau: string, u: string) => dau + locDuongDan(u))
    // Bí mật nằm TRONG đoạn đường, kể cả khi đường đứng trần giữa câu (`SAU_LA_BI_MAT`).
    .replace(MAU_SAU_BI_MAT, "$1:x");
  for (const [mau, thay] of MAU_CHU) t = t.replace(mau, thay);
  return t.length > DAI_TOI_DA ? `${t.slice(0, DAI_TOI_DA)}…` : t;
}

// ─── URL / đường dẫn ────────────────────────────────────────────────────────

/** Đoạn đường được giữ: tên route (chữ thường + gạch), tham số dạng tên (`[ma]`), nhóm route, vài tệp hệ thống. */
const DOAN_GIU = /^(?:[a-z][a-z-]{0,39}|v\d{1,2}|\[{1,2}\.{0,3}[A-Za-z]+\]{1,2}|\([a-z-]+\)|_next|_not-found|_error|favicon\.ico|robots\.txt|sitemap\.xml|manifest\.json)$/;
const SAU_LA_BI_MAT: ReadonlySet<string> = new Set(ROUTE_BI_MAT);

/** `scheme://host/đường?query#frag` hoặc `/đường?…` → bỏ query + fragment, thay đoạn đường lạ. */
export function locDuongDan(u: string): string {
  const goc = /^([a-z][a-z0-9+.-]*:\/\/)([^/?#]*)/i.exec(u);
  const dau = goc ? `${goc[1]}${goc[2]!.replace(/^[^@]*@/, "")}` : "";
  const duong = (goc ? u.slice(goc[0].length) : u).split(/[?#]/)[0] ?? "";
  const doan = duong.split("/");
  const tinh = doan[1] === "_next" && doan[2] === "static"; // tên tệp build, không mang dữ liệu
  const ra = doan.map((d, i) => {
    if (d === "" || tinh) return d;
    const truoc = doan[i - 1] ?? "";
    if (SAU_LA_BI_MAT.has(truoc) && !d.startsWith("[")) return ":x";
    return DOAN_GIU.test(d) ? d : ":x";
  });
  return dau + ra.join("/");
}

/**
 * Tên giao dịch / mô tả span. Tên KẾT THÚC bằng một đường dẫn hay URL (`GET /a/b?c`, `pageload /a`, URL trần), chữ đứng
 * trước là gì cũng vậy: phần đường đi qua allowlist, phần chữ qua bộ che chữ. Còn lại là chữ (`middleware POST`).
 */
function locTen(s: string): string {
  const m = /^((?:[^\n]*?\s)?)((?:[a-z][a-z0-9+.-]*:\/\/|\/)\S*)$/i.exec(s);
  return m ? `${m[1] ? cheChuTuDo(m[1]) : ""}${locDuongDan(m[2]!)}` : cheChuTuDo(s);
}

/**
 * `filename`/`abs_path` của stack frame và `code_file` của debug_meta. Lỗi KHÔNG có stack (ném chuỗi, script nội tuyến)
 * thì SDK trình duyệt ghi nguyên `location.href` vào đây (đo trên build 30/11/2026: đoạn đường bí mật, `t=`, `otp=` đã
 * lọt). Đường tệp BUILD (`_next/static`, `_next/server` — SDK Next đổi frame server sang `app:///_next/server/…`) và
 * đường tệp trên máy chủ phải giữ nguyên để còn lần ra mã; chúng chỉ bị cắt query/fragment.
 */
function locDuongTep(s: string): string {
  if (/^blob:/i.test(s)) return `blob:${locDuongTep(s.slice(5))}`;
  const cat = s.split(/[?#]/)[0] ?? "";
  const url = /^([a-z][a-z0-9+.-]*:\/\/)([^/]*)(.*)$/i.exec(cat);
  if (url && !/^file:/i.test(cat)) {
    return /^\/_next\/(static|server)\//.test(url[3]!) ? `${url[1]}${url[2]!.replace(/^[^@]*@/, "")}${url[3]}` : locDuongDan(cat);
  }
  return cat.replace(MAU_SAU_BI_MAT, "$1:x");
}

function locKhung(f: Tui): Tui {
  // `chon` theo KHOA_FRAME bỏ `vars` (biến cục bộ).
  const ra = chon(f, KHOA_FRAME);
  if (typeof ra.filename === "string") ra.filename = locDuongTep(ra.filename);
  if (typeof ra.abs_path === "string") ra.abs_path = locDuongTep(ra.abs_path);
  return ra;
}

// ─── Allowlist theo cấu trúc ────────────────────────────────────────────────

const KHOA_SU_KIEN = tap(
  "event_id timestamp start_timestamp platform level type transaction transaction_info environment release dist sdk server_name logger exception message logentry request contexts spans breadcrumbs tags debug_meta measurements sdkProcessingMetadata",
);
const HEADER_GIU = tap("host user-agent content-type content-length accept next-action sec-fetch-site sec-fetch-mode sec-fetch-dest x-request-id");
const CONTEXT_GIU = tap("trace runtime os browser device app culture nextjs response react cloud_resource otel");
const KHOA_TRACE = tap("trace_id span_id parent_span_id op status origin data");
const KHOA_NEXTJS = tap("router_kind router_path route_type");
const KHOA_SPAN = tap("span_id trace_id parent_span_id start_timestamp timestamp op status origin description data is_segment segment_id exclusive_time measurements profile_id");
const THUOC_TINH_GIU = tap(
  "sentry.op sentry.origin sentry.source sentry.sample_rate sentry.sample_rand sentry.parentSampled sentry.segment.id sentry.segment.name.source otel.kind otel.status_code " +
    "http.method http.request.method http.status_code http.response.status_code http.response_content_length http.response.body.size http.response.size http.request.body.size " +
    "http.response_transfer_size http.decoded_response_content_length http.route next.route next.span_type next.rsc next.bubble " +
    "net.peer.name net.peer.port net.host.name net.host.port server.address server.port network.protocol.name network.protocol.version url.scheme type " +
    "db.system db.operation db.operation.name db.collection.name resource.render_blocking_status lcp.size sentry.exclusive_time",
);
/** Thuộc tính mang URL/đường dẫn/tên: giữ nhưng đi qua bộ lọc đường dẫn. */
const THUOC_TINH_URL = tap("url url.full url.path http.url http.target next.span_name sentry.segment.name navigation.from navigation.to lcp.url");
const KHOA_CRUMB = tap("type category level timestamp event_id message data");
const CRUMB_DATA_GIU = tap("method status_code status reason");
const CRUMB_DATA_URL = tap("url from to");
const KHOA_FRAME = tap("filename abs_path function module lineno colno in_app pre_context context_line post_context instruction_addr debug_id platform");
const TAG_GIU = tap("runtime handled mechanism level turbopack route");

const laVoHuong = (x: unknown) => typeof x === "string" || typeof x === "number" || typeof x === "boolean";

function locThuocTinh(tui: unknown): Tui {
  const ra: Tui = {};
  if (!laTui(tui)) return ra;
  for (const k of Object.keys(tui)) {
    const v = tui[k];
    if (THUOC_TINH_URL.has(k) && typeof v === "string") ra[k] = locTen(v);
    else if (!THUOC_TINH_GIU.has(k) || !laVoHuong(v)) continue;
    else if (typeof v !== "string") ra[k] = v;
    else ra[k] = k === "http.route" || k === "next.route" ? locDuongDan(v) : cheChuTuDo(v);
  }
  return ra;
}

/** Một span (JSON). Dùng cho `beforeSendSpan` và cho `spans[]` của transaction. */
export function locSpanGui<T extends object>(span: T): T {
  const s = span as Tui;
  giuKhoa(s, KHOA_SPAN);
  const op = typeof s.op === "string" ? s.op : "";
  // Span `ui.*` của trình duyệt (LCP, CLS, INP, tương tác): mô tả là BỘ CHỌN DOM kèm aria-label/title/alt ⇒ có thể là
  // tên học viên. Thay bằng chính `op` — các số đo không đổi.
  if (typeof s.description === "string") s.description = op.startsWith("ui.") ? op : locTen(s.description);
  if ("data" in s) s.data = locThuocTinh(s.data);
  return span;
}

/**
 * BẢN SAO đã lọc của một breadcrumb, hoặc `null` = không thu. Log console KHÔNG được thu: đó là chữ tự do kèm nguyên
 * đối tượng của app. Không bao giờ sửa đầu vào.
 */
export function locBreadcrumbGui<T extends object>(bc: T): T | null {
  const loai = typeof (bc as Tui).category === "string" ? ((bc as Tui).category as string) : "";
  if (loai === "console") return null;
  const b = chon(bc as Tui, KHOA_CRUMB);
  // `ui.*`: thông điệp là bộ chọn DOM kèm aria-label/title ⇒ có thể là tên học viên.
  if (loai.startsWith("ui.")) delete b.message;
  else if (typeof b.message === "string") b.message = locTen(b.message);
  if ("data" in b) {
    const d = b.data;
    const ra: Tui = {};
    if (laTui(d)) {
      for (const k of Object.keys(d)) {
        const v = d[k];
        if (CRUMB_DATA_URL.has(k) && typeof v === "string") ra[k] = locDuongDan(v);
        else if (CRUMB_DATA_GIU.has(k) && laVoHuong(v)) ra[k] = typeof v === "string" ? cheChuTuDo(v) : v;
      }
    }
    b.data = ra;
  }
  return b as T;
}

function locYeuCau(r: Tui): Tui {
  const ra = chon(r, tap("method url headers"));
  if (typeof ra.url === "string") ra.url = locDuongDan(ra.url);
  if (laTui(ra.headers)) {
    const h = ra.headers;
    ra.headers = Object.fromEntries(Object.keys(h).filter((k) => HEADER_GIU.has(k.toLowerCase())).map((k) => [k, h[k]]));
  }
  return ra;
}

function locNgoaiLe(goc: Tui): Tui {
  const ra = chon(goc, tap("values"));
  if (!Array.isArray(ra.values)) return ra;
  ra.values = (ra.values as unknown[]).filter(laTui).map((x) => {
    const v = chon(x, tap("type value mechanism stacktrace module thread_id"));
    if (typeof v.value === "string") v.value = cheChuTuDo(v.value);
    if (typeof v.type === "string") v.type = cheChuTuDo(v.type);
    if (laTui(v.mechanism)) v.mechanism = chon(v.mechanism, tap("type handled synthetic exception_id parent_id source is_exception_group"));
    if (laTui(v.stacktrace)) {
      const st = chon(v.stacktrace, tap("frames frames_omitted"));
      if (Array.isArray(st.frames)) st.frames = (st.frames as unknown[]).filter(laTui).map(locKhung);
      v.stacktrace = st;
    }
    return v;
  });
  return ra;
}

function locContexts(goc: Tui): Tui {
  const c = chon(goc, CONTEXT_GIU);
  if (laTui(c.trace)) {
    const t = chon(c.trace, KHOA_TRACE);
    if ("data" in t) t.data = locThuocTinh(t.data);
    c.trace = t;
  }
  if (laTui(c.nextjs)) {
    const n = chon(c.nextjs, KHOA_NEXTJS); // bỏ `request_path` (mang cả query)
    if (typeof n.router_path === "string") n.router_path = locDuongDan(n.router_path);
    c.nextjs = n;
  }
  if (laTui(c.response)) c.response = chon(c.response, tap("status_code body_size type"));
  if (laTui(c.react)) {
    const r = chon(c.react, tap("version componentStack type"));
    if (typeof r.componentStack === "string") r.componentStack = cheChuTuDo(r.componentStack);
    c.react = r;
  }
  if (laTui(c.culture)) c.culture = chon(c.culture, tap("type locale timezone calendar"));
  return c;
}

/**
 * Event lỗi HOẶC transaction. Sửa đối tượng NGOÀI CÙNG rồi trả lại chính nó (`sdkProcessingMetadata` giữ nguyên — SDK
 * cần nó để dựng envelope và không gửi nó đi); mọi đối tượng bên trong được THAY bằng bản sao đã lọc.
 */
export function locSuKienGui<T extends object>(suKien: T): T {
  const e = suKien as Tui;
  giuKhoa(e, KHOA_SU_KIEN); // bỏ user, extra, fingerprint, modules, threads, mọi khoá lạ
  if (typeof e.transaction === "string") e.transaction = locTen(e.transaction);
  if (typeof e.message === "string") e.message = cheChuTuDo(e.message);
  if (laTui(e.logentry)) {
    const l = chon(e.logentry, tap("message"));
    if (typeof l.message === "string") l.message = cheChuTuDo(l.message);
    e.logentry = l;
  }
  if (laTui(e.exception)) e.exception = locNgoaiLe(e.exception);
  if (laTui(e.request)) e.request = locYeuCau(e.request);
  if (laTui(e.tags)) {
    e.tags = Object.fromEntries(
      Object.entries(e.tags)
        .filter(([k, v]) => TAG_GIU.has(k) && laVoHuong(v))
        .map(([k, v]) => [k, typeof v !== "string" ? v : k === "route" ? locTen(v) : cheChuTuDo(v)]),
    );
  }
  if (laTui(e.debug_meta)) {
    const anh = e.debug_meta.images;
    e.debug_meta = Array.isArray(anh)
      ? {
          images: (anh as unknown[]).filter(laTui).map((x) => {
            const a = chon(x, tap("type debug_id code_file"));
            // Phải lọc CÙNG cách với `abs_path` của frame: Sentry ghép hai chỗ này để dịch sourcemap.
            if (typeof a.code_file === "string") a.code_file = locDuongTep(a.code_file);
            return a;
          }),
        }
      : {};
  }
  if (laTui(e.contexts)) e.contexts = locContexts(e.contexts);
  if (Array.isArray(e.spans)) e.spans = (e.spans as unknown[]).filter(laTui).map((x) => locSpanGui({ ...x }));
  if (Array.isArray(e.breadcrumbs)) e.breadcrumbs = (e.breadcrumbs as unknown[]).filter(laTui).map((x) => locBreadcrumbGui(x)).filter((x) => x !== null);
  return suKien;
}

const KHOA_KHUNG = tap("event_id timestamp start_timestamp platform level environment release sdk type sdkProcessingMetadata");

/** Chỉ còn khung: biết là CÓ sự cố, không mang theo một chữ nội dung nào. */
function tuocSuKien(e: Tui): void {
  for (const k of Object.keys(e)) if (!KHOA_KHUNG.has(k)) delete e[k];
  e.message = "[sentry-internal] loi trong duong xu ly su kien - noi dung da bo";
}

/**
 * CHỐT CUỐI — gắn vào `client.on("beforeSendEvent")`, chạy ngay trước khi SDK đóng envelope, cho MỌI sự kiện.
 *
 * Bắt buộc phải có: khi bộ xử lý/hook nào đó ném lỗi, SDK tự gửi một sự kiện nội bộ (`hint.data.__sentry__`) và BỎ QUA
 * TOÀN BỘ event processor lẫn `beforeSend` (@sentry/core `prepareEvent.js`, `client.js`), trong khi dữ liệu scope
 * (user, extra, breadcrumb) đã được gắn từ trước. Không hàm nào khác thấy được sự kiện đó.
 * `emit` không bọc try/catch và không huỷ được lượt gửi ⇒ hàm này không bao giờ ném: hỏng thì tước còn khung.
 */
export function chotCuoiTruocKhiGui(suKien: object, hint?: { attachments?: unknown[]; data?: unknown }): void {
  try {
    if (hint) hint.attachments = []; // tệp đính kèm được thêm vào envelope SAU bước này
    const noiBo = (hint?.data as { __sentry__?: unknown } | undefined)?.__sentry__ === true;
    if (noiBo) tuocSuKien(suKien as Tui);
    else locSuKienGui(suKien);
  } catch {
    tuocSuKien(suKien as Tui);
  }
}

/** Dynamic Sampling Context — đi trong HEADER envelope và header `baggage` gửi ra ngoài. */
export function locDscGui(dsc: { transaction?: string }): void {
  if (typeof dsc.transaction === "string") dsc.transaction = locTen(dsc.transaction);
}

// ─── Cửa PHONG BÌ: mặc định CHẶN ─────────────────────────────────────────────

/**
 * Loại item được phép rời máy: đúng những loại mà bộ lọc nội dung ở trên đã xử lý. Mọi loại khác (`session`,
 * `sessions`, `client_report`, `attachment`, `replay_*`, `feedback`, `profile*`, `log`, `check_in`… và loại mà bản
 * SDK sau thêm vào) bị CHẶN vì chưa chứng minh được là an toàn. `session` mang `did` (id/email người dùng) và IP.
 */
const LOAI_DUOC_GUI = tap("event transaction span");
const KHOA_HEADER_PHONG_BI = tap("event_id sent_at sdk dsn trace");
const KHOA_DSC = tap("trace_id public_key sample_rate sample_rand sampled environment release transaction org_id");

/** Phong bì đã lọc, hoặc `null` = không gửi gì. */
export function locPhongBi(phongBi: unknown): [Tui, unknown[]] | null {
  if (!Array.isArray(phongBi)) return null;
  const [dau, muc] = phongBi as unknown[];
  if (!laTui(dau) || !Array.isArray(muc)) return null;
  const giu = (muc as unknown[]).filter((m) => {
    if (!Array.isArray(m) || !laTui(m[0])) return false;
    const loai = m[0].type;
    return typeof loai === "string" && LOAI_DUOC_GUI.has(loai);
  });
  if (giu.length === 0) return null;
  const dauMoi = chon(dau, KHOA_HEADER_PHONG_BI);
  if (laTui(dauMoi.trace)) {
    const dsc = chon(dauMoi.trace, KHOA_DSC);
    locDscGui(dsc);
    dauMoi.trace = dsc;
  }
  return [dauMoi, giu];
}

/**
 * Bọc `transport.send` — điểm DUY NHẤT mà mọi đường gửi đều đi qua (`sendEnvelope` của client, và cả Replay vốn gọi
 * thẳng transport). Gọi ngay sau `Sentry.init`. Bộ lọc hỏng ⇒ KHÔNG gửi, không ném ra app.
 */
export function chanVanChuyen(client: { getTransport?: () => unknown } | undefined): void {
  const vc = client?.getTransport?.() as { send: (phongBi: unknown) => PromiseLike<object> } | undefined;
  if (!vc) return;
  const gui = vc.send.bind(vc);
  vc.send = (phongBi) => {
    let ban: unknown;
    try {
      ban = locPhongBi(phongBi);
    } catch {
      ban = null;
    }
    return ban ? gui(ban) : Promise.resolve({});
  };
}

const KHOA_SPAN_TOI_THIEU =["span_id", "trace_id", "parent_span_id", "start_timestamp", "timestamp", "is_segment", "segment_id"];

/**
 * Đường hỏng của `beforeSendSpan`: SDK GIỮ span gốc nếu hook trả `null`, nên phải trả một span đã tước hết.
 * Dựng đối tượng MỚI, chỉ đọc vài khoá định danh — để chính nó không thể ném.
 */
export function tuocSpan<T extends object>(span: T): T {
  const ra: Tui = { description: CHO_CHE, data: {} };
  for (const k of KHOA_SPAN_TOI_THIEU) {
    try {
      const v = (span as Tui)[k];
      if (v !== undefined) ra[k] = v;
    } catch {
      // bỏ khoá không đọc được
    }
  }
  return ra as T;
}
