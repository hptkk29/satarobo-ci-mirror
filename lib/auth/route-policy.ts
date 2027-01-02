import type { Role } from "@prisma/client";
import {
  isTeacherSiteEnabled,
  isCommonLoginAtRootEnabled,
  isElearningEnabled,
  isGocGiaDinhV2Enabled,
} from "@/lib/flags";

/**
 * Host-based access control — PURE decision layer (no NextRequest dependency).
 *
 * 5 subdomain · 8 role. Quy tắc truy cập theo HOST (tầng 1):
 *  - 7 role staff (mọi role TRỪ PARENT): vào được admin host; CẤM portal host.
 *  - PARENT: vào được portal host; CẤM admin host.
 *  - TEACHER (L5, flag `TEACHER_SITE_ENABLED`): vào được teacher host
 *    (`giaovien.satarobo.vn` — phiếu BGĐ câu 7, 04/07/2026); role khác vào
 *    teacher host bị đá về khu của họ. Flag OFF → teacher host bounce về admin
 *    (GV tiếp tục dùng admin, KHÔNG đổi hành vi hiện tại).
 *  - Sale host (`sale.satarobo.vn`): biểu mẫu tĩnh CÔNG KHAI đã **NGHỈ**
 *    (22/08/2026). Địa chỉ nhập khách duy nhất nay là
 *    `satarobo.vn/nhap-khach-hang` — có đăng nhập, mã NV lấy từ phiên. Host này
 *    chỉ còn đá 307 về đó khi cờ `SALE_SITE_ENABLED` TẮT; cờ BẬT thì nó phục vụ
 *    site Sale (`app/(sale)`) cho Sale THUẦN.
 *  - Chưa login + route bảo vệ: redirect /login GIỮ NGUYÊN host đang đứng.
 *  - Public host: ai cũng vào; route /admin|/portal lọt vào → đá về đúng host.
 *
 * Tầng 2 (feature permission: ai xem lương, ai xoá lead...) nằm ở
 * `lib/auth/permissions.ts` — KHÔNG thuộc phạm vi file này.
 *
 * proxy.ts (middleware) chỉ đọc host/pathname/session rồi gọi `decideRoute()`
 * và thực thi `RouteDecision`. Toàn bộ logic quyết định được test bằng
 * `route-policy.test.ts` (bảng tổ hợp host × role × sessionValid).
 *
 * ⚠️ L5 WIRING CÒN THIẾU (PR proxy riêng, đi cùng ticket DNS/Vercel — KHÔNG làm
 * trong PR này vì proxy.ts đang khoá): (1) `detectHost()` map
 * `giaovien.satarobo.vn` → "teacher"; (2) thêm `teacher: GIAOVIEN_HOST` vào
 * `HOST_BY_KIND`; (3) mở rộng union `RouteDecision.redirectHost.host` thêm
 * "teacher" + rule "TEACHER-only trên admin host (flag ON) → redirectHost
 * teacher". Trước khi wiring, host giaovien rơi vào nhánh `unknown` của proxy —
 * decideRoute chưa nhận hostKind "teacher" từ production.
 */

export type HostKind =
  | "public"
  | "admin"
  | "portal"
  | "teacher"
  | "elearning"
  | "sale"
  | "vercel"
  | "unknown";

/** `null` = chưa login. */
export type MaybeRole = Role | null;

export type RouteDecision =
  | { type: "next" }
  /** FA W5 — từ chối thẳng (API của PH còn bị buộc đổi mật khẩu): KHÔNG redirect vì client là `fetch`/Server Action, không phải trình duyệt điều hướng. */
  | { type: "deny"; status: 403 }
  | { type: "rewrite"; path: string }
  | { type: "redirectPath"; path: string; callbackUrl?: string; reason?: string }
  | {
      type: "redirectHost";
      host: "admin" | "portal" | "public" | "sale" | "teacher" | "elearning";
      path: string;
      status: 307 | 308;
    };

export interface RouteInput {
  hostKind: HostKind;
  pathname: string;
  /** Vai trò CHÍNH; `null` nếu chưa login. */
  role: MaybeRole;
  /** Đợt 3B — tất cả vai trò (union). Trống/bỏ → suy ra từ `role`. */
  roles?: MaybeRole[];
  /** `false` nếu deactivated / tokenVersion mismatch / không có session. */
  sessionValid: boolean;
  /**
   * L5 — flag site giáo viên. Bỏ trống → đọc env `TEACHER_SITE_ENABLED`
   * (mặc định OFF). Test truyền tường minh để không phụ thuộc env.
   */
  teacherSiteEnabled?: boolean;
  /**
   * F4 (Q41) — cổng login chung ở public host. Bỏ trống → đọc env
   * `COMMON_LOGIN_AT_ROOT` (mặc định OFF → giữ 308 sang admin). Test truyền tường minh.
   */
  commonLoginAtRoot?: boolean;
  /**
   * EL-01 — cờ khu đào tạo nội bộ. Bỏ trống → đọc env `ELEARNING_ENABLED`
   * (mặc định OFF). Test truyền tường minh để không phụ thuộc env.
   */
  elearningEnabled?: boolean;
  /**
   * FA W5 — claim `mustChangePassword` của phiên (JWT, chỉ có với PARENT khi cờ V2 bật lúc đăng nhập). `undefined`/`false` = không bị buộc.
   * Đây là ĐƯỜNG NHANH của proxy; thẩm quyền thật là đọc DB ở `lib/auth/phai-doi-mat-khau.ts`.
   */
  mustChangePassword?: boolean;
  /** FA W5 — yêu cầu mang header `next-action` (Server Action). Bỏ trống = false. Chỉ dùng để KHÔNG chuyển tiếp (307 giữ POST) một action lạ sang `/doi-mat-khau`. */
  laServerAction?: boolean;
  /** FA W5 — cờ cưỡng chế đổi mật khẩu PH. Bỏ trống → `isGocGiaDinhV2Enabled()`. TẮT ⇒ quyết định y hệt trước FA W5. Test truyền tường minh. */
  phCuongCheDoiMatKhau?: boolean;
}

// ───────────────────────────────────────────────────────────────────────────
// Route classification helpers (single source of truth, shared với proxy.ts)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Top-level route segments dưới `app/(admin)/admin/*` — admin host phục vụ ở
 * root path (không prefix `/admin`). Thêm route admin mới? Thêm segment vào đây.
 */
