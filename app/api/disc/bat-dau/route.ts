/**
 * POST /api/disc/bat-dau — BƯỚC 1 của luồng DISC mới: phụ huynh bấm «Đồng ý và bắt đầu» sau khi nhập SĐT (hợp đồng `lib/disc/tien-trinh/hop-dong.ts`).
 *
 *  → 200 { ok:true, buocTiep:"VAI" } + cookie httpOnly `sr_disc_tt` (lead của lượt) + thẻ quà `sr_qua` · 400/403/413/415/429 { ok:false, kieu, … } · 404 · 503.
 *
 * Dùng lại LÕI của `/api/goc-gia-dinh/nhan-qua` (`taoLeadTuCong`: dedupe SĐT, nguồn, vết đồng ý, giới thiệu) với lead nguồn `disc`, giai đoạn `TAI_LIEU`:
 * KHÔNG giao Sale, KHÔNG `familyConsultConsentAt`, KHÔNG nhận tin. Họ tên không hỏi (lead mang tên mặc định «Phụ huynh»).
 *
 * Bất biến:
 *  - cờ DISC hoặc DISC MỚI (`DISC_MOI_ENABLED`, W15 — không theo cờ Góc gia đình V2) tắt, hoặc quản trị đã tắt lời mời quà ⇒ 404 không thân
 *    (PROD tắt cờ ⇒ 404; TEST bật + body `{}` ⇒ 400);
 *  - PHẦN QUÀ (nghiệp vụ Góc gia đình V2, thiết kế W15 §3.2 P1) CHỈ khi cờ V2 bật: đọc cấu hình quà, ghi bộ quà vào lead, ký thẻ `sr_qua`.
 *    V2 tắt ⇒ bước 1 TRUNG TÍNH: không đọc cấu hình quà, `boQua: null` (lead không mang quà; giai đoạn vẫn `TAI_LIEU`), không thẻ quà;
 *  - chỉ nhận từ chính trang của mình (cùng nguồn + JSON); body đọc theo luồng có trần byte; chặn tần suất theo IP, cặp (SĐT băm, IP), trần cứng theo SĐT;
 *  - ô bẫy ⇒ thành công GIẢ (không lead, không cookie);
 *  - phản hồi KHÔNG phân biệt SĐT cũ/mới (cùng hình, cùng sàn thời gian); lead có sẵn KHÔNG bị ghi đè, KHÔNG tạo lead thứ hai;
 *  - không log body; lỗi chỉ log MÃ; không SĐT trong URL.
 */
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { isDiscEnabled, isDiscMoiEnabled, isGocGiaDinhV2Enabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { denNguongThoiGian, phuThuocThoiGianThat } from "@/lib/security/dong-deu-thoi-gian";
import { ipChoRateLimit } from "@/lib/security/client-ip";
import { getSigningSecret } from "@/lib/security/signing-key";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { maLoiAnToan } from "@/lib/disc/crm";
import { taoLeadTuCong } from "@/lib/cong-thong-tin/tao-lead";
import { COOKIE_GIOI_THIEU } from "@/lib/affiliate/theo-doi-cong-khai";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { COOKIE_QUA, TUOI_THE_QUA_GIAY, docTheQua, kyTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { kiemTraPhieuQua } from "@/lib/goc-gia-dinh/server/phieu-qua";
import {
  buocBatDauSchema,
  NHAN_HIEN_THI_LOI,
  vanBanDongYBatDau,
  type KieuLoiTienTrinh,
  type PhanHoiBatDau,
  type TruongLoiTienTrinh,
} from "@/lib/disc/tien-trinh/hop-dong";
import { docCookieHeader } from "@/lib/disc/tien-trinh/phien";
import { datCookiePhien, ghiBuocHanhTrinh } from "@/lib/disc/tien-trinh/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 4 * 1024;
const LIMIT_IP = { max: 10, windowMs: 10 * 60_000 };
const LIMIT_CAP = { max: 5, windowMs: 60 * 60_000 };
const LIMIT_SDT_CUNG = { max: 30, windowMs: 60 * 60_000 };

const json = (body: PhanHoiBatDau, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const loi = (kieu: KieuLoiTienTrinh, status: number, truong?: TruongLoiTienTrinh, thongBao?: string) =>
  json({ ok: false, kieu, ...(truong ? { truong } : {}), thongBao: thongBao ?? NHAN_HIEN_THI_LOI[kieu] }, status);
const khongCo = () => new NextResponse(null, { status: 404 });
const bam = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);

export async function POST(req: Request) {
  if (!isDiscEnabled() || !isDiscMoiEnabled()) return khongCo();
  // Bước này CẤP ĐỒNG Ý + tạo lead ⇒ chỉ nhận từ chính biểu mẫu trên trang của mình.
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "disc:bat-dau");
  if (ngoai) return loi("YEU_CAU_KHONG_HOP_LE", ngoai.status);

  const ip = ipChoRateLimit(req.headers);
  const gIp = await rateLimit({ key: `disc:bd:ip:${bam(ip)}`, ...LIMIT_IP });
  if (!gIp.success) return loi("QUA_NHIEU_YEU_CAU", 429);

  const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
  if (!doc.ok) return loi("BODY_QUA_LON", 413);
  let raw: unknown;
  try {
    raw = JSON.parse(doc.text);
  } catch {
    return loi("DU_LIEU_KHONG_HOP_LE", 400);
  }

  const buoc = buocBatDauSchema.safeParse(raw);
  if (!buoc.success) {
    const thieuDongY = buoc.error.issues.some((i) => i.path[0] === "dongY");
    return thieuDongY
      ? loi("DU_LIEU_KHONG_HOP_LE", 400, "dongY", "Anh chị bấm «Đồng ý và bắt đầu» để Sata Robo lưu số điện thoại nhé.")
      : loi("DU_LIEU_KHONG_HOP_LE", 400, "soDienThoai");
  }
  // Cùng bộ kiểm SĐT với phiếu nhận quà (chuẩn hoá 84…, chỉ 10 số bắt đầu bằng 0).
  const kq = kiemTraPhieuQua({
    nguon: "disc",
    soDienThoai: buoc.data.soDienThoai,
    dongY: { xuLy: true, nhanTin: false, tuVan: false },
    bay: buoc.data.bay ?? null,
  });
  if (!kq.ok) return loi("DU_LIEU_KHONG_HOP_LE", 400, "soDienThoai", kq.loi[0]?.thongBao);
  const { phieu } = kq;

  // Quà là nghiệp vụ Góc gia đình V2: V2 tắt ⇒ không đọc cấu hình quà, không cấp quà (W15 P1). V2 bật ⇒ y như trước.
  const coQua = isGocGiaDinhV2Enabled();
  const boQua = coQua ? await boQuaDeMoiVaCapMoi("disc") : null;
  if (coQua && !boQua) return khongCo();

  // Từ đây phản hồi nói về MỘT SĐT ⇒ mọi nhánh trả không sớm hơn cùng một sàn: thời gian không được nói số đã có hồ sơ hay chưa.
  const pt = phuThuocThoiGianThat();
  const batDau = pt.now().getTime();
  const xong = async <T,>(res: T): Promise<T> => {
    await denNguongThoiGian(pt, batDau, "disc-bat-dau");
    return res;
  };
  const thanhCong: PhanHoiBatDau = { ok: true, buocTiep: "VAI" };
  if (kq.laMay) return xong(json(thanhCong, 200));

  const sdtBam = bam(phieu.soDienThoai);
  const [gCap, gSdt] = await Promise.all([
    rateLimit({ key: `disc:bd:cap:${sdtBam}:${bam(ip)}`, ...LIMIT_CAP }),
    rateLimit({ key: `disc:bd:sdt:${sdtBam}`, ...LIMIT_SDT_CUNG }),
  ]);
  if (!gCap.success || !gSdt.success) return xong(loi("QUA_NHIEU_YEU_CAU", 429));

  const cookie = req.headers.get("cookie");
  try {
    const now = new Date();
    const { leadId } = await taoLeadTuCong(
      { nguon: "disc", hoTen: "", soDienThoai: phieu.soDienThoai, diaChi: null, tiepThi: false, nguCanh: null },
      { cookieGioiThieu: docCookieHeader(cookie, COOKIE_GIOI_THIEU), origin: req.headers.get("origin") },
      () => now,
      {
        nhanTin: false,
        tuVan: false,
        nguon: "disc",
        boQua: boQua ? { nguon: "disc", phienBan: boQua.phienBan } : null,
        // U-01: ghi đúng văn bản người dùng THẤY — V2 tắt thì dòng đồng ý không nhắc bộ quà và mang phiên bản riêng.
        vanBan: { phienBan: vanBanDongYBatDau(coQua).phienBan, xuLy: vanBanDongYBatDau(coQua).thongBao, nhanTin: "", tuVan: "" },
      },
    );
    await ghiBuocHanhTrinh(leadId, "BAT_DAU");

    const res = json(thanhCong, 200);
    datCookiePhien(res, "tt", leadId, now);
    // Thẻ quà cộng dồn (cùng cách `nhan-qua`): bước 1 đã cấp bộ quà DISC. Chỉ khi có quà (cờ V2 bật).
    if (boQua) {
      const khoa = getSigningSecret();
      const daNhan = docTheQua(docCookieHeader(cookie, COOKIE_QUA), { bayGio: now, khoa });
      const the = kyTheQua({ boQua: ["disc", ...daNhan.filter((x) => !x.tuLink).map((x) => x.nguon)], giu: daNhan.filter((x) => x.tuLink), bayGio: now, khoa });
      res.cookies.set(COOKIE_QUA, the, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TUOI_THE_QUA_GIAY });
    }
    return await xong(res);
  } catch (err) {
    const ma = maLoiAnToan(err);
    console.error("[disc/bat-dau]", ma);
    return xong(loi("CHUA_LUU_DUOC", 503));
  }
}
