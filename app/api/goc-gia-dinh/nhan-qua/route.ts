/**
 * POST /api/goc-gia-dinh/nhan-qua — phiếu NHẬN QUÀ dùng chung của DISC · Sức khỏe · Tủ sách (hợp đồng `lib/goc-gia-dinh/hop-dong.ts`).
 *
 *  → 200 { ok:true, duongDanQua } + cookie httpOnly `sr_qua` · 400 { ok:false, loi } · 413 · 429 · 404 · 503.
 *
 * Bất biến (cùng khuôn `/api/cong-thong-tin/de-lai`):
 *  - cờ V2 tắt, tính năng của `nguon` tắt, bộ quà không còn món bật, hoặc quản trị đã tắt lời mời ⇒ 404 không thân (gọi thẳng cũng vậy);
 *  - body đọc theo luồng có trần byte; chặn tần suất theo IP, cặp (SĐT băm, IP) và trần cứng theo SĐT;
 *  - ô bẫy ⇒ thành công GIẢ (không lead, không thẻ);
 *  - phản hồi KHÔNG phân biệt SĐT cũ/mới; không log body, lỗi chỉ log MÃ.
 */
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { isDiscEnabled, isDiscMoiEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { denNguongThoiGian, phuThuocThoiGianThat } from "@/lib/security/dong-deu-thoi-gian";
import { ipChoRateLimit } from "@/lib/security/client-ip";
import { getSigningSecret } from "@/lib/security/signing-key";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { maLoiAnToan } from "@/lib/disc/crm";
import { taoLeadTuCong } from "@/lib/cong-thong-tin/tao-lead";
import { COOKIE_GIOI_THIEU } from "@/lib/affiliate/theo-doi-cong-khai";
import {
  DUONG_DAN_QUA,
  PHIEN_BAN_DONG_Y,
  VAN_BAN_DONG_Y,
  type NguonQua,
  type PhanHoiNhanQua,
  type TruongLoiNhanQua,
} from "@/lib/goc-gia-dinh/hop-dong";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { COOKIE_QUA, TUOI_THE_QUA_GIAY, docTheQua, kyTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { kiemTraPhieuQua } from "@/lib/goc-gia-dinh/server/phieu-qua";
import { datCookiePhien, ghiBuocHanhTrinh } from "@/lib/disc/tien-trinh/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 8 * 1024;
const LIMIT_IP = { max: 10, windowMs: 10 * 60_000 };
const LIMIT_CAP = { max: 5, windowMs: 60 * 60_000 };
const LIMIT_SDT_CUNG = { max: 30, windowMs: 60 * 60_000 };

const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };

const json = (body: PhanHoiNhanQua, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const loiChung = (thongBao: string, status: number, truong: TruongLoiNhanQua = "khac") => json({ ok: false, loi: [{ truong, thongBao }] }, status);
const khongCo = () => new NextResponse(null, { status: 404 });
const bam = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);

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
  if (!isGocGiaDinhV2Enabled() || !Object.values(CO_TINH_NANG).some((f) => f())) return khongCo();
  // Phiếu này CẤP ĐỒNG Ý ⇒ chỉ nhận từ chính biểu mẫu trên trang của mình (W13/F3).
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "goc-gia-dinh:nhan-qua");
  if (ngoai) return loiChung("Yêu cầu không hợp lệ. Ba mẹ mở lại trang và gửi lại giúp Sata Robo nhé.", ngoai.status);

  const ip = ipChoRateLimit(req.headers);
  const gIp = await rateLimit({ key: `ggd:ip:${bam(ip)}`, ...LIMIT_IP });
  if (!gIp.success) return loiChung("Ba mẹ thử lại sau ít phút nhé.", 429);

  const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
  if (!doc.ok) return loiChung("Dữ liệu gửi lên quá lớn", 413);
  let raw: unknown;
  try {
    raw = JSON.parse(doc.text);
  } catch {
    return loiChung("Dữ liệu gửi lên chưa đúng", 400);
  }

  const kq = kiemTraPhieuQua(raw);
  if (!kq.ok) return json({ ok: false, loi: kq.loi }, 400);
  const { phieu } = kq;

  if (!CO_TINH_NANG[phieu.nguon]()) return khongCo();
  // Phép «mời + cấp mới» đứng TRƯỚC việc tạo lead và đặt thẻ: quản trị tắt thì không còn đường nào cấp quà mới.
  const boQua = await boQuaDeMoiVaCapMoi(phieu.nguon);
  if (!boQua) return khongCo();

  const thanhCong: PhanHoiNhanQua = { ok: true, duongDanQua: DUONG_DAN_QUA(phieu.nguon) };
  // Từ đây phản hồi nói về MỘT số điện thoại ⇒ mọi nhánh trả không sớm hơn cùng một sàn: thời gian không được nói số đã có hồ sơ hay
  // chưa (W13/F6; cùng cách /api/leads).
  const pt = phuThuocThoiGianThat();
  const batDau = pt.now().getTime();
  const xong = async <T,>(res: T): Promise<T> => {
    await denNguongThoiGian(pt, batDau, "ggd-nhan-qua");
    return res;
  };
  if (kq.laMay) return xong(json(thanhCong, 200));

  const sdtBam = bam(phieu.soDienThoai);
  const [gCap, gSdt] = await Promise.all([
    rateLimit({ key: `ggd:cap:${sdtBam}:${bam(ip)}`, ...LIMIT_CAP }),
    rateLimit({ key: `ggd:sdt:${sdtBam}`, ...LIMIT_SDT_CUNG }),
  ]);
  if (!gCap.success || !gSdt.success) return xong(loiChung("Ba mẹ thử lại sau ít phút nhé.", 429));

  const cookie = req.headers.get("cookie");
  try {
    const { leadId } = await taoLeadTuCong(
      {
        nguon: phieu.nguon,
        hoTen: phieu.hoTen,
        soDienThoai: phieu.soDienThoai,
        diaChi: phieu.diaChi,
        tiepThi: phieu.nhanTin,
        nguCanh: phieu.nguCanh,
      },
      { cookieGioiThieu: docCookie(cookie, COOKIE_GIOI_THIEU), origin: req.headers.get("origin") },
      undefined,
      {
        nhanTin: phieu.nhanTin,
        tuVan: phieu.tuVan,
        nguon: phieu.nguon,
        boQua: { nguon: phieu.nguon, phienBan: boQua.phienBan },
        vanBan: { phienBan: PHIEN_BAN_DONG_Y, ...VAN_BAN_DONG_Y },
      },
    );
    // Thẻ cộng dồn: giữ các bộ đã nhận (chỉ tin danh sách trong thẻ còn đúng chữ ký).
    const khoa = getSigningSecret();
    const bayGio = new Date();
    // Bộ từ phiếu thật được làm mới như trước; bộ mở bằng link giữ đúng hạn của link (W13/F4).
    const daNhan = docTheQua(docCookie(cookie, COOKIE_QUA), { bayGio, khoa });
    const res = json(thanhCong, 200);
    const the = kyTheQua({ boQua: [phieu.nguon, ...daNhan.filter((x) => !x.tuLink).map((x) => x.nguon)], giu: daNhan.filter((x) => x.tuLink), bayGio, khoa });
    res.cookies.set(COOKIE_QUA, the, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: TUOI_THE_QUA_GIAY,
    });
    // Phiên NHẬN QUYỀN LỢI dùng chung (`sr_ggd_ql`, 6 giờ) cho MỌI nguồn (P0-04, 02/12/2026): người vừa gõ SĐT nhận quyền lợi ở công cụ khác mà
    // KHÔNG gõ lại (`/api/goc-gia-dinh/phien`). Tiến trình DISC KHÔNG nhận cookie này. Lỗi đặt cookie không làm hỏng việc nhận quà.
    try {
      datCookiePhien(res, "ql", leadId, bayGio);
    } catch (e) {
      const ma = maLoiAnToan(e);
      console.error("[goc-gia-dinh] nhan-qua cookie quyen loi:", ma);
    }
    // Luồng DISC mới: người «Chỉ làm khảo sát» nộp phiếu quà ở cuối ⇒ cũng nhận cookie tiến trình để `/api/disc/luu` nối bài vào ĐÚNG lead này
    // (không tin SĐT từ client). Chỉ cho nguồn `disc`; lỗi đặt cookie không làm hỏng việc nhận quà.
    // W15: cookie tiến trình thuộc DISC MỚI ⇒ chỉ cấp khi cờ DISC MỚI bật (tắt thì không ai đọc nó — `docPhienLuu` trả null).
    if (phieu.nguon === "disc" && isDiscMoiEnabled()) {
      try {
        datCookiePhien(res, "tt", leadId, bayGio);
        await ghiBuocHanhTrinh(leadId, "BAT_DAU");
      } catch (e) {
        const ma = maLoiAnToan(e);
        console.error("[goc-gia-dinh] nhan-qua cookie tien trinh:", ma);
      }
    }
    return await xong(res);
  } catch (err) {
    const ma = maLoiAnToan(err);
    console.error("[goc-gia-dinh] nhan-qua:", ma);
    return xong(loiChung("Hệ thống đang bận, ba mẹ thử lại giúp Sata Robo nhé.", 503));
  }
}