export const ADMIN_ROUTE_SEGMENTS: ReadonlySet<string> = new Set<string>([
  // BGĐ 31/07 — nguồn giới thiệu (affiliate).
  "affiliates",
  // 26/09/2026 — Chính sách khuyến mãi.
  "khuyen-mai",
  // 08/10/2026 — Module "Nguồn lead & Chính sách hoa hồng" (năm tab dưới `/nguon-hoa-hong/*`).
  // Thiếu dòng này thì admin host 308 sang public rồi 404 dù page tồn tại (308 bị trình duyệt cache).
  "nguon-hoa-hong",
  // 08/10/2026 — Bảo lưu học viên (SR.QD.236).
  "bao-luu",
  // 12/10/2026 — Hàng đợi quyền học ("Thu học phí theo phạm vi học"). Thiếu dòng này thì admin host 308 sang public rồi 404 dù page tồn tại.
  "quyen-hoc-hang-doi",
  // 07/11/2026 — AI Lead Gateway: hồ sơ chờ AI, cấu hình Page/catalog, Trung tâm kết nối (`/ai-lead`, `/ai-lead/cau-hinh`, `/ai-lead/ket-noi`).
  // Thiếu dòng này thì admin host 308 sang public rồi 404 dù page tồn tại. KHÁC cổng máy `/api/ai-lead-agent` (infra path, không đi qua danh sách này).
  "ai-lead",
  // 21/11/2026 — «Link giới thiệu của tôi» (BGĐ 20/11: mọi nhân sự tự tạo link giới thiệu). Thiếu dòng này thì admin host 308 sang public rồi 404.
  "link-gioi-thieu",
  // 10/12/2026 — Đối tác nhượng quyền (Hội sở). KHÁC trang công khai `/nhuong-quyen` (public host). Thiếu dòng này thì admin host 308 sang public rồi 404.
  "doi-tac-nhuong-quyen",
  // 02/01/2027 — Leads đầu tư. Trang công khai tương ứng là `/dau-tu` (public host).
  "leads-dau-tu",
  // 25/12/2026 — Theo dõi BTVN. Thiếu dòng này thì admin host 308 sang public rồi 404.
  "btvn",
  "assignments",
  "attendance",
  "audit-log",
  "ban-giao-lead",
  "lead-nguoi",
  // 29/08 — màn Quản lý chia lead. Thiếu dòng này là đá qua đá lại thành vòng lặp.
  "quan-ly-chia-lead",
  "bao-cao",
  "canh-bao-rui-ro",
  "cau-hinh-van-hanh",
  "centers",
  "cham-cong",
  "cham-soc-hv",
  "charts-test",
  "chuyen-lop",
  "class-groups",
  "classes",
  "compliance",
  "cong-no",
  "thieu-hoc-phi",
  "nhap-giao-dich-cu",
  "bien-dong-so-du",
  "convert-conflicts",
  "course-packages",
  "course-prerequisites",
  "courses",
  "crm",
  "curriculums",
  "dashboard",
  // A-02 (25/08/2026) — dashboard QLCS 4 tab (Tài chính · Kinh doanh · Chi phí
  // Marketing · Tương tác KH). Segment RIÊNG, KHÔNG dùng lại "/dashboard": trang đó là
  // màn tiếp đất chung sau đăng nhập, gộp panel của cả 9 vai (GV/Kế toán/HR/Marketing…)
  // — thay nó bằng 4 tab QLCS là làm trắng màn đầu tiên của mọi vai còn lại.
  // Thiếu dòng này thì admin host 308 sang public rồi 404, dù page tồn tại.
  "dashboard-qlcs",
  // BGĐ 31/07 — màn duyệt đơn GV + hộp thư đề xuất sửa giáo án.
  "de-xuat-giao-an",
  "don-tu",
  "design-system-preview",
  "design-system-preview-v2",
  "documents",
  // MEDIA-REVIEW (26/08) — cổng duyệt ảnh/video buổi học của QLCS. Thiếu dòng này thì
  // admin.satarobo.vn/duyet-media bị 308 sang host public rồi 404, dù page tồn tại.
  "duyet-media",
  "email-logs",
  "email-templates",
  "enrollments",
  "evaluations",
  "exams",
  "hoc-bu",
  // US-04 chat — /hoi-thoai/doi-soat (log đối soát thành viên; sau này US-15 tra cứu).
  "hoi-thoai",
  "holidays",
  "hoan-thanh-khoa",
  "hoan-tien",
  "hoc-ba",
  "honors",
  "huong-dan",
  "inventory",
  "jobs",
  "khao-sat",
  "kits",
  "leads",
  // "Lịch tổng" (app/(admin)/admin/lich): mục sidebar + thông báo dạy thay/nhắc chốt
  // buổi đều trỏ tới. Thiếu segment ở đây thì admin host 308 sang public → 404.
  // Site GV cũng có màn `/lich` riêng — không xung đột: nhánh teacher host hỏi
  // `TEACHER_ROUTE_SEGMENTS` trước, xem chú thích ở đó.
  "lich",
  // GĐ2 — màn "Lớp Trial" gộp hai màn cũ. Thiếu segment ở đây thì localhost chạy
  // hoàn hảo còn admin.satarobo.vn 308 sang public rồi 404 (đúng tiền lệ /to-chuc và
  // /user-groups). Hai segment cũ "trial-classes" và "trials" GIỮ NGUYÊN cho tới GĐ6
  // vì hai màn cũ vẫn chạy song song để nghiệm thu.
  "lop-trial",
  "marketing",
  "media",
  "news",
  "nhan-su",
  // 23/08/2026 — ĐẢO chốt 22/08: biểu mẫu nhập khách DỜI VÀO ADMIN
  // (`app/(admin)/admin/nhap-khach-hang/`). Segment này là thứ cho phép
  // `admin.satarobo.vn/nhap-khach-hang` rewrite vào route group; THIẾU nó thì
  // admin host đá sang public, public đá ngược lại → vòng lặp chuyển hướng.
  "nhap-khach-hang",
  "notifications",
  "orders",
  "otp-logs",
  "parent-feedback",
  "parent-requests",
  "payment-methods",
  "payments",
  "products",
  "questions",
  "r2-test",
  "report-cards",
  "roles",
  "rooms",
  "satacoin",
  "scorm",
  "search",
  "sessions",
  "settings",
  // Sinh nhật học viên (06/08/2026) — thiếu segment ở đây thì route CHẾT dù page tồn tại.
  "sinh-nhat",
  "site-content",
  "students",
  // Trang "Tất cả thông báo" (chuông → Xem tất cả). CỐ Ý KHÔNG có trên sidebar — ràng buộc
  // cốt lõi của PRD notification; nhưng route vẫn phải khai ở đây, nếu không admin host 308
  // sang public rồi 404. Tên "/notifications" đã bị CMS thông báo phụ huynh chiếm.
  "thong-bao",
  "teachers",
  "teaching-materials",
  "tich-hop",
  "tin-nhan",
  // P1 · US-05 AC4 — màn cây tổ chức. Thiếu segment ở đây là proxy 308 link
  // /to-chuc về public rồi 404, dù page tồn tại (đúng tiền lệ /user-groups ở US-03).
  "to-chuc",
  "tra-cuu",
  "trial-classes",
  "trials",
  // US-03 (Nền Hệ thống P0) — nhóm người dùng; thiếu segment ở đây thì link
  // /user-groups trên admin host bounce 308 về public → 404 dù page tồn tại.
  "user-groups",
  "users",
  // S1 (tích hợp ZaloCRM 06/09/2026) — màn Zalo CRM nhúng bằng iframe + SSO.
  // Thiếu dòng này thì admin host 308 sang public rồi 404, trong khi localhost chạy
  // hoàn hảo — và 308 là permanent nên trình duyệt cache vĩnh viễn.
  "zalo-crm",
]);

/** First path segment, e.g. "/leads/123" → "leads". */
export function firstSegment(p: string): string {
  const parts = p.split("/").filter(Boolean);
  return parts[0] ?? "";
}

