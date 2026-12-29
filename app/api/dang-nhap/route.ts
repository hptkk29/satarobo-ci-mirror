// ĐĂNG NHẬP BẰNG POST THUẦN — chạy được KHI JAVASCRIPT CỦA TRANG KHÔNG KHỞI ĐỘNG (iPhone đời cũ, tệp tải hỏng, mạng chặn).
// `<form method="post" action="/api/dang-nhap">` trong `app/(auth)/login/login-form.tsx` gửi thẳng tới đây. Máy chạy được
// JavaScript vẫn đi đường cũ (`signIn` của next-auth/react) — đường này CHỈ là lưới đỡ.
//
// KHÔNG có cơ chế xác thực thứ hai: gọi đúng `signIn` của `lib/auth.ts` ⇒ cùng `authorize` (giới hạn lượt 10/IP + 5/định danh mỗi phút,
// `accountStatus`, bcrypt), cùng cookie phiên. Giới hạn lượt CHỈ đếm trong `authorize` — route này KHÔNG đếm riêng.
// CSRF: `signIn` phía server bỏ token CSRF của Auth.js ⇒ lớp chống là `kiemTraNguonGoc` (fail-closed: Origin/Referer phải thuộc tập host cho phép).
//
// Mọi kết thúc là 303 (đổi POST thành GET) với `Location` TƯƠNG ĐỐI đã percent-encode — không phụ thuộc `request.url` sau Caddy.
// Đây là cửa TRƯỚC đăng nhập nên không có `auth()`/`can()`. Tuyệt đối không log formData, mật khẩu, định danh hay lỗi gốc.

import { NextResponse } from "next/server";
import { signIn } from "@/lib/auth";
import { DICH_MAC_DINH, dichSauDangNhap } from "@/lib/auth/dich-sau-dang-nhap";
import { HOSTS_DANG_NHAP_HOP_LE } from "@/lib/auth/hosts";
import { MA_QUA_NHIEU_LAN, type MaLoiDangNhap } from "@/lib/auth/loi-dang-nhap";
import { kiemTraNguonGoc } from "@/lib/auth/nguon-goc-dang-nhap";
import { TRUONG_CO_CHON, TRUONG_GHI_NHO } from "@/lib/auth/phien-tam-truong";
import { henGhiSuKien } from "@/lib/goc-gia-dinh/server/su-kien-may-chu";
import { loginSchema } from "@/lib/validators/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Trần BYTE THẬT của thân biểu mẫu (đo khi đọc, không theo Content-Length). Một biểu mẫu đăng nhập chỉ vài trăm byte; mật khẩu dài đi qua bcrypt rất tốn. */
const TRAN_BYTE = 8 * 1024;

function chuyen303(diaChi: string): NextResponse {
  return new NextResponse(null, { status: 303, headers: { Location: diaChi, "Cache-Control": "no-store" } });
}

function veTrangDangNhap(ma: MaLoiDangNhap, dich: string): NextResponse {
  const q = new URLSearchParams({ loi: ma });
  if (dich !== DICH_MAC_DINH) q.set("callbackUrl", dich);
  return chuyen303(`/login?${q.toString()}`);
}

/** Đọc `type`/`code` bằng cấu trúc, không `instanceof`: Next đóng gói mỗi điểm vào riêng nên lớp lỗi có thể bị nhân bản. */
function docLoiAuth(e: unknown): { type: string | null; code: string | null } {
  if (typeof e !== "object" || e === null) return { type: null, code: null };
  const o = e as { type?: unknown; code?: unknown };
  return {
    type: typeof o.type === "string" ? o.type : null,
    code: typeof o.code === "string" ? o.code : null,
  };
}

function maLoiTuSignIn(e: unknown): MaLoiDangNhap {
  const { type, code } = docLoiAuth(e);
  if (type === "CredentialsSignin") return code === MA_QUA_NHIEU_LAN ? "qua-nhieu-lan" : "thong-tin";
  // Chỉ log LOẠI lỗi (chuỗi ngắn do thư viện đặt) — không log thông điệp/nguyên nhân vì có thể mang mật khẩu hoặc định danh.
  console.error("[api-dang-nhap] lỗi hệ thống:", type ?? "khong-ro");
  return "he-thong";
}

function chuoi(v: string | null): string | null {
  return typeof v === "string" ? v : null;
}

/**
 * Đọc thân biểu mẫu urlencoded, DỪNG ngay khi vượt `TRAN_BYTE` BYTE THẬT (không tin `Content-Length`: thân chunked không có nó,
 * và nó khai sai được). `null` = từ chối (sai loại nội dung / quá lớn / đọc lỗi). Chỉ nhận `application/x-www-form-urlencoded` —
 * biểu mẫu đăng nhập không có `enctype`, nên trình duyệt luôn gửi đúng loại này.
 */
