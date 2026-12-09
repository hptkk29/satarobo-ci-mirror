/**
 * POST /api/cong-thong-tin/de-lai — hộp «để lại thông tin» dùng chung của Tủ sách + Sức khỏe (07/11/2026).
 *
 *  → 200 { ok:true } + cookie httpOnly `sr_ctt` (thẻ mở khoá, ký HMAC) · 400 { ok:false, loi:[{truong,thongBao}] } · 413 · 429 · 404 (cờ tắt) · 503 (lỗi hạ tầng).
 *
 * Bất biến:
 *  - cả hai cờ TU_SACH_ENABLED / SUC_KHOE_ENABLED tắt ⇒ 404 TRƯỚC mọi việc; phiếu mang `nguon` của tính năng đang TẮT ⇒ 404;
 *  - body đọc theo luồng có trần byte (như các route DISC); chặn tần suất theo IP, theo CẶP (SĐT băm, IP) và trần cứng theo SĐT;
 *  - phiếu CHỈ gồm thông tin liên hệ (xem `lib/cong-thong-tin/phieu.ts`) — route không nhận/không log câu trả lời sức khỏe;
 *  - ô bẫy có chữ ⇒ trả thành công GIẢ (không đặt thẻ, không tạo lead) để bot không biết mình bị nhận ra;
 *  - phản hồi KHÔNG phân biệt SĐT đã là lead hay mới (không oracle dò SĐT);
 *  - KHÔNG log body; lỗi chỉ log MÃ.
 */
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { isSucKhoeEnabled, isTuSachEnabled, isCongThongTinEnabled, isGocGiaDinhV2Enabled } from "@/lib/flags";
import { VAN_BAN_DONG_Y_CTT_V2 } from "@/lib/cong-thong-tin/van-ban-dong-y";
import { rateLimit } from "@/lib/rate-limit";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { denNguongThoiGian, phuThuocThoiGianThat } from "@/lib/security/dong-deu-thoi-gian";
import { ipChoRateLimit } from "@/lib/security/client-ip";
import { getSigningSecret } from "@/lib/security/signing-key";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { maLoiAnToan } from "@/lib/disc/crm";
import { kiemTraPhieu, kiemTraPhieuToiThieu } from "@/lib/cong-thong-tin/phieu";
import { taoLeadTuCong } from "@/lib/cong-thong-tin/tao-lead";
import { COOKIE_GIOI_THIEU } from "@/lib/affiliate/theo-doi-cong-khai";
import { COOKIE_MO_KHOA, kyTheMoKhoa, TUOI_THE_MO_KHOA_GIAY } from "@/lib/cong-thong-tin/the-mo-khoa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 8 * 1024;
const LIMIT_IP = { max: 10, windowMs: 10 * 60_000 };
const LIMIT_CAP = { max: 5, windowMs: 60 * 60_000 };
const LIMIT_SDT_CUNG = { max: 30, windowMs: 60 * 60_000 };

const KHONG_LUU_DEM = { "Cache-Control": "no-store" } as const;
const json = (body: unknown, status: number) => NextResponse.json(body, { status, headers: KHONG_LUU_DEM });
const bam = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);

function datThe(res: NextResponse, nguon: string): NextResponse {
  res.cookies.set(COOKIE_MO_KHOA, kyTheMoKhoa({ nguon, bayGio: new Date(), khoa: getSigningSecret() }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TUOI_THE_MO_KHOA_GIAY,
  });
  return res;
}

