"use server";
/**
 * Server Action CÔNG KHAI của luồng mua khoá online (`/thanh-toan`). KHÔNG có phiên / actor: người gọi là khách vãng lai.
 *
 * Cổng theo thứ tự, mọi cổng đứng TRƯỚC phép ghi:
 *   1. cờ route `thanh-toan` gọi ĐÚNG TÊN (cùng điều kiện với `app/(public)/thanh-toan/page.tsx`) — tắt ⇒ từ chối, không đọc DB;
 *   2. giới hạn tần suất theo IP (và theo SĐT khi đặt đơn) — chống phá bằng đơn rác;
 *   3. zod `datDonSchema` (strict: client không gửi được giá / mã khoá nội bộ);
 *   4. `datDonKhoaOnline` (giá do máy chủ tính, khoá phải đang bán).
 * Trả về MÃ TRA ĐƠN đã ký (HMAC) — không trả orderId trần, không trả PII.
 */
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { danhSachRouteV3, routeV3DuocGoiTen } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { rateLimit } from "@/lib/rate-limit";
import { ipChoRateLimit } from "@/lib/security/client-ip";
import { getSigningSecret } from "@/lib/security/signing-key";
import { datDonKhoaOnline } from "./dat-don";
import { datDonSchema } from "./lap-don";
import { docMaTraDon, kyMaTraDon } from "./ma-tra-don";
import { trangThaiDonOnline, type TrangThaiDonOnline } from "./qr";

export type KetQuaDatDonAction = { ok: true; ma: string } | { ok: false; thongBao: string; loiO?: Record<string, string> };

const thanhToanMo = () => daChuyenV3("thanh-toan", danhSachRouteV3()) && routeV3DuocGoiTen("thanh-toan");

export async function datDonKhoaOnlineAction(input: unknown): Promise<KetQuaDatDonAction> {
  if (!thanhToanMo()) return { ok: false, thongBao: "Thanh toán trực tuyến chưa mở" };
  const ip = ipChoRateLimit(await headers());
  const rl = await rateLimit({ key: `onl-dat-don:ip:${ip}`, max: 10, windowMs: 10 * 60_000 });
  if (!rl.success) return { ok: false, thongBao: "Bạn thao tác quá nhanh — vui lòng thử lại sau ít phút" };

  const p = datDonSchema.safeParse(input);
  if (!p.success) {
    const loiO: Record<string, string> = {};
    for (const i of p.error.issues) {
      const k = String(i.path[0] ?? "");
      if (k && !loiO[k]) loiO[k] = i.message;
    }
    return { ok: false, thongBao: "Vui lòng kiểm tra lại thông tin", loiO };
  }
  const rlSdt = await rateLimit({ key: `onl-dat-don:sdt:${p.data.sdt}`, max: 5, windowMs: 60 * 60_000 });
  if (!rlSdt.success) return { ok: false, thongBao: "Số điện thoại này vừa đặt nhiều đơn — vui lòng thử lại sau hoặc liên hệ Sata Robo" };

  try {
    const kq = await datDonKhoaOnline(db, p.data, new Date());
    if (!kq.ok) return { ok: false, thongBao: kq.thongBao };
    return { ok: true, ma: kyMaTraDon(kq.orderId, getSigningSecret()) };
  } catch (err) {
    console.error("[ban-khoa-online] đặt đơn lỗi:", err instanceof Error ? err.message : err);
    return { ok: false, thongBao: "Chưa tạo được đơn — vui lòng thử lại sau ít phút" };
  }
}

/** Trang đơn hỏi lại trạng thái (mỗi vài giây). Mã sai / cờ tắt ⇒ "KHONG_CO" — không phân biệt để không lộ đơn có tồn tại. */
export async function trangThaiDonOnlineAction(ma: unknown): Promise<TrangThaiDonOnline> {
  if (!thanhToanMo()) return "KHONG_CO";
  const orderId = docMaTraDon(ma, getSigningSecret());
  if (!orderId) return "KHONG_CO";
  // Khoá theo ĐƠN (không theo IP): nhiều tab / IP dùng chung (CGNAT) không làm trang ngừng tự cập nhật. 600 lượt/10 phút ≈ 5 tab hỏi mỗi 5 giây.
  const rl = await rateLimit({ key: `onl-tra-don:don:${orderId}`, max: 600, windowMs: 10 * 60_000 });
  if (!rl.success) return "CHO_THANH_TOAN";
  return trangThaiDonOnline(db, orderId);
}
