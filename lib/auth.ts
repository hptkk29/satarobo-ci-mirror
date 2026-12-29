import { AsyncLocalStorage } from "node:async_hooks";
import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { thuHoiKhiAuthSignOut } from "@/lib/push/thu-hoi";
import { loginSchema } from "@/lib/validators/auth";
import { rateLimit } from "@/lib/rate-limit";
import {
  duocTatChanTanSuatDangNhap,
  ipChoRateLimit,
} from "@/lib/security/client-ip";
import { canonicalPhone } from "@/lib/phone";
import { isGocGiaDinhV2Enabled, isPhDangNhapGoogleEnabled, isPhTuDangKyEnabled } from "@/lib/flags";
// Phase T0.1 — map role cũ sang tên mới. Nguồn dùng chung với mọi chỗ đọc role từ DB.
import { migrateLegacyRole } from "@/lib/auth/legacy-role";
import { QuaNhieuLanDangNhap } from "@/lib/auth/qua-nhieu-lan-error";
import { layClaimPhaiDoiMatKhau } from "@/lib/auth/claim-doi-mat-khau";
import { GOOGLE, VE_LOI_GOOGLE, duocVaoBangGoogle, khoaAdapterGoogle, quyetDinhGoogle } from "@/lib/auth/google-ph";
import { datCookiePhienTam, laPhienTam, phienTamHopLe, taoPhienTam, tenCookiePhienTam } from "@/lib/auth/phien-tam";

type SessionGrant = { action: string; grant: "ALLOW" | "DENY" };

/**
 * F2 (Q41) — SSO cookie đa subdomain. Kill-switch: chỉ bật khi env
 * `AUTH_COOKIE_DOMAIN` có giá trị (VD ".satarobo.vn"). MẶC ĐỊNH không set →
 * cookie session host-only (KHÔNG SSO, KHÔNG force-logout).
 *
 * ⚠️ SỰ CỐ 22/07→04/08/2026 — ĐỌC TRƯỚC KHI ĐỔI CHỖ NÀY.
 * Env này từng được bật ở CẢ Production LẪN môi trường `test`. Hai môi trường
 * dùng chung cookie `__Secure-sr.session-token` trên zone `.satarobo.vn` nhưng
 * ký bằng HAI KHOÁ KHÁC NHAU (prod chỉ có `NEXTAUTH_SECRET`; `test` có thêm
 * `AUTH_SECRET`, mà `next-auth/lib/env.js` ưu tiên `AUTH_SECRET`). Bên không
 * giải mã được cookie sẽ phát `Set-Cookie …; Max-Age=0; Domain=.satarobo.vn`
 * (@auth/core `sessionStore.clean()`) → XOÁ PHIÊN TRÊN MỌI HOST cùng lúc.
 * Triệu chứng: mọi vai trò bị đá về `/login?callbackUrl=…` **không kèm
 * `?reason=`** sau vài phút. (Có `?reason=` là chuyện khác: tokenVersion.)
 *
 * Vì vậy TÊN cookie nay MANG THEO TÊN MÔI TRƯỜNG — mỗi môi trường một cookie
 * riêng, nên không môi trường nào (kể cả **deployment CŨ còn sống**, thứ đã làm
 * lỗi kéo dài thêm sau khi vá env) đọc hay xoá được cookie của môi trường khác.
 *
 * `VERCEL_TARGET_ENV` trả cả tên môi trường TUỲ BIẾN ("test"); `VERCEL_ENV` chỉ
 * trả production|preview|development nên KHÔNG phân biệt được `test` với prod.
 * Không xác định được môi trường → KHÔNG bật cookie zone-wide (fail-safe).
 *
 * ⚠️ `AUTH_COOKIE_DOMAIN` phải là biến **Non-sensitive** trên Vercel: biến
 * Sensitive không tồn tại lúc build, mà middleware (edge) được build-time
 * inline ⇒ middleware và server sẽ lệch tên cookie → đá vô hạn về /login.
 */
const envSlug = (process.env.VERCEL_TARGET_ENV ?? process.env.VERCEL_ENV)
  ?.trim()
  .toLowerCase()
  .replace(/[^a-z0-9-]/g, "-");