export function isAdminRoute(p: string): boolean {
  return ADMIN_ROUTE_SEGMENTS.has(firstSegment(p));
}

// Cụm A1 — trang auth công khai (chưa đăng nhập vẫn vào): login + kích hoạt OTP.
// AUTH-SĐT P6 — thêm quên mật khẩu (cùng tính chất: OTP, chưa login).
// `/dang-xuat` PHẢI công khai: nó tồn tại để dọn cookie của phiên đã chết, mà
// phiên đó theo định nghĩa là không hợp lệ — bắt nó "đăng nhập trước" là dựng lại
// đúng vòng lặp mà nó sinh ra để phá.
const PUBLIC_AUTH_PATHS = new Set<string>([
  "/login",
  "/kich-hoat",
  "/quen-mat-khau",
  "/dang-xuat",
]);
export function isPublicAuthPath(p: string): boolean {
  return PUBLIC_AUTH_PATHS.has(p);
}

/**
 * Trang OTP công khai (`/kich-hoat`, `/quen-mat-khau`) — luật host×role giống hệt
 * nhau: chưa login thì vào được, đã login thì đá về nhà của vai trò.
 * Gom lại một chỗ để thêm màn OTP mới không phải sửa 3 nhánh host rời rạc rồi
 * quên mất một nhánh (mỗi nhánh trước đây chép riêng `pathname === "/kich-hoat"`).
 */
const PUBLIC_OTP_PATHS = new Set<string>(["/kich-hoat", "/quen-mat-khau"]);
export function isPublicOtpPath(p: string): boolean {
  return PUBLIC_OTP_PATHS.has(p);
}

/**
 * EL-16 — trang XÁC MINH CHỨNG NHẬN, công khai và KHÔNG đăng nhập.
 *
 * Đây là lý do tồn tại của cả tấm chứng nhận: người ngoài công ty — một khách hàng,
 * một đoàn kiểm tra, một nhà tuyển dụng — quét QR bằng điện thoại của họ và đọc được
 * câu trả lời. Bắt đăng nhập ở đây là biến chứng nhận thành thứ chỉ nội bộ tự xem
 * nhau, tức mất đúng phần khiến nó là chứng từ.
 *
 * ⚠️ Cổng mở này chỉ an toàn nhờ HAI thứ đi kèm, và cả hai nằm ngoài tệp này:
 *   · địa chỉ đi bằng `verifyToken` ngẫu nhiên 32 ký tự, KHÔNG bằng `id` (id liệt kê
 *     được ⇒ IDOR trên chính trang ai cũng mở);
 *   · trang chỉ trả 5 trường — họ tên · mã NV · tên khoá · ngày cấp · trạng thái.
 *     Không phòng ban, không điểm, không lịch sử học.
 * Nới một trong hai là biến trang tra cứu thành trang tra HỒ SƠ NHÂN SỰ.
 */
export function isXacThucPath(p: string): boolean {
  return p === "/xac-thuc" || p.startsWith("/xac-thuc/");
}

export function isInfraPath(p: string): boolean {
  return (
    p.startsWith("/_next/") ||
    p.startsWith("/api/") ||
    // Sentry tunnel (`tunnelRoute: "/monitoring"` trong next.config.ts). KHÔNG
    // phải route admin nên trước đây rơi xuống nhánh cuối của admin host → 308
    // sang public host: báo lỗi của site admin đi sai chỗ, và 308 permanent bị
    // trình duyệt cache vĩnh viễn nên không tự khỏi khi sửa.
    p === "/monitoring" ||
    p.startsWith("/monitoring/") ||
    p === "/favicon.ico" ||
    p === "/robots.txt" ||
    p === "/sitemap.xml" ||
    p === "/manifest.json"
  );
}

export function isPortalPath(p: string): boolean {
  return p === "/portal" || p.startsWith("/portal/");
}

/** EL-01 — path khu đào tạo nội bộ (route group `app/(elearning)/elearning/*`). */
export function isElearningPath(p: string): boolean {
  return p === "/elearning" || p.startsWith("/elearning/");
}

/** L5 — path site giáo viên (route group `app/(teacher)/teacher/*`). */
export function isTeacherPath(p: string): boolean {
  return p === "/teacher" || p.startsWith("/teacher/");
}

/**
 * Segment cấp 1 của site giáo viên (khớp thư mục `app/(teacher)/teacher/*`).
 *
 * VÌ SAO CẦN (sự cố đo 19/08/2026): trên host giaovien, clean URL được rewrite thành
 * `/teacher/<path>` — NHƯNG nhánh "chuẩn hoá path lạc khu" chạy TRƯỚC và nó bounce mọi
 * `isAdminRoute(pathname)` về trang chủ GV. Năm tên trùng segment admin từ trước:
 * `don-tu`, `hoc-ba`, `huong-dan`, `scorm`, `tin-nhan` — nghĩa là giáo viên gõ/bấm clean
 * URL `/hoc-ba` trên site của mình thì bị ném về trang chủ, im lặng, không lỗi. Thêm
 * `lich` (để vá link chết "Lịch tổng" bên admin) là ca thứ sáu.
 *
 * Cách chữa: trên host GV, hỏi "site GV có màn này không" TRƯỚC khi hỏi "đây có phải
 * đường admin không". Danh sách này vì thế phải bám sát thư mục — thêm màn GV mới thì
 * thêm một dòng, không thì clean URL của màn đó tiếp tục bị bounce âm thầm.
 */
export const TEACHER_ROUTE_SEGMENTS: ReadonlySet<string> = new Set<string>([
  "anh-lop",
  "bang-cong",
  "cham-bai",
  // L0 chấm công (05/09/2026) — trang check-in QR trên site GV. Mã QR tại quầy trỏ
  // `admin.satarobo.vn/cham-cong/checkin?c=&t=`; GV thuần bị đá sang host này và
  // phải mở được ĐÚNG màn đó (xem nhánh admin host: giữ path khi đá). Thiếu dòng này
  // là GV thuần KHÔNG chấm công được từ 10/07/2026 (ngày bật TEACHER_SITE_ENABLED).
  "cham-cong",
  // Dạy thay (11/10/2026) — danh sách + chi tiết buổi mình được xếp dạy thay. Tên mới, KHÔNG trùng segment admin;
  // vẫn phải khai ở đây để clean URL `/day-thay` trên host giaovien không bị decideRoute đá về trang chủ.
  "day-thay",
  "diem-danh",
  "don-tu",
  "hoan-thanh",
  "ho-so",
  "hoc-ba",
  // Học bù (29/09/2026) — danh sách + điểm danh buổi dạy bù. Trùng tên segment admin `hoc-bu`,
  // đúng ca chú thích trên: thiếu dòng này là clean URL `/hoc-bu` trên host GV bị bounce.
  "hoc-bu",
  "hoc-vien",
  "huong-dan",
  "kho-bai-tap",
  "lich",
  // 21/11/2026 — «Link giới thiệu của tôi» (BGĐ: MỌI nhân sự tự tạo link giới thiệu). Trùng segment admin ⇒ thiếu dòng này là clean URL trên host GV bị bounce.
  "link-gioi-thieu",
  "lop",
  "nhan-xet",
  // SR.QD.238 P2 (13/10/2026) — "Phân công cần xác nhận": giáo viên / trợ giảng tự nhận hoặc từ chối buổi được phân.
  "phan-cong",
  "scorm",
  "tai-lieu",
  "thong-bao",
  "tin-nhan",
  "trial",
]);