async function docThanBieuMau(request: Request): Promise<URLSearchParams | null> {
  const loai = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (loai !== "application/x-www-form-urlencoded") return null;
  const khai = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(khai) && khai > TRAN_BYTE) return null;
  if (!request.body) return new URLSearchParams();
  const doc = request.body.getReader();
  const manh: Uint8Array[] = [];
  let tong = 0;
  try {
    for (;;) {
      const { done, value } = await doc.read();
      if (done) break;
      tong += value.byteLength;
      if (tong > TRAN_BYTE) {
        await doc.cancel().catch(() => {});
        return null;
      }
      manh.push(value);
    }
  } catch {
    return null;
  }
  const gop = new Uint8Array(tong);
  let vt = 0;
  for (const m of manh) {
    gop.set(m, vt);
    vt += m.byteLength;
  }
  return new URLSearchParams(new TextDecoder("utf-8", { fatal: false }).decode(gop));
}

/**
 * `signIn(..., { redirect: false })` KHÔNG ném cũng chưa chắc là thành công: Auth.js có đường trả về một URL trang lỗi
 * (`/login?error=CredentialsSignin&code=...`) thay vì ném. Chỉ coi là THÀNH CÔNG khi kết quả là chuỗi, đọc được thành URL, và
 * KHÔNG mang tham số `error`. Bất cứ thứ gì khác ⇒ mã lỗi (fail-closed) — không bao giờ ra Location thành công.
 */
function maLoiTuKetQuaSignIn(ket: unknown): MaLoiDangNhap | null {
  if (typeof ket !== "string") return "he-thong";
  let u: URL;
  try {
    u = new URL(ket, "http://dich.invalid");
  } catch {
    return "he-thong";
  }
  if (!u.searchParams.has("error")) return null;
  if (u.searchParams.get("code") === MA_QUA_NHIEU_LAN) return "qua-nhieu-lan";
  return u.searchParams.get("error") === "CredentialsSignin" ? "thong-tin" : "he-thong";
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const hosts = new Set(HOSTS_DANG_NHAP_HOP_LE);
    // `Host` của chính request (cho test.satarobo.vn / localhost): Origin trùng Host là cùng nguồn — đúng phép so Next áp cho Server Action.
    const host = request.headers.get("host")?.trim().toLowerCase();
    if (host) hosts.add(host);

    const nguon = kiemTraNguonGoc(request.headers, hosts);
    if (!nguon.ok) {
      // Chỉ đếm theo LÝ DO (enum cố định), không in giá trị header.
      console.warn("[api-dang-nhap] chặn nguồn gửi:", nguon.lyDo);
      return veTrangDangNhap("nguon-goc", DICH_MAC_DINH);
    }

    const form = await docThanBieuMau(request);
    if (!form) return veTrangDangNhap("dinh-dang", DICH_MAC_DINH);

    const dich = dichSauDangNhap(form.get("callbackUrl"));
    const parsed = loginSchema.safeParse({
      identifier: chuoi(form.get("identifier")),
      password: chuoi(form.get("password")),
    });
    if (!parsed.success) return veTrangDangNhap("dinh-dang", dich);

    let ketQua: unknown;
    try {
      ketQua = await signIn("credentials", {
        identifier: parsed.data.identifier,
        password: parsed.data.password,
        // «Ghi nhớ đăng nhập» — chỉ chuyển nguyên chữ "1" (ô có / ô tích); `authorize` quyết phiên tạm (lib/auth/phien-tam.ts).
        [TRUONG_CO_CHON]: form.get(TRUONG_CO_CHON) === "1" ? "1" : "",
        [TRUONG_GHI_NHO]: form.get(TRUONG_GHI_NHO) === "1" ? "1" : "",
        redirect: false,
        redirectTo: dich,
      });
    } catch (e) {
      await henGhiSuKien("auth_failure", "chung");
      return veTrangDangNhap(maLoiTuSignIn(e), dich);
    }
    const loi = maLoiTuKetQuaSignIn(ketQua);
    await henGhiSuKien(loi ? "auth_failure" : "auth_success", "chung");
    if (loi) {
      // Chỉ LOẠI lỗi — không log URL kết quả.
      if (loi === "he-thong") console.error("[api-dang-nhap] signIn trả kết quả không phải thành công");
      return veTrangDangNhap(loi, dich);
    }
    return chuyen303(dich);
  } catch (e) {
    console.error("[api-dang-nhap] lỗi ngoài dự kiến:", e instanceof Error ? e.name : "khong-ro");
    return veTrangDangNhap("he-thong", DICH_MAC_DINH);
  }
}

/** Mở đường này bằng GET (gõ URL, bookmark, crawler) không phải đăng nhập — nói rõ chỉ nhận POST. */
export function GET(): Response {
  return new Response(null, { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
}
