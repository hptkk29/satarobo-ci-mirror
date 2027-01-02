// BẮT ĐẦU đăng nhập bằng Google (ADR docs/tai-khoan/adr/0001-dang-nhap-google.md) — `<form method="post">` thuần, chạy được khi JavaScript không khởi động.
// Phần quyết định tài khoản KHÔNG ở đây mà ở callback `signIn` (lib/auth/google-ph.ts). Route này chỉ: cờ · đúng host gốc · nguồn gửi · trần lượt ·
// đích đã lọc, rồi nhờ Auth.js dựng URL Google (state + PKCE). Không log email, mã, URL kết quả.
import { NextResponse } from "next/server";
import { auth, signIn } from "@/lib/auth";
import { DICH_MAC_DINH, dichSauDangNhap } from "@/lib/auth/dich-sau-dang-nhap";
import { gocGoogle, urlGoogleHopLe } from "@/lib/auth/goc-google";
import { GOOGLE, VE_LOI_GOOGLE } from "@/lib/auth/google-ph";
import { kiemTraNguonGoc } from "@/lib/auth/nguon-goc-dang-nhap";
import { xoaCookieVe } from "@/lib/auth/ve-lien-ket";
import { isPhDangNhapGoogleEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { ipChoRateLimit } from "@/lib/security/client-ip";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function chuyen303(diaChi: string): NextResponse {
  return new NextResponse(null, { status: 303, headers: { Location: diaChi, "Cache-Control": "no-store" } });
}

export async function POST(request: Request): Promise<Response> {
  if (!isPhDangNhapGoogleEnabled()) return new Response(null, { status: 404 });
  try {
    const host = request.headers.get("host")?.trim().toLowerCase() ?? "";
    const goc = gocGoogle(host);
    if (!goc) return chuyen303(VE_LOI_GOOGLE);
    const nguon = kiemTraNguonGoc(request.headers, new Set([host]));
    if (!nguon.ok) {
      console.warn("[dang-nhap-google] chặn nguồn gửi:", nguon.lyDo);
      return chuyen303("/login?loi=nguon-goc");
    }
    const { success } = await rateLimit({ key: `login-google:ip:${ipChoRateLimit(request.headers)}`, max: 10, windowMs: 60_000 });
    if (!success) return chuyen303("/login?loi=qua-nhieu-lan");

    const dich = dichSauDangNhap(new URL(request.url).searchParams.get("callbackUrl"));
    // Đang có phiên ⇒ không mở lượt mới (đổi tài khoản = đăng xuất trước); proxy đưa tiếp từ /login về đúng khu.
    if ((await auth())?.user) return chuyen303(dich === DICH_MAC_DINH ? "/login" : `/login?${new URLSearchParams({ callbackUrl: dich })}`);

    // Vé liên kết bỏ dở (bấm «Liên kết Google» rồi quay ra) không được biến lượt ĐĂNG NHẬP này thành liên kết.
    await xoaCookieVe();
    const url: unknown = await signIn(GOOGLE, { redirect: false, redirectTo: dich });
    if (!urlGoogleHopLe(url, goc)) {
      console.error("[dang-nhap-google] URL bắt đầu không hợp lệ");
      return chuyen303(VE_LOI_GOOGLE);
    }
    return chuyen303(url);
  } catch (e) {
    console.error("[dang-nhap-google] lỗi khi bắt đầu:", e instanceof Error ? e.name : "khong-ro");
    return chuyen303(VE_LOI_GOOGLE);
  }
}

export function GET(): Response {
  return new Response(null, { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
}