/** Clean URL trên host giáo viên trỏ tới một màn GV có thật. */
export function isTeacherCleanUrl(p: string): boolean {
  return TEACHER_ROUTE_SEGMENTS.has(firstSegment(p));
}

export function isLegacyAdminPrefixed(p: string): boolean {
  return p === "/admin" || p.startsWith("/admin/");
}

/**
 * Ký tự điều khiển C0 (gồm tab/CR/LF — trình duyệt BỎ khi phân tích URL), DEL và C1. Khoảng trắng thường/Unicode ở GIỮA đường dẫn bị mã hoá
 * %-encode nên không đổi được host ⇒ KHÔNG chặn (login-form đưa vào giá trị đã giải mã; đích có dấu cách trong query vẫn phải đi được).
 * Viết bằng mã ký tự để khỏi regex điều khiển (no-control-regex).
 */
function coKyTuDieuKhienHoacTrang(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x20 || (c >= 0x7f && c <= 0x9f)) return true;
  }
  return false;
}

/**
 * Chống open-redirect cross-host: callbackUrl phải là path nội bộ thuần.
 * Loại bỏ `//host`, `http(s)://`, backslash trick, ký tự điều khiển, hoặc path không bắt đầu `/`.
 * Ký tự điều khiển: trình duyệt BỎ tab/xuống dòng khi đọc URL, nên `"/<tab>/host-la"` thành `"//host-la"`.
 */
export function sanitizeCallbackUrl(p: string): string {
  if (typeof p !== "string" || p.length === 0) return "/";
  if (!p.startsWith("/")) return "/";
  for (let i = 0; i < p.length; i++) {
    const ma = p.charCodeAt(i);
    if (ma < 32 || ma === 127) return "/";
  }
  if (p.startsWith("//") || p.startsWith("/\\")) return "/";
  if (p.includes("\\")) return "/";
  // HF6 W4 — trình duyệt BỎ tab/xuống dòng khi phân tích URL: `"/\t/evil.com"` ⇒ `//evil.com` ⇒ sang host lạ. Chặn ký tự điều khiển.
  if (coKyTuDieuKhienHoacTrang(p)) return "/";
  const lower = p.toLowerCase();
  if (lower.includes("http://") || lower.includes("https://")) return "/";
  // Lưới cuối: phân giải trên một gốc giả — gốc đổi (sang host khác) ⇒ không phải đường dẫn nội bộ.
  try {
    const GOC = "https://goc.invalid";
    if (new URL(p, GOC).origin !== GOC) return "/";
  } catch {
    return "/";
  }
  return p;
}

/**
 * HF6 W4 §3 — đường tới `/login` hoặc `/kich-hoat` MANG THEO đích (để kích hoạt/đăng ký xong rồi đăng nhập vẫn quay đúng hộp quà).
 * Đích qua `sanitizeCallbackUrl`; vắng / không an toàn / là "/" ⇒ đường TRẦN như cũ (không đổi hành vi khi không có đích).
 */
export function duongKemDich(duong: "/login" | "/kich-hoat", callbackUrl: string | null | undefined, them?: Record<string, string>): string {
  const q = new URLSearchParams(them);
  if (typeof callbackUrl === "string" && callbackUrl.length > 0) {
    const sach = sanitizeCallbackUrl(callbackUrl);
    if (sach !== "/") q.set("callbackUrl", sach);
  }
  const s = q.toString();
  return s ? `${duong}?${s}` : duong;
}

/**
 * HF6 W4 §3 — PH ĐÃ đăng nhập mở `/login?callbackUrl=…` ở host KHÔNG có cổng riêng (proxy BRANCH 3: localhost, test.satarobo.vn):
 * trước đây luôn đá `/portal` (bỏ query) ⇒ link «Khám phá bộ quà tặng» về trang chủ cổng thay vì hộp quà.
 *
 * Trả đích AN TOÀN (đã tách `pathname`/`search` để nơi gọi gán riêng — gán `?` vào pathname sẽ bị mã hoá) hoặc `null` (nơi gọi giữ
 * hành vi cũ `/portal`). CHỈ nhận đích trong khu cổng `/portal` hoặc `/portal/…` — xét trên pathname ĐÃ PHÂN GIẢI (`..`, `%2e%2e`
 * đã được URL chuẩn hoá) nên `/portal/../admin` không lọt. Không bao giờ trả `/login` (vòng lặp). Thuần — test ở `callback-ph.test.ts`.
 */
export function dichCongSauDangNhap(callbackUrl: string | null | undefined): { pathname: string; search: string } | null {
  if (typeof callbackUrl !== "string" || callbackUrl.length === 0) return null;
  const sach = sanitizeCallbackUrl(callbackUrl);
  if (sach === "/") return null;
  let u: URL;
  try {
    u = new URL(sach, "https://goc.invalid");
  } catch {
    return null;
  }
  if (u.origin !== "https://goc.invalid") return null;
  if (!isPortalPath(u.pathname)) return null;
  return { pathname: u.pathname, search: u.search };
}

/** Trần độ dài đích mang trong `?callbackUrl=` (đường dài hơn ⇒ bỏ đích, về /login trần — tránh Location quá lớn bị proxy/CDN cắt 431/502). */
export const DO_DAI_TOI_DA_DICH_DANG_NHAP = 2000;

/**
 * FA2 W3b (A-F1) — người CHƯA đăng nhập mở `/portal/…` ở host KHÔNG có cổng riêng (proxy BRANCH 3: localhost, test.satarobo.vn).
 * Host portal thật đã mang đích qua `decideRoute()`; BRANCH 3 thì không có nhánh nào ⇒ rơi xuống layout `redirect("/login")` TRẦN ⇒ mất đích.
 *
 * Trả đích đã lọc (`pathname + search`, KÈM query) để gắn `?callbackUrl=`, hoặc `null` (nơi gọi đá `/login` trần). Dùng ĐÚNG
 * `dichCongSauDangNhap` (⇒ `sanitizeCallbackUrl` + phân giải URL + chỉ khu `/portal`): không `//`, không scheme, không `..` thoát khu, không `/login` lặp.
 * Thuần — test ở `callback-portal-chua-dang-nhap.test.ts`.
 */
export function dichKhiChuaDangNhapOCong(pathname: string, search: string): string | null {
  if (typeof pathname !== "string" || !isPortalPath(pathname)) return null;
  const tho = pathname + (typeof search === "string" ? search : "");
  if (tho.length > DO_DAI_TOI_DA_DICH_DANG_NHAP) return null;
  const dich = dichCongSauDangNhap(tho);
  return dich ? dich.pathname + dich.search : null;
}

// ───────────────────────────────────────────────────────────────────────────
// FA W5 — cưỡng chế «đổi mật khẩu lần đầu» cho PH (PARENT)
// ───────────────────────────────────────────────────────────────────────────

/** Trang đổi mật khẩu bắt buộc (dùng chung nhân sự + PH). */
export const DUONG_DOI_MAT_KHAU = "/doi-mat-khau";

