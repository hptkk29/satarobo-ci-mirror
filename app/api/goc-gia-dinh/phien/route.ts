/**
 * /api/goc-gia-dinh/phien — «người này đã cho gì» + «nhận quyền lợi không hỏi lại SĐT» (hợp đồng `lib/goc-gia-dinh/phien-nguoi-dung-hop-dong.ts`).
 *
 *  GET  → 200 `NguoiDung` (luôn cùng một hình dạng; không phiên / phiên hỏng ⇒ toàn `false`). `Cache-Control: private, no-store`.
 *  POST `{ loai }` → 200 `{ ok:true, duongDanQua }` + cookie `sr_qua` cộng bộ mới · 4xx/503 `{ ok:false, ma, thongBao, thuLaiDuoc }`.
 *
 * Bất biến:
 *  - danh tính lấy từ cookie KÝ ở máy chủ (`sr_disc_tt` hoặc `sr_ggd_ql`), không từ SĐT/leadId trình duyệt khai; body KHÔNG có SĐT/email/dữ liệu con;
 *  - phản hồi không mang SĐT đầy đủ, email, họ tên, id lead; không phân biệt «lead có bậc gì / đã nhận bộ này chưa»;
 *  - POST chỉ nhận từ chính trang của mình (`chanYeuCauNgoaiTrang`); GET chặn yêu cầu mà trình duyệt nói là khác nguồn;
 *  - KHÔNG tạo lead, KHÔNG giao Sale, KHÔNG đổi `Lead.source`/email; lỗi chỉ log MÃ.
 */
import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { ipChoRateLimit } from "@/lib/security/client-ip";
import { getSigningSecret } from "@/lib/security/signing-key";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { maLoiAnToan } from "@/lib/disc/crm";
import { docCookieHeader } from "@/lib/disc/tien-trinh/phien";
import { DUONG_DAN_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { COOKIE_QUA, TUOI_THE_QUA_GIAY, docTheQua, kyTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { docNguoiDung, leadIdTuCookie, nhanQuyenLoiChoLeadPhien } from "@/lib/goc-gia-dinh/phien-nguoi-dung";
import {
  NGUOI_DUNG_TRONG,
  yeuCauNhanTheoPhienSchema,
  type MaLoiNhanTheoPhien,
  type NguoiDung,
  type PhanHoiNhanTheoPhien,
} from "@/lib/goc-gia-dinh/phien-nguoi-dung-hop-dong";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 1024;
const LIMIT_IP = { max: 20, windowMs: 10 * 60_000 };
const LIMIT_LEAD = { max: 10, windowMs: 60 * 60_000 };
const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };
const KHONG_DEM = { "Cache-Control": "private, no-store" } as const;

const THONG_BAO: Record<MaLoiNhanTheoPhien, string> = {
  CHUA_CO_PHIEN: "Ba mẹ để lại số điện thoại ở phiếu bên dưới để nhận bộ quà nhé.",
  QUA_NHIEU_LAN: "Ba mẹ thử lại sau ít phút nhé.",
  DU_LIEU_SAI: "Dữ liệu gửi lên chưa đúng. Ba mẹ tải lại trang rồi thử lại nhé.",
  CHUA_GHI_DUOC: "Hệ thống đang bận, chưa ghi nhận được. Ba mẹ thử lại giúp Sata Robo nhé.",
};

const bam = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);
const loi = (ma: MaLoiNhanTheoPhien, status: number, thuLaiDuoc: boolean) =>
  NextResponse.json({ ok: false, ma, thongBao: THONG_BAO[ma], thuLaiDuoc } satisfies PhanHoiNhanTheoPhien, { status, headers: KHONG_DEM });
const coTinhNang = () => isGocGiaDinhV2Enabled() && Object.values(CO_TINH_NANG).some((f) => f());