const authCookieDomain = envSlug
  ? process.env.AUTH_COOKIE_DOMAIN?.trim() || undefined
  : undefined;
/** «Ghi nhớ đăng nhập» — cookie đánh dấu phiên tạm (`lib/auth/phien-tam.ts`): tên kèm môi trường, cùng domain với cookie phiên. */
const TEN_PHIEN_TAM = tenCookiePhienTam(envSlug);

// SEC-H01 — IP client cho rate-limit login.
//
// ⚠️ Bản cũ lấy phần tử ĐẦU của `x-forwarded-for`, tức đầu do CLIENT viết — kẻ dò mật khẩu
// tự chèn một IP khác mỗi request là trần 10 lượt/phút không bao giờ chạm tới. Luật chọn
// header + lý do đầy đủ nay ở `lib/security/client-ip.ts`; đừng đọc header thẳng ở đây nữa.
function getClientIp(request: Request | undefined): string {
  return ipChoRateLimit(request?.headers);
}

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
      roles: string[]; // Đợt 3B — tất cả vai trò (union quyền)
      centerId: string | null;
      grants: SessionGrant[];
      tokenVersion: number;
      phone: string | null; // AUTH-SĐT P3 — canonical 84XXXXXXXXX
      mustChangePassword?: boolean; // FA W5 — claim PH bị buộc đổi mật khẩu (chỉ khi cờ V2 bật lúc đăng nhập)
    } & DefaultSession["user"];
  }
  interface User {
    role?: string;
    roles?: string[];
    centerId?: string | null;
    grants?: SessionGrant[];
    tokenVersion?: number;
    phone?: string | null; // AUTH-SĐT P3
    mustChangePassword?: boolean; // FA W5
    phienTam?: string; // «Ghi nhớ đăng nhập» bỏ tích — BĂM nonce của cookie đánh dấu (chỉ đi vào JWT)
  }
}

/** Bỏ tích «Ghi nhớ» ⇒ `{ phienTam: <băm> }` + đặt cookie đánh dấu; còn lại `{}` (không thêm field nào vào user/JWT). */
async function capPhienTam(credentials: Partial<Record<string, unknown>> | undefined): Promise<{ phienTam?: string }> {
  if (!laPhienTam(credentials)) return {};
  const { nonce, bam } = await taoPhienTam();
  await datCookiePhienTam(nonce, TEN_PHIEN_TAM, { secure: process.env.NODE_ENV === "production", domain: authCookieDomain });
  return { phienTam: bam };
}

/** Cờ + khoá OAuth đọc lúc khởi động tiến trình (container nhận env khi chạy). TẮT ⇒ không provider, không đổi `pages`. */
const COI_GOOGLE = isPhDangNhapGoogleEnabled();

/**
 * Lệnh đổi phiên, CHỈ máy chủ đặt được (xem `chuyenPhienSang`). `POST /api/auth/session` là cửa công khai và cũng chạy callback `jwt` với
 * `trigger: "update"` ⇒ callback KHÔNG được đọc `session` (thân yêu cầu); không có lệnh ở đây thì mọi lượt update giữ nguyên token.
 */
