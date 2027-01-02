"use server";

import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { auth } from "@/lib/auth";
import { isPhTuDangKyEnabled } from "@/lib/flags";
import { getRequestMetadata } from "@/lib/audit/headers";
import { ghiSuKienMayChu } from "@/lib/goc-gia-dinh/server/su-kien-may-chu";
import { khoYeuCauThat, taoCapDeps } from "@/lib/parents/cap-tai-khoan-gia-dinh-prisma";
import { sdtBonSoCuoi } from "@/lib/parents/thu-cap-tai-khoan-mau";
import { xacNhanCapTaiKhoanGiaDinh, xinCapTaiKhoanGiaDinh, type PhanHoiXinCap } from "@/lib/parents/cap-tai-khoan-gia-dinh";

/**
 * FA W4 — hai action CÔNG KHAI (không cần phiên) của luồng «tạo tài khoản gia đình». Cổng cờ: tắt ⇒ 404 như chưa có tính năng.
 * Công khai ⇒ không `can()`; thay bằng: cờ + giới hạn tần suất theo IP/email/cặp (không theo SĐT — F-C) + phản hồi ĐỒNG NHẤT + sàn thời gian 900 ms
 * (cùng `quen-mat-khau`) để độ trễ không lộ nhánh «đã có tài khoản» / «đã gửi». Không log SĐT/email/token/mật khẩu.
 */
const SAN_THOI_GIAN_MS = 900;

async function sanThoiGian<T>(batDau: number, kq: T): Promise<T> {
  const con = SAN_THOI_GIAN_MS - (Date.now() - batDau);
  if (con > 0) await new Promise((r) => setTimeout(r, con));
  return kq;
}

/** Bước 1 — PH gõ SĐT + email + tích đồng ý. Trả đúng `PhanHoiXinCap` (lời chung cho mọi nhánh phụ thuộc đích). */
export async function xinCapTaiKhoanGiaDinhAction(input: { sdt: unknown; email: unknown; dongY: unknown; bay?: unknown }): Promise<PhanHoiXinCap> {
  if (!isPhTuDangKyEnabled()) notFound();
  const batDau = Date.now();
  // FA2-W1 — honeypot: ô ẩn người thật không điền. Có giá trị ⇒ trả LỜI CHUNG (cùng thời gian), không tra cứu, không ghi, không gửi, không tiêu trần.
  if (typeof input?.bay === "string" && input.bay.trim() !== "") return sanThoiGian(batDau, { ok: true });
  const { ip } = await getRequestMetadata();
  const daDangNhap = await auth().then((s) => Boolean(s?.user), () => false);
  const kq = await xinCapTaiKhoanGiaDinh({
    sdtRaw: input?.sdt,
    emailRaw: input?.email,
    dongY: input?.dongY,
    daDangNhap,
    consentIp: ip ?? null,
    // F-D: phần chậm (giới hạn gửi + đặt yêu cầu + gửi thư) chạy SAU phản hồi ⇒ thời gian trả lời giống nhau cho mọi nhánh.
    deps: { ...taoCapDeps({ ip: ip ?? null }), lamSau: (viec) => after(viec) },
  });
  return sanThoiGian(batDau, kq);
}

/**
 * L5-2 — trang xác nhận hỏi «tài khoản sẽ tạo cho số nào?»: trả 4 SỐ CUỐI (`…1234`) của yêu cầu chờ, KHÔNG tiêu token. Chỉ người cầm token (chủ hộp thư) gọi được.
 * Token sai/hết hạn/đã dùng ⇒ `sdtCuoi: null`. Dùng chung trần IP «xác nhận» với bước 2.
 */
export async function xemYeuCauXacNhanAction(token: unknown): Promise<{ sdtCuoi: string | null }> {
  if (!isPhTuDangKyEnabled()) notFound();
  if (typeof token !== "string" || token.length < 20 || token.length > 200) return { sdtCuoi: null };
  const { ip } = await getRequestMetadata();
  try {
    if (!(await taoCapDeps({ ip: ip ?? null }).choPhepTheoIp("xac-nhan"))) return { sdtCuoi: null };
    const y = await khoYeuCauThat.xemYeuCau(token);
    return { sdtCuoi: y ? sdtBonSoCuoi(y.phone) || null : null };
  } catch {
    console.warn("[fa-tai-khoan] xem-yeu-cau LOI_HE_THONG");
    return { sdtCuoi: null };
  }
}

/** Bước 2 — POST từ trang xác nhận. LUÔN trả `{ ok: true }`: người gọi không phân biệt được tạo/đã có/hết hạn (kết quả thật chỉ nằm trong thư). */
export async function xacNhanTaiKhoanGiaDinhAction(token: unknown): Promise<{ ok: true }> {
  if (!isPhTuDangKyEnabled()) notFound();
  const batDau = Date.now();
  const { ip } = await getRequestMetadata();
  const chiTiet = await xacNhanCapTaiKhoanGiaDinh({ token, deps: taoCapDeps({ ip: ip ?? null }) }).then((r) => r.chiTiet as string, () => "LOI_HE_THONG");
  // Chỉ MÃ LÝ DO (không PII/token) — để vận hành đo được tỉ lệ từng nhánh (F8).
  console.warn(`[fa-tai-khoan] xac-nhan ${chiTiet}`);
  // Đếm ẩn danh, chạy sau phản hồi ⇒ thời gian trả lời vẫn không nói tài khoản vừa được tạo hay đã có.
  if (chiTiet === "TAO_VA_GUI" || chiTiet === "TAO_KHONG_GUI_CHAN") {
    const cookie = (await headers()).get("cookie");
    after(() => ghiSuKienMayChu("account_created", "chung", cookie));
  }
  return sanThoiGian(batDau, { ok: true });
}
