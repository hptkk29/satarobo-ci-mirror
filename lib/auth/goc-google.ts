/**
 * Gốc (origin) DUY NHẤT của luồng đăng nhập Google ở mỗi môi trường — redirect URI khai ở Google Cloud là `<gốc>/api/auth/callback/google`.
 *
 * Vì sao không tin URL của request: đo 27/12/2026, `/api/auth/providers` trên PROD trả `https://0.0.0.0:3000/...` ở MỌI host (server standalone
 * dựng `request.url` từ địa chỉ lắng nghe; `NEXTAUTH_URL` của PROD để trống; TEST có đặt nên đúng). Để nguyên thì redirect URI lúc đổi mã lệch
 * lúc xin mã và người dùng bị đưa về 0.0.0.0. Đăng nhập mật khẩu không dính vì dùng đường tương đối.
 *
 * THUẦN: nhận `host` + env, không đọc request.
 */
import { HOSTS_DANG_NHAP_HOP_LE } from "@/lib/auth/hosts";

const HOST_PROD = "satarobo.vn";
/** Host PROD có màn /login cho phụ huynh nhưng không phải gốc ⇒ nút là LIÊN KẾT về gốc. Host nhân sự ⇒ không vẽ nút. */
const HOST_PH_PHU: ReadonlySet<string> = new Set(["www.satarobo.vn", "hocvien.satarobo.vn"]);

type Env = Record<string, string | undefined>;

function gocTuEnv(env: Env): URL | null {
  const tho = env.NEXTAUTH_URL?.trim();
  if (!tho) return null;
  try {
    const u = new URL(tho);
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
}

/** Gốc công khai nếu request ĐANG ở đúng host gốc; mọi host khác ⇒ `null` (fail-closed: không bắt đầu, không nhận callback). */
export function gocGoogle(hostTho: string | null | undefined, env: Env = process.env): string | null {
  const host = hostTho?.trim().toLowerCase();
  if (!host) return null;
  if (host === HOST_PROD) return `https://${HOST_PROD}`;
  if (HOSTS_DANG_NHAP_HOP_LE.has(host)) return null;
  const e = gocTuEnv(env);
  if (e) return e.host.toLowerCase() === host ? e.origin : null;
  return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? `http://${host}` : null;
}

/** Gốc phải tới để liên kết Google khi phụ huynh đang ở `host` (hồ sơ nằm trên `hocvien.`, callback chỉ ở gốc). Host nhân sự / lạ ⇒ `null`. */
export function gocGoogleChoPhuHuynh(host: string | null | undefined, env: Env = process.env): string | null {
  return gocGoogle(host, env) ?? (HOST_PH_PHU.has(host?.trim().toLowerCase() ?? "") ? `https://${HOST_PROD}` : null);
}

/** Chỉ rời site khi URL đúng là trang đồng ý của Google VÀ redirect URI đúng gốc của môi trường (lệch ⇒ người dùng sẽ kẹt ở Google hoặc về host lạ). */
export function urlGoogleHopLe(url: unknown, goc: string): url is string {
  if (typeof url !== "string") return false;
  try {
    const u = new URL(url);
    return u.origin === "https://accounts.google.com" && u.searchParams.get("redirect_uri") === `${goc}/api/auth/callback/google`;
  } catch {
    return false;
  }
}

export type NutGoogle = { kieu: "gui" } | { kieu: "lien-ket"; href: string };

/** Nút Google ở host này: gửi thẳng / liên kết về host gốc / không vẽ. */
export function nutGoogleTheoHost(host: string | null | undefined, env: Env = process.env): NutGoogle | null {
  if (gocGoogle(host, env)) return { kieu: "gui" };
  return HOST_PH_PHU.has(host?.trim().toLowerCase() ?? "") ? { kieu: "lien-ket", href: `https://${HOST_PROD}/login` } : null;
}