/** Đọc một cookie từ header `Cookie` (route nhận `Request` thường, không phải `NextRequest`). */
function docCookie(header: string | null, ten: string): string | null {
  if (!header) return null;
  for (const phan of header.split(";")) {
    const i = phan.indexOf("=");
    if (i > 0 && phan.slice(0, i).trim() === ten) {
      try {
        return decodeURIComponent(phan.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function POST(req: Request) {
  if (!isCongThongTinEnabled()) return new NextResponse(null, { status: 404 });
  // Chỉ nhận từ chính hộp trên trang của mình (W13/F3) — đi cùng cờ V2. Cờ TẮT: API đang sống nhận yêu cầu y như cũ (CURRENT_COMPAT,
  // chưa xác nhận client ngoài trình duyệt); lượt đó không mang lời đồng ý nên không nâng được bậc nào, lead mới vẫn thừa kế bậc theo số.
  const ngoai = isGocGiaDinhV2Enabled() ? chanYeuCauNgoaiTrang(req.headers, "cong-thong-tin:de-lai") : null;
  if (ngoai) return json({ ok: false, loi: [{ truong: "khac", thongBao: "Yêu cầu không hợp lệ. Anh chị mở lại trang và gửi lại giúp Sata Robo nhé." }] }, ngoai.status);

  const ip = ipChoRateLimit(req.headers);
  const gIp = await rateLimit({ key: `ctt:ip:${bam(ip)}`, ...LIMIT_IP });
  if (!gIp.success) return json({ ok: false, loi: [{ truong: "khac", thongBao: "Anh chị thử lại sau ít phút nhé." }] }, 429);

  const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
  if (!doc.ok) return json({ ok: false, loi: [{ truong: "khac", thongBao: "Dữ liệu gửi lên quá lớn" }] }, 413);
  let raw: unknown;
  try {
    raw = JSON.parse(doc.text);
  } catch {
    return json({ ok: false, loi: [{ truong: "khac", thongBao: "Dữ liệu gửi lên chưa đúng" }] }, 400);
  }

  // Cờ Góc gia đình V2 bật: chỉ SĐT + đồng ý xử lý bắt buộc (W2-18). Cờ tắt: kiểm đủ như cũ.
  const v2 = isGocGiaDinhV2Enabled();
  const kq = v2 ? kiemTraPhieuToiThieu(raw) : kiemTraPhieu(raw);
  if (!kq.ok) return json({ ok: false, loi: kq.loi }, 400);
  const { phieu } = kq;

  // Tính năng của phiếu đang TẮT ⇒ như không có route (không để một cờ bật mở lối cho cờ kia).
  if ((phieu.nguon === "tu-sach" && !isTuSachEnabled()) || (phieu.nguon === "suc-khoe" && !isSucKhoeEnabled())) return new NextResponse(null, { status: 404 });

  // Cờ V2 bật: từ đây phản hồi nói về một số điện thoại ⇒ cùng một sàn thời gian cho mọi nhánh (W13/F6). Cờ tắt: y như cũ.
  const pt = isGocGiaDinhV2Enabled() ? phuThuocThoiGianThat() : null;
  const batDau = pt?.now().getTime() ?? 0;
  const xong = async <T,>(res: T): Promise<T> => {
    if (pt) await denNguongThoiGian(pt, batDau, "ctt-de-lai");
    return res;
  };

  // Bẫy: trả thành công giả, KHÔNG tạo lead, KHÔNG đặt thẻ.
  if (kq.laMay) return xong(json({ ok: true }, 200));

  const sdtBam = bam(phieu.soDienThoai);
  const [gCap, gSdt] = await Promise.all([
    rateLimit({ key: `ctt:cap:${sdtBam}:${bam(ip)}`, ...LIMIT_CAP }),
    rateLimit({ key: `ctt:sdt:${sdtBam}`, ...LIMIT_SDT_CUNG }),
  ]);
  if (!gCap.success || !gSdt.success) return xong(json({ ok: false, loi: [{ truong: "khac", thongBao: "Anh chị thử lại sau ít phút nhé." }] }, 429));

  try {
    // Link giới thiệu (`/r/<token>` đặt cookie `sr_aff`): ghi nhận NGAY khi gửi (chủ dự án 20/11/2026). Phản hồi KHÔNG đổi theo kết quả giới thiệu.
    const tinHieu = { cookieGioiThieu: docCookie(req.headers.get("cookie"), COOKIE_GIOI_THIEU), origin: req.headers.get("origin") };
    // Cờ Góc gia đình V2 bật: tải tài liệu KHÔNG còn kéo theo đồng ý tư vấn — chỉ ô tư vấn riêng mới đưa lead vào quy trình gọi.
    if (v2) {
      await taoLeadTuCong(phieu, tinHieu, undefined, {
        nhanTin: phieu.tiepThi,
        tuVan: phieu.tuVan === true,
        nguon: phieu.nguon,
        boQua: null,
        // Hộp bản cũ không hiện văn bản V2 ⇒ không gắn phiên bản/hash cho chữ phụ huynh chưa từng thấy.
        vanBan: phieu.tuVan === undefined ? null : VAN_BAN_DONG_Y_CTT_V2,
      });
    } else {
      await taoLeadTuCong(phieu, tinHieu);
    }
  } catch (err) {
    const ma = maLoiAnToan(err);
    console.error("[cong-thong-tin] de-lai:", ma);
    return xong(json({ ok: false, loi: [{ truong: "khac", thongBao: "Hệ thống đang bận, anh chị thử lại giúp Sata Robo nhé." }] }, 503));
  }
  return xong(datThe(json({ ok: true }, 200), phieu.nguon));
}