const LENH_CHUYEN_PHIEN = new AsyncLocalStorage<{ tu: string; sang: string }>();

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  // Khoá các cửa tự tạo / tự liên kết tài khoản của Auth.js: mọi quyết định của đường Google nằm ở callback `signIn` (lib/auth/google-ph.ts).
  adapter: khoaAdapterGoogle(PrismaAdapter(db)),
  session: { strategy: "jwt" },
  // Trust the actual request Host header thay vì canonicalize sang
  // NEXTAUTH_URL/VERCEL_URL. Cần thiết khi production dùng custom domain
  // (satarobo.vn) trên Vercel — không thì redirect leak sang
  // satarobo-vn.vercel.app.
  trustHost: true,
  pages: {
    signIn: "/login",
    // Lỗi OAuth loại «cấu hình» mặc định rơi vào trang tiếng Anh của Auth.js ⇒ đưa về màn đăng nhập (một câu chung).
    ...(COI_GOOGLE ? { error: "/login" } : {}),
  },
  // F2 (Q41) — chỉ ghi đè cookie sessionToken khi bật SSO đa subdomain qua env.
  // Không bật (mặc định) → NextAuth tự dùng cookie host-only mặc định.
  ...(authCookieDomain && envSlug
    ? {
        cookies: {
          sessionToken: {
            // Tên KÈM môi trường: khác `authjs.session-token` mặc định VÀ khác
            // mọi môi trường khác → không ai đọc/xoá nhầm cookie của nhau.
            // Đổi tên = mọi user re-login 1 lần (force-logout chủ đích).
            name: `__Secure-sr-${envSlug}.session-token`,
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: true,
              domain: authCookieDomain,
            },
          },
        },
      }
    : {}),
  providers: [
    Credentials({
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        // AUTH-SĐT P3 — identifier là SĐT (canonical được) hoặc email; hai tập
        // không giao nhau nên RẼ NHÁNH thay vì OR — né hẳn bẫy `{ phone: null }`
        // (Prisma dịch thành `phone IS NULL` → khớp user ngẫu nhiên).
        const identifier = parsed.data.identifier;
        const canonical = canonicalPhone(identifier);

        // SEC-H01: chống brute-force / credential-stuffing — rate-limit theo IP + định danh.
        // Key CHUẨN HOÁ TRƯỚC (canonical/lowercase) — không thì `0818…` và `84818…`
        // là 2 key khác nhau = bypass. rateLimit() fail-soft (Upstash → memory khi
        // lỗi) nên KHÔNG khóa login hàng loạt khi Redis sự cố. Break-glass: đặt env
        // LOGIN_RATELIMIT_DISABLED=1 để tắt tạm.
        // ⚠️ KHÔNG đọc biến env của cửa tắt thẳng ở đây. Nó bị CHỐT CỨNG trên production
        // (bỏ qua + kêu to) — luật nằm ở `duocTatChanTanSuatDangNhap`, một chỗ, có test.
        //
        // ⚠️ Và đừng viết tên biến ấy ra trong chú thích: lưới `[CIP-14]` soi VĂN BẢN của
        // tệp này, nên một câu giải thích chứa đúng chuỗi đang cấm sẽ làm lưới đỏ. Đã dính
        // một lần lúc viết bản vá này.
        if (!duocTatChanTanSuatDangNhap()) {
          const ip = getClientIp(request);
          const idKey = canonical ?? identifier.toLowerCase();
          const [byIp, byId] = await Promise.all([
            rateLimit({ key: `login:ip:${ip}`, max: 10, windowMs: 60_000 }),
            rateLimit({ key: `login:id:${idKey}`, max: 5, windowMs: 60_000 }),
          ]);
          // Báo RIÊNG "quá nhiều lần" (lớp con CredentialsSignin, `code` = qua-nhieu-lan) thay vì null — người dùng không
          // còn tưởng mình sai mật khẩu khi đang bị khoá lượt. Khoá theo IP/định danh ĐÃ NHẬP nên không lộ tài khoản có tồn tại.
          if (!byIp.success || !byId.success) throw new QuaNhieuLanDangNhap();
        }

        // Email giữ NGUYÊN ngữ nghĩa so khớp cũ (raw, phân biệt hoa/thường) —
        // đổi sang lowercase là thay đổi hành vi, phải đo trùng lower(email)
        // trên PROD trước (scripts/sql/login-email-case.sql).
        const user = await db.user.findFirst({
          where: canonical ? { phone: canonical } : { email: identifier },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            password: true,
            role: true,
            roles: true,
            centerId: true,
            isActive: true,
            deletedAt: true,
            accountStatus: true,
            mustChangePassword: true, // FA W5 — cột thêm vào select SẴN CÓ (0 truy vấn mới); W4 cũng cần — giữ MỘT dòng
          },
        });

        if (!user || !user.password || user.deletedAt || !user.isActive) {
          return null;
        }
        // AUTH-SĐT P0 §3.6 — chặn tường minh theo accountStatus.
        // PENDING_ACTIVATION/DISABLED trước đây bị chặn TÌNH CỜ vì các tài khoản
        // đó có `password = null`. Hàng rào ấy biến mất ngay khi có bất kỳ đường
        // đăng nhập nào không dựa vào mật khẩu, hoặc khi ai đó đặt mật khẩu cho
        // một tài khoản chưa kích hoạt.
        if (user.accountStatus !== "ACTIVE") return null;

        const valid = await bcrypt.compare(parsed.data.password, user.password);
        if (!valid) return null;

        // FA W4 — mật khẩu KHỞI TẠO của tài khoản gia đình: hết hạn / chỉ MỘT lần đăng nhập. Tra cứu CHỈ khi PARENT ∧ mustChangePassword;
        // mọi đăng nhập khác thêm 0 truy vấn. Tài khoản không do luồng gia đình cấp (kể cả PH bị admin reset) luôn qua. Lỗi ⇒ từ chối (fail-closed).
        // KHÔNG phụ thuộc cờ Góc gia đình V2 (F-B của W6b): gác áp theo DẤU FA (bền, sống cả khi cờ tắt) — tắt cờ để rollback chỉ dừng việc CẤP MỚI,
        // không được biến mật khẩu khởi tạo đã gửi thành mật khẩu vĩnh viễn / dùng nhiều lần.
        // L5-3: cờ Góc gia đình TẮT ⇒ chỉ gác khi tài khoản CÓ VÉ mật khẩu khởi tạo; không vé / lỗi tra ⇒ ĐƯỜNG CŨ (không từ chối). Cờ BẬT ⇒ fail-closed như đã chốt.
        if (user.role === "PARENT" && user.mustChangePassword) {
          const nghiemNgat = isPhTuDangKyEnabled();
          try {
            const { choPhepDangNhapMatKhauKhoiTao } = await import("@/lib/parents/mat-khau-khoi-tao");
            if (!(await choPhepDangNhapMatKhauKhoiTao({ userId: user.id, hashHienTai: user.password, nghiemNgat }))) return null;
          } catch {
            if (nghiemNgat) return null;
          }
        }

        return {
          ...(await dungUserPhien(user)),
          // «Ghi nhớ đăng nhập» BỎ tích ⇒ phiên tạm: đặt cookie đánh dấu (không hạn) + băm vào JWT. Tích / biểu mẫu không có ô ⇒ không claim (như cũ).
          ...(await capPhienTam(credentials)),
        };
      },
    }),
    // Google — CHỈ khi cờ bật và đủ khoá. PKCE + state giữ mặc định. KHÔNG `allowDangerousEmailAccountLinking`.
    ...(COI_GOOGLE
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            authorization: { params: { scope: "openid email profile", prompt: "select_account" } },
          }),
        ]
      : []),
  ],
  // US-14b Đợt 6 — LƯỚI THỨ BA thu hồi đăng ký push khi tài khoản đã chết.
  //
  // Đây là điểm DUY NHẤT mà mọi lượt POST tới endpoint signout đều đi qua (đo ở
  // `@auth/core/lib/actions/signout.js`), nên nó phủ cả đường mà repo không tự gọi:
  // ai POST thẳng `/api/auth/signout`, gồm trang xác nhận đăng xuất mặc định của Auth.js.
  // Hai nửa đã có (`app/(auth)/dang-xuat/route.ts` + `lib/auth/logout-client.ts`) GIỮ NGUYÊN —
  // nửa client là thứ duy nhất biết endpoint của MÁY ĐANG NGỒI, mà event này không biết.
  //
  // ⚠️ Hàm được nối vào đây chỉ gỡ khi tài khoản THẬT SỰ chết. Nối một hàm "gỡ tất cả" vào đây
  // là đảo ngược quyết định vận hành ở `lib/push/thu-hoi.ts`: event phát ở MỌI lượt đăng xuất,
  // nên mỗi lần nhân viên đăng xuất khỏi máy công ty sẽ mất push trên điện thoại riêng.
  //
  // ⚠️ Dòng nối dây này có test canh (`lib/push/thu-hoi.test.ts` quét chính tệp này) — gỡ nó là
  // gỡ lưới thứ ba mà không cổng nào khác biết, đúng loại hỏng câm của bài học `soDong` ở Đợt 5.
  events: { signOut: thuHoiKhiAuthSignOut },
  callbacks: {
    // Chạy cho MỌI provider: đường mật khẩu đã do `authorize` quyết ⇒ qua.
    async signIn({ account, profile }) {
      if (account?.provider !== GOOGLE) return true;
      try {
        // Có vé ⇒ đang LIÊN KẾT từ Hồ sơ gia đình: chỉ nối hoặc từ chối, không bao giờ rơi xuống bốn luật (vé hỏng cũng vậy). Trả đường dẫn, không trả
        // `true` ⇒ Auth.js không cấp phiên mới, phiên đang có (kể cả «không ghi nhớ») giữ nguyên.
        const { layCookieVe, xoaCookieVe } = await import("@/lib/auth/ve-lien-ket");
        const ve = await layCookieVe();
        if (ve !== undefined) {
          await xoaCookieVe();
          const { hoanTatLienKet, VE_HO_SO_DA_NOI, VE_HO_SO_LOI } = await import("@/lib/auth/lien-ket-google");
          return (await hoanTatLienKet(profile, ve)) ? VE_HO_SO_DA_NOI : VE_HO_SO_LOI;
        }
        const { taoGoogleDeps } = await import("@/lib/auth/google-ph-prisma");
        return (await quyetDinhGoogle(profile, taoGoogleDeps())).ok ? true : VE_LOI_GOOGLE;
      } catch (e) {
        // Chỉ LOẠI lỗi — thông điệp Prisma / Auth.js có thể mang email hoặc mã Google.
        console.error("[dang-nhap-google] lỗi hệ thống:", e instanceof Error ? e.name : "khong-ro");
        return VE_LOI_GOOGLE;
      }
    },
    async jwt({ token, user: userGoc, account, trigger }) {
      let user = userGoc;
      const lenh = !user && trigger === "update" ? LENH_CHUYEN_PHIEN.getStore() : undefined;
      if (lenh && token.id === lenh.tu && (await phienTamHopLe(token.phienTam, TEN_PHIEN_TAM))) {
        const u = await userPhienGoogle(lenh.sang); // cùng cổng trạng thái với đăng nhập Google
        if (u) {
          user = u;
          Object.assign(token, { sub: u.id, name: u.name, email: u.email, picture: null, mustChangePassword: undefined });
        }
      }
      if (user && account?.provider === GOOGLE) {
        const u = await userPhienGoogle(user.id);
        if (!u) return null;
        user = u;
      }
      // Khi user mới login (authorize trả user), copy fields vào token.
      if (user) {
        token.id = user.id;
        token.role = user.role ?? "SALES_CSM";
        token.roles = user.roles ?? (user.role ? [user.role] : []);
        token.centerId = user.centerId ?? null;
        token.grants = user.grants ?? [];
        token.tokenVersion = user.tokenVersion ?? 0;
        token.phone = user.phone ?? null; // AUTH-SĐT P3
        if (user.mustChangePassword !== undefined) token.mustChangePassword = user.mustChangePassword; // FA W5 — chỉ khi có claim (cờ V2 bật lúc đăng nhập); còn lại JWT y hệt cũ
        if (user.phienTam) token.phienTam = user.phienTam; // «Ghi nhớ» bỏ tích; vắng ⇒ JWT y hệt cũ
        return token; // vừa đăng nhập: cookie đánh dấu mới đặt trong CHÍNH request này ⇒ không kiểm lại ở đây
      }
      // Phiên tạm: mỗi lần đọc phiên đều so cookie đánh dấu (đóng trình duyệt ⇒ mất cookie ⇒ null ⇒ Auth.js xoá cookie phiên). Không claim ⇒ qua.
      if (!(await phienTamHopLe(token.phienTam, TEN_PHIEN_TAM))) return null;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) ?? (token.sub as string);
        // Phase T0.1 — compat shim: JWT cũ (trước rename) còn role MANAGER/SALES.
        // Map sang tên mới để staff đang đăng nhập không mất quyền cho tới khi
        // token hết hạn / re-login. Có thể bỏ shim sau 1-2 tuần.
        session.user.role = migrateLegacyRole(
          (token.role as string) ?? "SALES_CSM",
        );
        // Đợt 3B — roles (union), map legacy + đảm bảo chứa vai trò chính.
        // Token cũ (trước 3B) chưa có roles → fallback [role]. User cần re-login
        // để token mang roles đầy đủ khi được gán thêm vai trò.
        const rawRoles = (token.roles as string[] | undefined) ?? [];
        const mappedRoles = rawRoles.map(migrateLegacyRole);
        const withPrimary = mappedRoles.includes(session.user.role)
          ? mappedRoles
          : [session.user.role, ...mappedRoles];
        session.user.roles = withPrimary.length > 0 ? withPrimary : [session.user.role];
        session.user.centerId = (token.centerId as string | null) ?? null;
        session.user.grants = (token.grants as SessionGrant[]) ?? [];
        session.user.tokenVersion = (token.tokenVersion as number) ?? 0;
        session.user.phone = (token.phone as string | null) ?? null; // AUTH-SĐT P3
        if (token.mustChangePassword === true) session.user.mustChangePassword = true; // FA W5 — vắng claim ⇒ undefined (proxy đọc `=== true`)
      }
      return session;
    },
  },
});

