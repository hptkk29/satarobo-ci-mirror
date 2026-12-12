// lib/media/phuc-vu.ts — dựng phản hồi HTTP cho ảnh tin tức: ETag theo sha256, cache dài, tiêu đề an toàn. Kiểu nội dung lấy từ DB (đã kiểm byte lúc tải
// lên), KHÔNG từ tên tệp/đuôi.
import { laKhoaMediaHopLe } from "@/lib/news/content-schema";

export type DongAnh = { sha256: string; mime: string; bytes: number };

/** Khoá từ các đoạn đường dẫn (`/api/news-media/news/ab/xxx.webp`); sai dạng ⇒ null. Chỉ nhận tiền tố `news/`. */
export function khoaTuDoan(doan: string[] | undefined): string | null {
  if (!doan || doan.length === 0 || doan.length > 6) return null;
  let key: string;
  try {
    key = doan.map((d) => decodeURIComponent(d)).join("/");
  } catch {
    return null;
  }
  return key.startsWith("news/") && laKhoaMediaHopLe(key) ? key : null;
}

function khopEtag(ifNoneMatch: string | null, etag: string): boolean {
  if (!ifNoneMatch) return false;
  return ifNoneMatch
    .split(",")
    .map((s) => s.trim().replace(/^W\//, ""))
    .some((s) => s === etag || s === "*");
}

const AN_TOAN = {
  "x-content-type-options": "nosniff",
  // Ảnh phục vụ trên chính origin của site: chặn mọi thực thi nếu một tệp lạ lọt qua kiểm byte.
  "content-security-policy": "default-src 'none'; sandbox",
  "cross-origin-resource-policy": "same-origin",
} as const;

export function phanHoiAnh(req: Request, dong: DongAnh, bytes: Uint8Array, kieu: "cong-khai" | "admin"): Response {
  const etag = `"${dong.sha256}"`;
  // TÁI XÁC THỰC (kiểm toán L5 #1356 mục 4): gỡ bài / đổi trạng thái / tắt cờ phải có hiệu lực trong thời gian NGẮN. Công khai: `max-age=60, must-revalidate` + ETag
  // (hết 60 giây trình duyệt/proxy hỏi lại bằng If-None-Match: bài còn đăng ⇒ 304 rẻ; đã gỡ ⇒ 404). KHÔNG `stale-while-revalidate`, KHÔNG cache dài.
  // Admin: `private, no-cache` (luôn hỏi lại, vẫn 304 nhờ ETag). Ảnh này KHÔNG đi qua bộ tối ưu của next/image (xem lib/media/url-anh.ts) nên không có tầng cache 4 giờ.
  const cache = kieu === "cong-khai" ? "public, max-age=60, must-revalidate" : "private, no-cache";
  if (khopEtag(req.headers.get("if-none-match"), etag)) {
    return new Response(null, { status: 304, headers: { etag, "cache-control": cache, ...AN_TOAN } });
  }
  return new Response(bytes as unknown as BodyInit, {
    status: 200,
    headers: { "content-type": dong.mime, "content-length": String(dong.bytes), etag, "cache-control": cache, ...AN_TOAN },
  });
}

export const khongTimThay = (): Response => new Response("Not found", { status: 404, headers: { "cache-control": "no-store", ...AN_TOAN } });
