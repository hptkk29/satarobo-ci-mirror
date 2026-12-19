/**
 * POST /api/disc/xem  body {"token":"v2.<id>.<ngẫu nhiên>"} — đổi token trong FRAGMENT của liên kết email lấy dữ liệu dựng HỒ SƠ DISC của đúng lượt khảo sát.
 *
 * Vì sao POST + body (Owner 02/12): token nằm ở `#fragment` của `/disc/xem#<token>` nên trình duyệt không gửi nó lên máy chủ trong URL; trang `/disc/xem` (client) đọc `location.hash`
 * rồi gửi token Ở THÂN. Thân yêu cầu không vào access log của proxy/Caddy (chỉ ghi URI + status), không vào Sentry URL, Referer, GA4/Meta.
 *
 * Bất biến:
 *  - cờ DISC_ENABLED tắt HOẶC DISC_MOI_ENABLED tắt (W15, không theo cờ V2) ⇒ 404 rỗng TRƯỚC mọi việc; chỉ nhận từ chính trang của mình (Sec-Fetch-Site/Origin + `application/json`);
 *  - chặn tần suất theo IP; trần thân 1 KB đọc theo luồng; chỉ POST (không GET: token không bao giờ ở URL);
 *  - MỌI lỗi token (không có · sai · hết hạn · thư chưa từng gửi · bài đã xoá/đã nhận · v1 cũ) ⇒ CÙNG một 404 `LIEN_KET_KHONG_DUNG_DUOC` — không oracle;
 *  - phản hồi CHỈ có `KetQuaCongKhai` (điểm + chữ diễn giải, không tên/SĐT/email/năm sinh — xem `ket-qua-cong-khai/kieu.ts`); no-store · noindex · no-referrer;
 *  - KHÔNG log token/thân yêu cầu/dữ liệu hồ sơ; lỗi hạ tầng chỉ log MÃ chung; mở thành công ghi `emailVerifiedAt` (CAS idempotent), KHÔNG chạm Lead/CRM.
 */
import { NextResponse } from "next/server";
import { isDiscEnabled, isDiscMoiEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { moHoSo } from "@/lib/disc/email-ho-so";
import { moHoSoStore } from "@/lib/disc/email-ho-so-prisma";
import { ipDiscChoGioiHan } from "@/lib/disc/phone-key";
import { dungKetQuaCongKhaiTuBai } from "@/lib/disc/tai-bao-cao-ho-so";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 1024;
const LIMIT_IP = { max: 30, windowMs: 10 * 60_000 };

const TIEU_DE_AN_TOAN = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
} as const;
const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: TIEU_DE_AN_TOAN });

export async function POST(req: Request) {
  // Đường này là của DISC MỚI (liên kết trong thư E01): cờ DISC tắt HOẶC cờ DISC MỚI tắt ⇒ 404 rỗng TRƯỚC mọi việc (không đọc body, không đổi token, không ghi `emailVerifiedAt`, không đặt cookie).
  if (!isDiscEnabled() || !isDiscMoiEnabled()) return new NextResponse(null, { status: 404 });
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "disc:xem");
  if (ngoai) return json({ ok: false, loi: "YEU_CAU_KHONG_HOP_LE" }, ngoai.status);
  try {
    const gioiHan = await rateLimit({ key: `disc:xem:ip:${ipDiscChoGioiHan(req.headers)}`, ...LIMIT_IP });
    if (!gioiHan.success) return json({ ok: false, loi: "QUA_NHIEU_YEU_CAU" }, 429);

    const khaiBao = Number(req.headers.get("content-length"));
    if (Number.isFinite(khaiBao) && khaiBao > TRAN_BODY_BYTE) return json({ ok: false, loi: "BODY_QUA_LON" }, 413);
    const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
    if (!doc.ok) return json({ ok: false, loi: "BODY_QUA_LON" }, 413);
    let body: { token?: unknown } | null;
    try {
      body = JSON.parse(doc.text);
    } catch {
      body = null;
    }
    // Thân hỏng hình dạng cũng ra CÙNG một lỗi với token sai (không phân biệt «thiếu» với «sai»).
    const r = await moHoSo({ token: body && typeof body === "object" ? body.token : undefined, now: new Date(), store: moHoSoStore });
    if (!r.ok) return json({ ok: false, loi: "LIEN_KET_KHONG_DUNG_DUOC" }, 404);

    // Token ĐÚNG nhưng không dựng được hồ sơ (kết quả hỏng/thiếu): nói thật, không vẽ trang trắng.
    const ketQua = dungKetQuaCongKhaiTuBai(r.duLieu);
    if (!ketQua) return json({ ok: false, loi: "CHUA_DUNG_DUOC" }, 503);
    return json({ ok: true, ketQua }, 200);
  } catch {
    // Không đính lỗi gốc: có thể mang mảnh dữ liệu của trẻ hoặc token.
    console.error("[disc/xem] loi ha tang");
    return json({ ok: false, loi: "CHUA_DUNG_DUOC" }, 503);
  }
}