/**
 * Đổi phiên ĐANG MỞ của `tu` sang `sang` mà không bắt đăng nhập lại. Chỉ gọi ngay sau khi máy chủ đã chứng minh người dùng là chủ của cả hai
 * (gộp Google sau OTP — ADR 0001 §10). `false` ⇒ phiên chưa đổi, nơi gọi đưa người dùng đi đăng nhập lại.
 */
export async function chuyenPhienSang(p: { tu: string; sang: string }): Promise<boolean> {
  const s = await LENH_CHUYEN_PHIEN.run(p, () => unstable_update({}));
  return s?.user?.id === p.sang;
}

type NguoiDungPhien = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  role: string;
  roles: string[];
  centerId: string | null;
  mustChangePassword: boolean;
};

/** MỘT chỗ dựng user đưa vào JWT cho CẢ hai đường (mật khẩu + Google) ⇒ bộ claim không lệch nhau. Kèm ghi `lastLoginAt`. */
async function dungUserPhien(user: NguoiDungPhien) {
  // Phase 5.3.0: update lastLoginAt + load per-user grants + fresh
  // tokenVersion in parallel để giảm login latency.
  const [, grants, fresh] = await Promise.all([
    db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    }),
    db.userPermissionGrant.findMany({
      where: { userId: user.id },
      select: { action: true, grant: true },
    }),
    db.user.findUnique({
      where: { id: user.id },
      select: { tokenVersion: true },
    }),
  ]);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    // Đợt 3B — đảm bảo roles luôn chứa vai trò chính (back-compat user cũ).
    roles: user.roles.length > 0 ? user.roles : [user.role],
    centerId: user.centerId,
    grants,
    tokenVersion: fresh?.tokenVersion ?? 0,
    // FA W5 — chỉ PH thuần + cờ V2 bật mới có claim; còn lại `undefined`.
    mustChangePassword: layClaimPhaiDoiMatKhau(user, isGocGiaDinhV2Enabled()),
  };
}

/** Đường Google: đọc lại user từ DB (KHÔNG tin bản ghi thô adapter trả — có cả hash mật khẩu) + kiểm trạng thái lần cuối. `null` ⇒ không cấp phiên. */
async function userPhienGoogle(userId: string | undefined) {
  if (!userId) return null;
  const u = await db.user.findFirst({
    where: { id: userId },
    select: {
      id: true, name: true, email: true, phone: true, role: true, roles: true, centerId: true, isActive: true,
      deletedAt: true, accountStatus: true, mustChangePassword: true, emailVerified: true,
    },
  });
  return u && duocVaoBangGoogle(u) ? dungUserPhien(u) : null;
}
