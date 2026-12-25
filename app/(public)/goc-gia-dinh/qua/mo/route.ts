/**
 * GET /goc-gia-dinh/qua/mo?t=… — mở lại quà bằng link đã ký (OD-07). Đặt thẻ `sr_qua` rồi chuyển hướng 303.
 *
 * Bất biến:
 *  - đích LUÔN là đường nội bộ CỐ ĐỊNH, tương đối, dựng từ mã bộ quà trong token đã kiểm chữ ký — không đọc URL nào từ yêu cầu (chống open redirect);
 *  - hỏng / hết hạn / quá tần suất ⇒ trang giải thích (không 404 trơ), không đặt thẻ;
 *  - no-store, no-referrer, noindex; KHÔNG log token hay URL;
 *  - không hỏi cấu hình «lời mời»: người đã nhận vẫn mở được khi quản trị ngừng mời. Món bị THU HỒI do trang quà ẩn.
 */
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { ipChoRateLimit } from "@/lib/security/client-ip";
import { getSigningSecret } from "@/lib/security/signing-key";
import { DUONG_DAN_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { COOKIE_QUA, docTheQua, kyTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { DUONG_DAN_LINK_KHONG_DUNG, docLinkMoLai } from "@/lib/goc-gia-dinh/server/link-mo-lai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LIMIT_IP = { max: 20, windowMs: 10 * 60_000 };
const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };
const DAU = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" } as const;

const chuyen = (duongDan: string) => new NextResponse(null, { status: 303, headers: { ...DAU, Location: duongDan } });
const khongDung = (lyDo: "het-han" | "khong-dung" | "thu-lai-sau" | "tam-dong") => chuyen(`${DUONG_DAN_LINK_KHONG_DUNG}?ly-do=${lyDo}`);

function docCookie(header: string | null, ten: string): string | null {
  for (const phan of header?.split(";") ?? []) {
    const i = phan.indexOf("=");
    if (i > 0 && phan.slice(0, i).trim() === ten) return phan.slice(i + 1).trim();
  }
  return null;
}

export async function GET(req: Request) {
  if (!isGocGiaDinhV2Enabled()) return new NextResponse(null, { status: 404 });

  const ip = createHash("sha256").update(ipChoRateLimit(req.headers)).digest("hex").slice(0, 24);
  if (!(await rateLimit({ key: `ggd:mo:${ip}`, ...LIMIT_IP })).success) return khongDung("thu-lai-sau");

  const bayGio = new Date();
  let khoa: string;
  try {
    khoa = getSigningSecret();
  } catch {
    // Thiếu khoá ký là lỗi cấu hình: nói «tạm đóng», không để trang lỗi 500 (không log token).
    console.error("[goc-gia-dinh] mo: thiếu khoá ký");
    return khongDung("tam-dong");
  }
  const link = docLinkMoLai(new URL(req.url).searchParams.get("t"), { bayGio, khoa });
  if (!link.ok) return khongDung(link.lyDo === "HET_HAN" ? "het-han" : "khong-dung");

  const nguon = link.boQua.find((n) => CO_TINH_NANG[n]());
  if (!nguon) return khongDung("tam-dong");

  // Mở link KHÔNG làm mới gì: bộ đang có giữ đúng hạn, bộ từ link sống không quá hạn của link (W13/F4).
  const daNhan = docTheQua(docCookie(req.headers.get("cookie"), COOKIE_QUA), { bayGio, khoa });
  const tuLink = link.boQua.map((n) => ({ nguon: n, het: link.het, tuLink: true }));
  const the = kyTheQua({ boQua: [], giu: [...daNhan, ...tuLink], bayGio, khoa });
  const res = chuyen(DUONG_DAN_QUA(nguon));
  res.cookies.set(COOKIE_QUA, the, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(...docTheQua(the, { bayGio, khoa }).map((x) => x.het)) - Math.floor(bayGio.getTime() / 1000),
  });
  return res;
}
