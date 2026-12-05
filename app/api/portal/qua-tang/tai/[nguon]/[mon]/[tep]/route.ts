/**
 * GET /api/portal/qua-tang/tai/<nguon>/<mon>/<tep> — route TẢI DUY NHẤT của kho quà Cổng PH (HF6 W5, §2). Hợp đồng: `lib/portal/kho-qua/hop-dong.ts`.
 *
 * Cổng theo thứ tự. Mọi nhánh «không có / không được» về bộ-món-tệp-quyền trả CÙNG 404 rỗng (không dò được); riêng chưa đăng nhập = 401,
 * quá lượt = 429 (không mang thông tin về món):
 *  1. `nguon` hợp lệ + cờ tính năng bật — TRƯỚC khi chạm phiên/DB;
 *  2. `docPhienMienPhi` (= `auth()` + vai quan hệ PARENT, AUTH-08 — mẫu route Tủ sách/Sức khỏe): chưa đăng nhập 401; chế độ học sinh 404;
 *     `userId` từ PHIÊN. Không `assertOwnsStudent`: kho quà không đọc dữ liệu học viên nào;
 *  3. rate-limit theo user;
 *  4. món còn trong bộ (cấu hình quản trị) + có nguồn tải + tên tệp đúng khuôn VÀ nằm trong whitelist của món;
 *  5. QUYỀN bộ (`docQuyenKhoQua`: thẻ `sr_qua` ∪ lead cùng SĐT đã xác minh);
 *  6. `phucVu(tep)` của bộ (W1/W2/W3) — `null` ⇒ 404.
 * Trả tệp với `Content-Disposition: attachment`, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`; hoặc 302 tới URL ký
 * ngắn hạn (https) do bộ quà trả. Không log PII/token/URL ký.
 */
import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { maLoiAnToan } from "@/lib/disc/crm";
import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { laTenTepHopLe, laUrlTaiKyHopLe } from "@/lib/portal/kho-qua/hop-dong";
import { CO_TINH_NANG_QUA, boQuaTrongKho, docQuyenKhoQua } from "@/lib/portal/kho-qua/quyen";
import { nguonTaiMon } from "@/lib/portal/kho-qua/tai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIMIT_USER = { max: 60, windowMs: 10 * 60_000 };
const KHONG_LUU = { "Cache-Control": "private, no-store" } as const;
const khong = (status: 401 | 404 | 429) => new NextResponse(null, { status, headers: KHONG_LUU });

/** Tên tải an toàn cho header (ASCII, không ngoặc kép/xuống dòng) + bản UTF-8 theo RFC 5987. */
function dispo(tenTai: string): string {
  const ascii = tenTai.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^A-Za-z0-9._-]+/g, "-").slice(0, 100) || "tep";
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(tenTai.slice(0, 100))}`;
}

export async function GET(_req: Request, ctx: { params: Promise<{ nguon: string; mon: string; tep: string }> }) {
  const p = await ctx.params;
  const nguon = NGUON_QUA.find((n) => n === p.nguon);
  if (!nguon || !CO_TINH_NANG_QUA[nguon]()) return khong(404);

  const phien = await docPhienMienPhi(true);
  if (!phien.ok) return khong(401);
  if (await dangOCheDoHocSinh()) return khong(404);
  const userId = phien.userId;

  const gioiHan = await rateLimit({ key: `portal-kho-qua-tai:${userId}`, ...LIMIT_USER });
  if (!gioiHan.success) return khong(429);

  const tep = p.tep;
  const nt = nguonTaiMon(nguon, p.mon);
  if (!nt || !laTenTepHopLe(tep) || !nt.tep.includes(tep)) return khong(404);

  const bo = await boQuaTrongKho();
  if (!bo[nguon]?.mon.some((m) => m.id === p.mon)) return khong(404);
  const quyen = await docQuyenKhoQua(userId, bo);
  if (!quyen.duocCap.includes(nguon)) return khong(404);

  try {
    const t = await nt.phucVu(tep);
    if (!t) return khong(404);
    if (t.loai === "chuyen-huong") {
      if (!laUrlTaiKyHopLe(t.url)) return khong(404);
      return new NextResponse(null, { status: 302, headers: { ...KHONG_LUU, Location: t.url, "Referrer-Policy": "no-referrer" } });
    }
    return new NextResponse(t.duLieu as BodyInit, {
      status: 200,
      headers: { ...KHONG_LUU, "Content-Type": t.contentType, "Content-Disposition": dispo(t.tenTai), "X-Content-Type-Options": "nosniff" },
    });
  } catch (e) {
    console.error("[kho-qua] tai:", maLoiAnToan(e));
    return new NextResponse(null, { status: 503, headers: KHONG_LUU });
  }
}