function khoaKy(): string | null {
  try {
    return getSigningSecret();
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  if (!coTinhNang()) return new NextResponse(null, { status: 404 });
  // Trình duyệt nói rõ là trang khác gọi ⇒ trả rỗng (không 403 để không thành tín hiệu dò). Thiếu header (máy chủ/SSR) vẫn đọc như thường.
  const sfs = req.headers.get("sec-fetch-site");
  if (sfs && sfs !== "same-origin") return NextResponse.json({ ...NGUOI_DUNG_TRONG, boQuaDaNhan: [] } satisfies NguoiDung, { headers: KHONG_DEM });
  const nguoi = await docNguoiDung(req.headers.get("cookie"), { bayGio: new Date(), khoa: khoaKy() });
  return NextResponse.json(nguoi satisfies NguoiDung, { headers: KHONG_DEM });
}

export async function POST(req: Request) {
  if (!coTinhNang()) return new NextResponse(null, { status: 404 });
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "goc-gia-dinh:phien");
  if (ngoai) return loi("DU_LIEU_SAI", ngoai.status, false);

  const ip = ipChoRateLimit(req.headers);
  if (!(await rateLimit({ key: `ggd:phien:ip:${bam(ip)}`, ...LIMIT_IP })).success) return loi("QUA_NHIEU_LAN", 429, true);

  const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
  if (!doc.ok) return loi("DU_LIEU_SAI", 413, false);
  let raw: unknown;
  try {
    raw = JSON.parse(doc.text);
  } catch {
    return loi("DU_LIEU_SAI", 400, false);
  }
  const kq = yeuCauNhanTheoPhienSchema.safeParse(raw);
  if (!kq.success) return loi("DU_LIEU_SAI", 400, false);
  const { loai } = kq.data;
  if (!CO_TINH_NANG[loai]()) return new NextResponse(null, { status: 404 });
  // Cùng phép «mời + cấp mới» của phiếu SĐT: quản trị tắt bộ quà thì không còn đường nào cấp mới.
  const boQua = await boQuaDeMoiVaCapMoi(loai);
  if (!boQua) return new NextResponse(null, { status: 404 });

  const khoa = khoaKy();
  if (!khoa) {
    console.error("[goc-gia-dinh] phien: THIEU_KHOA_KY");
    return loi("CHUA_GHI_DUOC", 503, true);
  }
  const bayGio = new Date();
  const cookie = req.headers.get("cookie");
  const leadId = leadIdTuCookie(cookie, { bayGio, khoa });
  if (!leadId) return loi("CHUA_CO_PHIEN", 401, false);
  if (!(await rateLimit({ key: `ggd:phien:lead:${bam(leadId)}`, ...LIMIT_LEAD })).success) return loi("QUA_NHIEU_LAN", 429, true);

  try {
    const coLead = await nhanQuyenLoiChoLeadPhien(leadId, { loai, phienBanBoQua: boQua.phienBan, bayGio, maLuot: `phien:${randomUUID()}` });
    if (!coLead) return loi("CHUA_CO_PHIEN", 401, false);
  } catch (e) {
    console.error("[goc-gia-dinh] phien nhan:", maLoiAnToan(e));
    return loi("CHUA_GHI_DUOC", 503, true);
  }

  // Thẻ cộng dồn — y luật của `nhan-qua`: bộ từ phiếu thật được làm mới, bộ mở bằng link giữ đúng hạn của link.
  const daNhan = docTheQua(docCookieHeader(cookie, COOKIE_QUA), { bayGio, khoa });
  const res = NextResponse.json({ ok: true, duongDanQua: DUONG_DAN_QUA(loai) } satisfies PhanHoiNhanTheoPhien, { status: 200, headers: KHONG_DEM });
  res.cookies.set(COOKIE_QUA, kyTheQua({ boQua: [loai, ...daNhan.filter((x) => !x.tuLink).map((x) => x.nguon)], giu: daNhan.filter((x) => x.tuLink), bayGio, khoa }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TUOI_THE_QUA_GIAY,
  });
  return res;
}
