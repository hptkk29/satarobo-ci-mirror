"use server";

import { auth } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { getRequestMetadata } from "@/lib/audit/headers";
import { getSetting } from "@/lib/settings/service";
import { isPhTuDangKyEnabled } from "@/lib/flags";
import { gopIpChoGioiHan } from "@/lib/disc/phone-key";
import { hoanTatDangKy, xinMaDangKy } from "@/lib/parents/tu-dang-ky";
import { taoDangKyDeps } from "@/lib/parents/tu-dang-ky-prisma";
import { henGhiSuKien } from "@/lib/goc-gia-dinh/server/su-kien-may-chu";

// HF6 W4 §1 — nhánh «PH tự đăng ký» của /kich-hoat (?dang-ky=1). Hai action CÔNG KHAI (chưa đăng nhập) — không có `can()` để gọi (chưa có
// actor); cổng tương đương: cờ · phiên (đang đăng nhập ⇒ từ chối) · trần IP · trần theo định danh + cầu chì toàn cục (trong lõi) · OTP bắt buộc
// trước mọi phép ghi · phản hồi đồng nhất + sàn thời gian (chống dò tài khoản). Server Action Next có kiểm Origin (CSRF) sẵn.
// KHÔNG chạm `requestActivationOtp`/`activateAccount` (./_actions.ts) — khách đang dùng /kich-hoat giữ nguyên hành vi.
// Không log định danh/mã/mật khẩu.

type KetQua = { ok: boolean; error?: string; cooldownSec?: number };

const TAT: KetQua = { ok: false, error: "Tính năng chưa mở" };
const MIN_RESPONSE_MS = 900;
async function padTiming(startedAt: number): Promise<void> {
  const conLai = MIN_RESPONSE_MS - (Date.now() - startedAt);
  if (conLai > 0) await new Promise((r) => setTimeout(r, conLai));
}

async function daDangNhap(): Promise<boolean> {
  const session = await auth();
  return !!session?.user?.id;
}

async function ipKhoa(): Promise<string> {
  const { ip } = await getRequestMetadata();
  return gopIpChoGioiHan(ip ?? "unknown");
}

/** Bước 1 — xin mã. Mọi nhánh phụ thuộc định danh trả CÙNG `{ ok: true, cooldownSec }`. */
export async function requestRegisterOtp(rawIdentifier: string): Promise<KetQua> {
  const startedAt = Date.now();
  if (!isPhTuDangKyEnabled()) return TAT;
  const dangNhap = await daDangNhap();

  const [cooldownSec, ipMaxPerHour] = await Promise.all([getSetting("otp.resendCooldownSec"), getSetting("otp.ipMaxPerHour")]);
  const rl = await rateLimit({ key: `otp:ph-dang-ky:ip:${await ipKhoa()}`, max: ipMaxPerHour, windowMs: 60 * 60_000 });
  if (!rl.success) {
    await padTiming(startedAt);
    return { ok: false, error: "Bạn đã yêu cầu mã quá nhiều lần. Vui lòng thử lại sau 1 giờ." };
  }

  const r = await xinMaDangKy({ dinhDanhRaw: rawIdentifier, daDangNhap: dangNhap, cooldownSec, deps: taoDangKyDeps() });
  await padTiming(startedAt);
  return r.ok ? { ok: true, cooldownSec: r.cooldownSec } : { ok: false, error: r.thongBao };
}

/** Bước 2 — OTP + mật khẩu ⇒ tạo tài khoản PH mới (hoặc kích hoạt tài khoản PH đang chờ). Không bao giờ ghi đè tài khoản đang dùng. */
export async function registerParentAccount(input: { identifier?: unknown; code?: unknown; password?: unknown; hoTen?: unknown } | null): Promise<KetQua> {
  const startedAt = Date.now();
  if (!isPhTuDangKyEnabled()) return TAT;
  if (!input || typeof input !== "object") return { ok: false, error: "Dữ liệu không hợp lệ" };
  const dangNhap = await daDangNhap();

  // Trần thử theo IP (chống quét nhiều định danh); trần thử theo mã nằm ở OTP service (`maxAttempts`).
  const rl = await rateLimit({ key: `ph-dang-ky:hoan-tat:ip:${await ipKhoa()}`, max: 20, windowMs: 60 * 60_000 });
  if (!rl.success) {
    await padTiming(startedAt);
    return { ok: false, error: "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 1 giờ." };
  }

  const r = await hoanTatDangKy({ dinhDanhRaw: input.identifier, ma: input.code, matKhau: input.password, hoTen: input.hoTen, daDangNhap: dangNhap, deps: taoDangKyDeps() });
  // Chỉ tài khoản MỚI; kích hoạt tài khoản trung tâm đã tạo sẵn không phải tạo tài khoản.
  if (r.ok && r.taoMoi) await henGhiSuKien("account_created", "chung");
  await padTiming(startedAt);
  return r.ok ? { ok: true } : { ok: false, error: r.thongBao };
}