/** Đường công khai của luồng đăng nhập: luật cũ giữ nguyên (không chặn ở đây, tránh vòng lặp). */
const DUONG_DANG_NHAP_CONG_KHAI: ReadonlySet<string> = new Set(["/login", "/kich-hoat", "/quen-mat-khau", "/dang-xuat"]);

/**
 * PH còn bị buộc đổi mật khẩu thì ĐƯỢC đi đâu — THUẦN, dùng chung cho `decideRoute()` (host portal) và `proxy.ts` BRANCH 3
 * (host `unknown` = localhost + test.satarobo.vn, nơi `decideRoute` KHÔNG được gọi).
 *
 *  - `null`  = không có ý kiến (cờ tắt / không phải PH / không bị buộc / đường công khai của luồng đăng nhập / hạ tầng tĩnh /
 *              `/api/auth/*`) ⇒ nơi gọi chạy luật cũ NGUYÊN VẸN.
 *  - `next`  = `/doi-mat-khau` (trang + Server Action của chính nó).
 *  - `deny`  = mọi `/api/**` khác (kể cả `/api/portal/**`, route tải quà): 403, không redirect.
 *  - `redirectPath` = còn lại trong khu cổng ⇒ `/doi-mat-khau?callbackUrl=<đường đã sanitize>`; đích `/` thì bỏ `callbackUrl`.
 * Host portal: mọi đường. Host `unknown`: chỉ `/portal/**` và `/api/**` (trang công khai của Sata Robo không thuộc cổng PH).
 */
export function quyetDinhBatDoiMatKhau(input: {
  hostKind: HostKind;
  pathname: string;
  laPhuHuynh: boolean;
  phaiDoiMatKhau: boolean;
  cuongChe: boolean;
  /** Yêu cầu mang header `next-action`. Id action là TOÀN CỤC: POST id lạ tới `/doi-mat-khau` sẽ chạy action đó ở đường được phép ⇒ ngoài `/doi-mat-khau`, action bị 403 thay vì chuyển hướng (307 giữ POST). */
  laServerAction?: boolean;
}): RouteDecision | null {
  const { hostKind, pathname: p } = input;
  if (!input.cuongChe || !input.laPhuHuynh || !input.phaiDoiMatKhau) return null;
  if (p === "/api/auth" || p.startsWith("/api/auth/")) return null;
  if (isInfraPath(p) && !p.startsWith("/api/")) return null;
  if (DUONG_DANG_NHAP_CONG_KHAI.has(p)) return null;
  if (p === DUONG_DOI_MAT_KHAU) return { type: "next" };
  if (p.startsWith("/api/")) return { type: "deny", status: 403 };
  if (hostKind !== "portal" && !isPortalPath(p)) return null;
  if (input.laServerAction === true) return { type: "deny", status: 403 };
  const sach = sanitizeCallbackUrl(p);
  return sach === "/"
    ? { type: "redirectPath", path: DUONG_DOI_MAT_KHAU }
    : { type: "redirectPath", path: DUONG_DOI_MAT_KHAU, callbackUrl: sach };
}

// ───────────────────────────────────────────────────────────────────────────
// Core decision
// ───────────────────────────────────────────────────────────────────────────

const PORTAL_HOME = "/";
const STAFF_HOME = "/dashboard";
const ELEARNING_HOME = "/"; // clean URL trên e-learning host (rewrite → /elearning)
const TEACHER_HOME = "/"; // clean URL trên teacher host (rewrite nội bộ → /teacher)

/**
 * Biểu mẫu nhập khách hàng nội bộ (`app/(admin)/admin/nhap-khach-hang`).
 *
 * 23/08/2026 — ĐỨNG THẬT Ở ADMIN HOST (`admin.satarobo.vn/nhap-khach-hang`),
 * đảo chốt 22/08 vốn để nó ở host public. Lý do đảo: mục sidebar admin trỏ
 * `/nhap-khach-hang`, nên mỗi lần nhập là người dùng bị **văng khỏi khung
 * admin** sang site khác rồi phải bấm quay lại.
 *
 * Hằng số này nay chỉ còn là ĐÍCH ĐẾN: mọi host khác (public / sale / đường
 * tĩnh cũ) đá 307 về đây. Segment `nhap-khach-hang` phải nằm trong
 * `ADMIN_ROUTE_SEGMENTS` — thiếu là đá qua đá lại thành vòng lặp.
 */
const INTAKE_PATH = "/nhap-khach-hang";

export function isIntakePath(p: string): boolean {
  return p === INTAKE_PATH || p === `${INTAKE_PATH}/`;
}

/**
 * Quyết định routing thuần tuý cho 3 host thật (public/admin/portal).
 * `vercel`/`unknown` (localhost, preview) → `next`: proxy.ts xử lý riêng
 * (canonicalize production / dev passthrough).
 */
