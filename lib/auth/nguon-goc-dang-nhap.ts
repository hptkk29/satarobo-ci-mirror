// Kiểm NGUỒN GỬI của biểu mẫu đăng nhập POST thuần (`app/api/dang-nhap/route.ts`) — hàm THUẦN, fail-closed.
//
// Vì sao cần: `signIn` phía server bỏ token CSRF của Auth.js (`skipCSRFCheck`), nên đường POST thuần không có lớp CSRF nào
// ngoài phép so nguồn gửi này. Cookie phiên là SameSite=Lax chặn một phần, nhưng đăng nhập cưỡng bức (login CSRF) vẫn cần chặn.
//
// Luật (thứ tự):
//   1. `Sec-Fetch-Site: cross-site` ⇒ từ chối (lớp phụ — trình duyệt cũ không gửi header này thì bỏ qua).
//   2. Có `Origin`: `null` ⇒ từ chối; không đọc được ⇒ từ chối; host (kèm cổng) phải thuộc tập cho phép.
//   3. Không có `Origin` thì xét `Referer` theo đúng luật host ấy.
//   4. Thiếu CẢ HAI ⇒ từ chối (fail-closed). Không có ngoại lệ "không header thì cho qua".
//
// Tập host cho phép do nơi gọi truyền vào (`HOSTS_DANG_NHAP_HOP_LE` ở `lib/auth/hosts.ts` + `Host` của chính request).

export type KetQuaNguonGoc = { ok: true } | { ok: false; lyDo: LyDoTuChoiNguonGoc };

export type LyDoTuChoiNguonGoc =
  | "cross-site"
  | "origin-null"
  | "origin-khong-doc-duoc"
  | "origin-la"
  | "referer-khong-doc-duoc"
  | "referer-la"
  | "thieu-ca-hai";

type DocHeader = { get(ten: string): string | null };

/**
 * Host (kèm cổng) của một URL nguồn, hoặc `null` nếu KHÔNG đạt chuẩn — fail-closed:
 *   · scheme CHỈ http/https; không userinfo (`https://x@hocvien.satarobo.vn` đọc ra host đúng nhưng là kiểu gài ký tự);
 *   · host phải so CHÍNH XÁC với tập cho phép (không hậu tố/tiền tố, không dấu chấm cuối — `URL.host` giữ nguyên dấu chấm nên không khớp);
 *   · `chiLaOrigin`: `Origin` do trình duyệt dựng luôn có dạng `scheme://host[:port]` — có path/query/hash, hoặc cổng mặc định
 *     (`:443` trên https), hoặc chữ hoa/khoảng trắng thừa là KHÔNG phải đầu vào trình duyệt thật ⇒ từ chối.
 */
function hostCuaUrl(tho: string, chiLaOrigin: boolean): string | null {
  try {
    const u = new URL(tho);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (u.username !== "" || u.password !== "") return null;
    if (u.host === "") return null;
    if (chiLaOrigin && tho !== u.origin) return null;
    return u.host.toLowerCase();
  } catch {
    return null;
  }
}

export function kiemTraNguonGoc(headers: DocHeader, hostsChoPhep: ReadonlySet<string>): KetQuaNguonGoc {
  if (headers.get("sec-fetch-site")?.trim().toLowerCase() === "cross-site") return { ok: false, lyDo: "cross-site" };

  const origin = headers.get("origin");
  if (origin !== null && origin.trim() !== "") {
    if (origin.trim().toLowerCase() === "null") return { ok: false, lyDo: "origin-null" };
    const host = hostCuaUrl(origin.trim(), true);
    if (host === null) return { ok: false, lyDo: "origin-khong-doc-duoc" };
    return hostsChoPhep.has(host) ? { ok: true } : { ok: false, lyDo: "origin-la" };
  }

  const referer = headers.get("referer");
  if (referer !== null && referer.trim() !== "") {
    const host = hostCuaUrl(referer.trim(), false);
    if (host === null) return { ok: false, lyDo: "referer-khong-doc-duoc" };
    return hostsChoPhep.has(host) ? { ok: true } : { ok: false, lyDo: "referer-la" };
  }

  return { ok: false, lyDo: "thieu-ca-hai" };
}