export function decideRoute(input: RouteInput): RouteDecision {
  const { hostKind, pathname, role, sessionValid } = input;

  // `/dang-xuat` phục vụ ở MỌI host, MỌI vai trò, không điều kiện — đặt trước hết
  // thảy. Nó là đường dọn cookie cho phiên đã chết (xem app/(auth)/dang-xuat);
  // để bất kỳ luật host×role nào chạm vào là mở lại vòng lặp redirect vô tận mà
  // nó sinh ra để phá.
  if (pathname === "/dang-xuat") return { type: "next" };

  // Đợt 3B — vai trò hữu hiệu (union). Trống roles → suy từ role chính.
  const effectiveRoles: MaybeRole[] =
    input.roles && input.roles.length > 0
      ? input.roles
      : role !== null
        ? [role]
        : [];
  const hasAnyRole = effectiveRoles.length > 0;

  // Logged-in = có vai trò HỢP LỆ. tokenVersion mismatch / deactivated → !authed.
  const authed = hasAnyRole && sessionValid;
  // isParent = CHỈ gồm PARENT (PARENT không kiêm nhân viên). isStaff = có ≥1 role
  // nhân viên (≠ PARENT) → ưu tiên host admin nếu lỡ trộn (defensive).
  const isStaff = authed && effectiveRoles.some((r) => r !== null && r !== "PARENT");
  const isParent = authed && !isStaff && effectiveRoles.includes("PARENT");
  // L5 — có role TEACHER (kể cả kiêm nhiệm) → được vào teacher host khi flag ON.
  const isTeacher = authed && effectiveRoles.includes("TEACHER");
  // L6 — GV THUẦN: role nhân sự DUY NHẤT là TEACHER (không kiêm CM/Sale/HR...). GV thuần
  // trên admin host (flag ON) → chuyển sang site GV riêng; GV kiêm vai trò admin vẫn ở admin.
  const isTeacherOnly =
    isTeacher &&
    effectiveRoles.filter((r) => r !== null && r !== "PARENT").every((r) => r === "TEACHER");
  const teacherSiteOn = input.teacherSiteEnabled ?? isTeacherSiteEnabled();
  const elearningOn = input.elearningEnabled ?? isElearningEnabled();
  const loginAtRoot = input.commonLoginAtRoot ?? isCommonLoginAtRootEnabled();

  // Chỉ gắn reason khi đã từng có session nhưng bị vô hiệu (deactivated),
  // KHÔNG gắn cho khách ẩn danh (chưa login).
  const invalidReason: string | undefined =
    hasAnyRole && !sessionValid ? "session-invalidated" : undefined;

  // ── Public host ────────────────────────────────────────────────────────
  // Ai cũng vào (kể cả chưa login). Route admin/portal lọt vào → đá đúng host.
  if (hostKind === "public") {
    if (isPortalPath(pathname)) {
      return { type: "redirectHost", host: "portal", path: "/", status: 308 };
    }
    if (isLegacyAdminPrefixed(pathname)) {
      const cleanPath = pathname.replace(/^\/admin/, "") || STAFF_HOME;
      return { type: "redirectHost", host: "admin", path: cleanPath, status: 308 };
    }
    if (pathname === "/login") {
      // F4 (Q41) — cổng login chung: khi bật, /login ĐỨNG THẬT ở satarobo.vn.
      if (loginAtRoot) {
        if (!authed) return { type: "next" }; // chưa login → form login tại public host
        // Đã login mà mở /login → đưa về đúng host của họ (không hiện form).
        if (isParent) {
          return { type: "redirectHost", host: "portal", path: PORTAL_HOME, status: 307 };
        }
        if (isTeacherOnly && teacherSiteOn) {
          return { type: "redirectHost", host: "teacher", path: TEACHER_HOME, status: 307 };
        }
        return { type: "redirectHost", host: "admin", path: STAFF_HOME, status: 307 };
      }
      // Mặc định (OFF) — dồn login về admin host. Dùng 307 (temporary) chứ KHÔNG 308:
      // /login phụ thuộc trạng thái flag, 308 permanent sẽ bị browser/CDN cache vĩnh
      // viễn → khi bật COMMON_LOGIN_AT_ROOT (F4) sau này client cũ vẫn auto-đá sang
      // admin/login, F4 không có hiệu lực. 307 không cache nên chuyển đổi sạch.
      return { type: "redirectHost", host: "admin", path: pathname, status: 307 };
    }
    // Biểu mẫu nhập khách nay Ở ADMIN (23/08/2026). Địa chỉ public cũ giữ sống
    // CHỈ để đá sang: marketing/sale đã lưu dấu trang, và `RedirectURL` của
    // webform MISA còn trỏ về đây — 404 thì người nhập không biết đi đâu.
    //
    // Đá VÔ ĐIỀU KIỆN, không gác đăng nhập/quyền tại đây nữa: một địa chỉ chỉ
    // nên có MỘT nơi quyết định ai vào được. Chưa đăng nhập hay là PARENT thì
    // nhánh admin host bên dưới xử đúng như mọi trang admin khác.
    //
    // 307 chứ KHÔNG 308: đây là quyết định vận hành, có thể đảo. 308 bị trình
    // duyệt nhớ vĩnh viễn nên đảo xong máy khách cũ vẫn đá sang chỗ mới — đúng
    // vết xe `/login` đã ghi ở chính nhánh này.
    if (isIntakePath(pathname)) {
      return { type: "redirectHost", host: "admin", path: INTAKE_PATH, status: 307 };
    }
    if (isAdminRoute(pathname)) {
      return { type: "redirectHost", host: "admin", path: pathname, status: 308 };
    }
    // 07/12/2026 — địa chỉ CHÍNH THỨC của E-learning là `satarobo.vn/elearning`. Chưa đăng nhập thì đá `/login` MANG đích:
    // trước đây rơi xuống `next` ⇒ layout `redirect("/login")` TRẦN ⇒ đăng nhập xong văng ra trang chủ, mất deep link
    // (`/elearning/dao-tao`, `/elearning/online`…). Server Action tự `auth()`; 307 giữ POST sẽ đẩy action tới /login nên bỏ qua.
    if (isElearningPath(pathname) && !authed && input.laServerAction !== true) {
      return {
        type: "redirectPath",
        path: "/login",
        callbackUrl: sanitizeCallbackUrl(pathname),
        reason: invalidReason,
      };
    }
    return { type: "next" };
  }

  // ── Portal host (hocvien) ───────────────────────────────────────────────
  // Chỉ PARENT. Clean URL (/lich-hoc...) rewrite nội bộ → /portal/*.
  if (hostKind === "portal") {
    // FA W5 — cưỡng chế đổi mật khẩu lần đầu (sau cờ V2). Đặt TRƯỚC `isInfraPath` để bắt cả `/api/portal/**`.
    const cuongChe = input.phCuongCheDoiMatKhau ?? isGocGiaDinhV2Enabled();
    const batDoi = quyetDinhBatDoiMatKhau({
      hostKind,
      pathname,
      laPhuHuynh: isParent,
      phaiDoiMatKhau: input.mustChangePassword === true,
      cuongChe,
      laServerAction: input.laServerAction === true,
    });
    if (batDoi) return batDoi;
    // `/doi-mat-khau` phải TỚI ĐƯỢC cả khi claim cũ đã `false` mà DB còn `true` (tầng 2 đá về đây): trước đây rơi vào rewrite `/portal/doi-mat-khau` ⇒ 404.
    if (cuongChe && isParent && pathname === DUONG_DOI_MAT_KHAU) return { type: "next" };

    if (isInfraPath(pathname)) return { type: "next" };

    if (pathname === "/login") {
      if (isParent) return { type: "redirectPath", path: PORTAL_HOME };
      if (isStaff) {
        return { type: "redirectHost", host: "admin", path: STAFF_HOME, status: 307 };
      }
      return { type: "next" }; // chưa login → form login
    }

    // Trang OTP công khai (kích hoạt / quên mật khẩu) — chưa login vẫn vào.
    if (isPublicOtpPath(pathname)) {
      if (isParent) return { type: "redirectPath", path: PORTAL_HOME };
      return { type: "next" };
    }

    if (!authed) {
      return {
        type: "redirectPath",
        path: "/login",
        callbackUrl: sanitizeCallbackUrl(pathname),
        reason: invalidReason,
      };
    }

    // Staff lạc vào portal → đẩy về admin host.
    if (isStaff) {
      return { type: "redirectHost", host: "admin", path: STAFF_HOME, status: 307 };
    }

    // PARENT: chuẩn hoá landing admin-ish (vd callbackUrl mặc định /dashboard)
    // về portal home, rồi rewrite clean URL → /portal/*.
    // `isAdminRoute` nay đã phủ cả `/nhap-khach-hang` (segment khai từ 23/08).
    if (isAdminRoute(pathname)) {
      return { type: "redirectPath", path: PORTAL_HOME };
    }
    if (isPortalPath(pathname)) return { type: "next" };
    if (pathname === "/") return { type: "rewrite", path: "/portal" };
    return { type: "rewrite", path: "/portal" + pathname };
  }

  // ── Teacher host (giaovien.satarobo.vn) — L5, phiếu BGĐ câu 7 (04/07/2026) ─
  // 2-phase qua flag TEACHER_SITE_ENABLED. Chỉ TEACHER (kể cả đa vai trò kiêm
  // TEACHER); role khác đá về khu của họ. Clean URL rewrite nội bộ → /teacher/*.
  // ── E-learning host (e-learning.satarobo.vn) ─ EL-01 ───────────────────
  // Khá chính xác khuôn teacher ở trên, TRỪ **một khác biệt duy nhất**: điều kiện
  // vào là "**không phải PARENT-thuần**" chứ không phải một vai cụ thể — QĐ-7 chuối
  // EMP = mọi vai staff. Nhân sự nào cũng phải học, nên gắn cổng vào một vai là sai
  // nghệ vụ và sẽ phải sửa lại mỗi lần thêm vai mới.
  //
  // ⚠️ Cổng này quyết theo enum `Role` v1 (`MaybeRole`), KHÔNG theo `RoleDef`. Vai
  // `AUD` (kiểm soát, sẽ tạo ở EL-02) là một `RoleDef` **không có enum v1 tương ứng**
  // ⇒ tự nó KHÔNG qua được cổng này. Người giữ AUD phải đồng thời có một `Role` v1
  // staff bất kỳ. Đây là hành vi ĐÚNG CHỦ ĐÍCH (fail-closed), có case test khoá lại.
  //
  // Đường thứ hai của cổng vào — "không có hồ sơ nhân sự thì không vào" (QĐ-CDA-10) —
  // nằm ở **layout RSC** của route group, KHÔNG ở đây: hàm này thuần tuý và không chạm DB
  // (middleware chỉ thấy JWT). Xem EL-01 PR2.
  if (hostKind === "elearning") {
    if (isInfraPath(pathname)) return { type: "next" };

    // Cờ OFF (pha 1): khu chưa mở — bậy về khu của người dùng, **0 byte** HTML
    // e-learning được phục vụ. Giống hệt teacher-OFF.
    if (!elearningOn) {
      if (isParent) {
        return { type: "redirectHost", host: "portal", path: "/", status: 307 };
      }
      return { type: "redirectHost", host: "admin", path: STAFF_HOME, status: 307 };
    }

    if (pathname === "/login") {
      if (isStaff) return { type: "redirectPath", path: ELEARNING_HOME };
      if (isParent) {
        return { type: "redirectHost", host: "portal", path: "/", status: 307 };
      }
      return { type: "next" }; // chưa login → form login
    }

    // Trang OTP công khai (kích hoạt / quên mật khẩu) — chưa login vẫn vào.
    if (isPublicOtpPath(pathname)) {
      if (isStaff) return { type: "redirectPath", path: ELEARNING_HOME };
      if (isParent) {
        return { type: "redirectHost", host: "portal", path: "/", status: 307 };
      }
      return { type: "next" };
    }

    // EL-16 — xác minh chứng nhận: công khai, KHÔNG đăng nhập, và không đá ai đi
    // đâu cả.
    //
    // ⚠️ Đặt TRƯỚC mọi nhánh phân loại người dùng, và cố ý KHÔNG hỏi `isStaff` /
    // `isParent`. Ba nhánh OTP ở trên đá người đã đăng nhập về khu của họ — đúng
    // với màn kích hoạt, SAI ở đây: nhân viên quét QR trên máy mình sẽ bị ném về
    // trang chủ thay vì thấy kết quả, và phụ huynh quét QR bị đẩy sang portal. Cả
    // hai đều là người đi tra cứu hợp lệ.
    //
    // ⚠️ `next`, KHÔNG `rewrite` sang `/elearning/...`: mọi thứ dưới segment
    // `elearning/` nằm trong layout gác `auth()` + hồ sơ nhân sự, nên rewrite vào đó
    // là dựng một trang công khai rồi khoá nó lại. Tệp trang cố ý nằm ở
    // `app/(elearning)/xac-thuc/` — cùng nhóm route, NGOÀI layout gác.
    if (isXacThucPath(pathname)) return { type: "next" };

    // Trang đổi mật khẩu bắt buộc — phục vụ tại chỗ, KHÔNG rewrite.
    if (pathname === "/doi-mat-khau") {
      if (!authed) {
        return { type: "redirectPath", path: "/login", reason: invalidReason };
      }
      return { type: "next" };
    }

    if (!authed) {
      return {
        type: "redirectPath",
        path: "/login",
        callbackUrl: sanitizeCallbackUrl(pathname),
        reason: invalidReason,
      };
    }

    // PARENT-thuần → về portal. Đào tạo nội bộ không dành cho phụ huynh.
    if (!isStaff) {
      return { type: "redirectHost", host: "portal", path: "/", status: 307 };
    }

    // Staff: chuẩn hoá path lạc khu rồi rewrite clean URL → /elearning/*.
    //
    // ⚠️ Thứ tự hỏi giống nhánh teacher và cũng có chủ đích: hỏi "đã là path e-learning
    // chưa" TRƯỚC, rồi mới hỏi "có phải đường admin không". Khu này sẽ có những tên
    // trùng với admin (`bao-cao`, `huong-dan`, `cai-dat`…); hỏi ngược thì clean URL của
    // đúng những màn đó bị ném về trang chủ — không lỗi, không dấu vết.
    if (isElearningPath(pathname)) return { type: "next" };
    if (pathname === "/") return { type: "rewrite", path: "/elearning" };
    if (
      isAdminRoute(pathname) ||
      isPortalPath(pathname) ||
      isTeacherPath(pathname) ||
      isLegacyAdminPrefixed(pathname)
    ) {
      return { type: "redirectPath", path: ELEARNING_HOME };
    }
    return { type: "rewrite", path: "/elearning" + pathname };
  }

  if (hostKind === "teacher") {
    if (isInfraPath(pathname)) return { type: "next" };

    // Flag OFF (phase 1): site GV chưa mở — GIỮ hành vi hiện tại (GV làm việc
    // trên admin). KHÔNG serve site GV, KHÔNG đá GV khỏi admin.
    if (!teacherSiteOn) {
      if (isParent) {
        return { type: "redirectHost", host: "portal", path: "/", status: 307 };
      }
      return { type: "redirectHost", host: "admin", path: STAFF_HOME, status: 307 };
    }

    if (pathname === "/login") {
      if (isTeacher) return { type: "redirectPath", path: TEACHER_HOME };
      if (isStaff) {
        return { type: "redirectHost", host: "admin", path: STAFF_HOME, status: 307 };
      }
      if (isParent) {
        return { type: "redirectHost", host: "portal", path: "/", status: 307 };
      }
      return { type: "next" }; // chưa login → form login
    }

    // Trang OTP công khai (kích hoạt / quên mật khẩu) — chưa login vẫn vào.
    if (isPublicOtpPath(pathname)) {
      if (isTeacher) return { type: "redirectPath", path: TEACHER_HOME };
      if (isStaff) {
        return { type: "redirectHost", host: "admin", path: STAFF_HOME, status: 307 };
      }
      if (isParent) {
        return { type: "redirectHost", host: "portal", path: "/", status: 307 };
      }
      return { type: "next" };
    }

    // BGĐ 31/07 — trang đổi MK bắt buộc (app/(auth)/doi-mat-khau): cần login,
    // phục vụ tại chỗ (KHÔNG rewrite /teacher/*) — layout các khu redirect về đây
    // khi User.mustChangePassword bật.
    if (pathname === "/doi-mat-khau") {
      if (!authed) {
        return { type: "redirectPath", path: "/login", reason: invalidReason };
      }
      return { type: "next" };
    }

    if (!authed) {
      return {
        type: "redirectPath",
        path: "/login",
        callbackUrl: sanitizeCallbackUrl(pathname),
        reason: invalidReason,
      };
    }

    // Đã login nhưng KHÔNG có role TEACHER → về đúng khu của họ.
    if (!isTeacher) {
      if (isStaff) {
        return { type: "redirectHost", host: "admin", path: STAFF_HOME, status: 307 };
      }
      return { type: "redirectHost", host: "portal", path: "/", status: 307 };
    }

    // TEACHER: chuẩn hoá path lạc khu (vd callbackUrl mặc định /dashboard,
    // /portal/*, legacy /admin/*) về teacher home, rồi rewrite clean URL.
    //
    // ⚠️ THỨ TỰ HỎI LÀ CÓ CHỦ ĐÍCH, đừng đảo lại: hỏi "site GV có màn này không" TRƯỚC
    // rồi mới hỏi "đây có phải đường admin không". Sáu tên trùng nhau ở hai site
    // (`don-tu`, `hoc-ba`, `huong-dan`, `scorm`, `tin-nhan`, `lich`); hỏi ngược thì clean URL của
    // đúng những màn đó bị ném về trang chủ GV — không lỗi, không dấu vết, người dùng chỉ
    // thấy "bấm vào không đi đâu". `/admin/*` và `/portal/*` không trùng tên nên vẫn bounce.
    if (isTeacherPath(pathname)) return { type: "next" };
    if (pathname === "/") return { type: "rewrite", path: "/teacher" };
    if (isTeacherCleanUrl(pathname)) return { type: "rewrite", path: "/teacher" + pathname };
    if (
      isAdminRoute(pathname) ||
      isPortalPath(pathname) ||
      isLegacyAdminPrefixed(pathname)
    ) {
      return { type: "redirectPath", path: TEACHER_HOME };
    }
    return { type: "rewrite", path: "/teacher" + pathname };
  }

  // ── Sale host (sale.satarobo.vn) — ĐÃ NGHỈ ──────────────────────────────
  //
  // Site Sale gỡ hẳn 22/09/2026 (chủ dự án chốt): phần nào cần thì đã dựng ở
  // admin — "Việc hôm nay" trên `/dashboard`, "Tra cứu" ở `/tra-cuu`, nút nhắn
  // Zalo ngay trên màn chi tiết lead.
  //
  // ⚠️ GIỮ host này trong `HostKind` và GIỮ nhánh này, ĐỪNG xoá cho gọn:
  // `sale.satarobo.vn` còn sống trong quảng cáo cũ, mã QR đã in, chữ ký email, và
  // `RedirectURL` của MISA (`/thank-you`). Bỏ `hostKind === "sale"` là mọi đường đó
  // rơi xuống nhánh host CÔNG KHAI — người nhập liệu bấm vào nhận về trang
  // marketing chứ không phải biểu mẫu, và không ai báo lỗi vì trang vẫn mở.
  //
  // Mọi đường trên host này — không trừ đường nào, kể cả hai đường tĩnh đã nghỉ —
  // đá về biểu mẫu nhập khách ở admin. 307 chứ KHÔNG 308: đây là quyết định vận
  // hành, còn 308 bị trình duyệt và CDN nhớ vĩnh viễn nên đảo lại cũng không gỡ ra
  // được (đúng vết xe `/login` đã ghi ở nhánh host công khai).
  if (hostKind === "sale") {
    if (isInfraPath(pathname)) return { type: "next" };
    return { type: "redirectHost", host: "admin", path: INTAKE_PATH, status: 307 };
  }

  // ── Admin host (admin.satarobo.vn) — clean URLs, internal rewrite ────────
  if (hostKind === "admin") {
    if (isInfraPath(pathname)) return { type: "next" };

    // Portal segment lọt sang admin → đẩy về portal host.
    if (isPortalPath(pathname)) {
      return { type: "redirectHost", host: "portal", path: "/", status: 308 };
    }

    // Legacy /admin/X URLs (bookmark cũ) → strip prefix, giữ host.
    if (isLegacyAdminPrefixed(pathname)) {
      const cleanPath = pathname.replace(/^\/admin/, "") || STAFF_HOME;
      return { type: "redirectPath", path: cleanPath };
    }

    // L6 (flag TEACHER_SITE_ENABLED ON): GV THUẦN → site GV riêng (giaovien).
    // Flag OFF → KHÔNG đụng (GV vẫn làm việc trên admin — 2-phase). GV kiêm vai trò
    // admin (CM...) KHÔNG bị đá (isTeacherOnly=false). infra path đã `next` ở trên.
    if (teacherSiteOn && isTeacherOnly) {
      // L0 chấm công (05/09/2026): GIỮ path nếu site GV có màn đó. Mã QR chấm công in
      // sẵn host admin (`/cham-cong/checkin?c=&t=`); đá về "/" là GV quét xong rơi
      // vào trang chủ, không chấm được — đúng lỗi chảy máu từ 10/07. proxy giữ
      // nguyên query khi đổi host (clone nextUrl, chỉ đổi pathname). Path admin
      // không có trên site GV (/leads, /dashboard…) vẫn về "/" như cũ.
      return {
        type: "redirectHost",
        host: "teacher",
        path: isTeacherCleanUrl(pathname) ? pathname : "/",
        status: 307,
      };
    }

    if (pathname === "/") {
      if (!authed) {
        return { type: "redirectPath", path: "/login", reason: invalidReason };
      }
      if (isParent) {
        return { type: "redirectHost", host: "portal", path: "/", status: 307 };
      }
      return { type: "redirectPath", path: STAFF_HOME };
    }

    if (pathname === "/login") {
      if (isStaff) return { type: "redirectPath", path: STAFF_HOME };
      if (isParent) {
        return { type: "redirectHost", host: "portal", path: "/", status: 307 };
      }
      return { type: "next" }; // chưa login → form login
    }

    // Trang OTP công khai (kích hoạt / quên mật khẩu) — chưa login vẫn vào.
    if (isPublicOtpPath(pathname)) {
      if (isStaff) return { type: "redirectPath", path: STAFF_HOME };
      if (isParent) return { type: "redirectHost", host: "portal", path: "/", status: 307 };
      return { type: "next" };
    }

    // BGĐ 31/07 — trang đổi MK bắt buộc: cần login, phục vụ tại admin host.
    if (pathname === "/doi-mat-khau") {
      if (!authed) {
        return { type: "redirectPath", path: "/login", reason: invalidReason };
      }
      if (isParent) {
        return { type: "redirectHost", host: "portal", path: "/", status: 307 };
      }
      return { type: "next" };
    }

    if (isAdminRoute(pathname)) {
      if (!authed) {
        return {
          type: "redirectPath",
          path: "/login",
          callbackUrl: sanitizeCallbackUrl(pathname),
          reason: invalidReason,
        };
      }
      // PARENT lọt vào admin route → đá về portal host (FIX lỗ hổng đã biết).
      if (isParent) {
        return { type: "redirectHost", host: "portal", path: "/", status: 307 };
      }
      return { type: "rewrite", path: "/admin" + pathname };
    }

    // Non-admin path trên admin host → bounce public host.
    return { type: "redirectHost", host: "public", path: pathname, status: 308 };
  }

  // ── vercel / unknown (localhost, preview) → proxy.ts xử lý riêng ─────────
  return { type: "next" };
}
