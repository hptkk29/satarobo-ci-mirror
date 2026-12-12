/**
 * POST /api/goc-gia-dinh/gui-tai-lieu — gửi LIÊN KẾT mở bộ tài liệu (Sức khỏe: cẩm nang · Tủ sách: bộ tài liệu) tới email phụ huynh vừa gõ.
 *
 *  → 200 { ok:true, trangThai:"da-gui" } · 400/403/404/429/503 { ok:false, ma, thongBao, thuLaiDuoc } (hợp đồng `./hop-dong.ts`).
 *
 * Bất biến:
 *  - QUYỀN lấy từ thẻ `sr_qua` ký ở máy chủ (đã nhận bộ `loai`), KHÔNG từ SĐT hay bất cứ điều gì trình duyệt khai. Không thẻ ⇒ không gửi;
 *  - KHÔNG chạm CRM/lead (thẻ không mang leadId/SĐT, và email này không nâng đồng ý tiếp thị). Email chỉ nằm ở bản ghi gửi thư (`EmailLog`) và lượt gọi
 *    nhà cung cấp; KHÔNG vào URL, log, khoá tần suất (băm), sự kiện;
 *  - gửi THẲNG (không qua hàng đợi) để trả lời NÓI THẬT: `da-gui` chỉ khi nhà cung cấp đã nhận thư; lỗi ⇒ `thuLaiDuoc` và tài liệu vẫn mở được trên web;
 *  - liên kết do MÁY CHỦ dựng: gốc từ biến cấu hình (không từ Host/Origin của yêu cầu), kèm token mở-lại đã ký của đúng MỘT bộ, và chỉ liệt kê món ĐANG BẬT;
 *  - mặc định bản AN TOÀN (không lời nhắn tới bộ quà khác); trình duyệt chỉ có thể làm thư cởi hơn khi tự khai «không có cảnh báo»;
 *  - lỗi chỉ log MÃ.
 */
import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { urlCongPhuHuynhTuGoc } from "@/lib/email/mau-goc-gia-dinh/duong-dan-cong";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { ipChoRateLimit } from "@/lib/security/client-ip";
import { getSigningSecret } from "@/lib/security/signing-key";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { gocUngDungEmail } from "@/lib/disc/email-goc";
import { THONG_BAO_CHUA_THE_GUI_TAI_LIEU, kiemTraDuocGui } from "@/lib/disc/email-cho-phep-gui";
import { guiThuThat } from "@/lib/disc/email-gui-that";
import { CHE_LIEN_KET } from "@/lib/disc/email-ho-so";
import { boQuaChoNguoiDaNhan } from "@/lib/goc-gia-dinh/cau-hinh";
import { COOKIE_QUA, docTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { linkMoLaiChoThe } from "@/lib/goc-gia-dinh/server/link-mo-lai";
import { tenQuaKhacDangBat } from "@/lib/goc-gia-dinh/server/qua-khac-dang-bat";
import { yeuCauGuiTaiLieuSchema, type LoaiTaiLieu, type MaLoiGuiTaiLieu, type PhanHoiGuiTaiLieu } from "./hop-dong";
import { dungThuTaiLieu } from "./mau-thu";
import { dungThuKetQua } from "./ket-qua";
import { guiThuKetQua, homNayVn, khoaLuotThuKetQua } from "@/lib/goc-gia-dinh/server/thu-ket-qua";
import { chonBienTheThat, guiMotLanThat, khoaLuotDb } from "@/lib/goc-gia-dinh/server/thu-ket-qua-that";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 2 * 1024;
const LIMIT_IP = { max: 20, windowMs: 10 * 60_000 };
const LIMIT_THE_IP = { max: 6, windowMs: 60 * 60_000 };
const LIMIT_DIA_CHI = { max: 6, windowMs: 24 * 60 * 60_000 };
const LIMIT_DIA_CHI_LOAI = { max: 3, windowMs: 60 * 60_000 };
/** Chống bấm đúp: MỘT lượt cho mỗi (địa chỉ, bộ) trong khoảng này. Chạm ⇒ `DANG_GUI` (không phải thành công, không gửi thêm). */
const COOLDOWN_GUI = { max: 1, windowMs: 20_000 };

const CO_TINH_NANG: Record<LoaiTaiLieu, () => boolean> = { "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };
const NGU_CANH_THU = "GGD_TAI_LIEU";

const THONG_BAO: Record<MaLoiGuiTaiLieu, string> = {
  EMAIL_KHONG_HOP_LE: "Ba mẹ kiểm tra lại địa chỉ email nhé.",
  CHUA_NHAN_QUA: "Ba mẹ nhận quà bằng số điện thoại ở phiếu trên trang, rồi quay lại đây để gửi tài liệu qua email nhé.",
  QUA_NHIEU_LAN: "Ba mẹ đã gửi khá nhiều lần. Thử lại sau ít phút nhé.",
  DANG_GUI: "Ba mẹ vừa bấm gửi cho địa chỉ này. Đợi vài giây rồi bấm lại nếu chưa thấy thư (nhớ xem cả Thư rác) nhé.",
  CHUA_GUI_DUOC: "Chưa gửi được thư. Ba mẹ kiểm tra email rồi bấm gửi lại. Tài liệu vẫn mở được ngay trên web, không mất gì.",
  DU_LIEU_SAI: "Dữ liệu gửi lên chưa đúng. Ba mẹ tải lại trang rồi thử lại nhé.",
};

const bam = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);
const loi = (ma: MaLoiGuiTaiLieu, status: number, thuLaiDuoc: boolean, thongBao: string = THONG_BAO[ma]) => {
  const body: PhanHoiGuiTaiLieu = { ok: false, ma, thongBao, thuLaiDuoc };
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
};
const thanhCong = (loaiThu?: "ket-qua" | "lien-ket") => NextResponse.json({ ok: true, trangThai: "da-gui", ...(loaiThu ? { loaiThu } : {}) } satisfies PhanHoiGuiTaiLieu, { status: 200, headers: { "Cache-Control": "no-store" } });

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
  if (!isGocGiaDinhV2Enabled() || !Object.values(CO_TINH_NANG).some((f) => f())) return new NextResponse(null, { status: 404 });
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "goc-gia-dinh:gui-tai-lieu");
  if (ngoai) return loi("DU_LIEU_SAI", ngoai.status, false);

  const ip = ipChoRateLimit(req.headers);
  if (!(await rateLimit({ key: `ggd:mail:ip:${bam(ip)}`, ...LIMIT_IP })).success) return loi("QUA_NHIEU_LAN", 429, true);

  const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
  if (!doc.ok) return loi("DU_LIEU_SAI", 413, false);
  let raw: unknown;
  try {
    raw = JSON.parse(doc.text);
  } catch {
    return loi("DU_LIEU_SAI", 400, false);
  }
  const kq = yeuCauGuiTaiLieuSchema.safeParse(raw);
  if (!kq.success) {
    const saiEmail = kq.error.issues.some((i) => i.path[0] === "email");
    return saiEmail ? loi("EMAIL_KHONG_HOP_LE", 400, false) : loi("DU_LIEU_SAI", 400, false);
  }
  const { loai, email, khongCoCanhBao, canhBaoNghiemTrong, ketQua: ketQuaGui, dongYGuiKetQua } = kq.data;
  // L5-B T1: đầu vào lượt chỉ được XỬ LÝ khi PH đã bấm nút kèm câu đồng ý. Thiếu cờ ⇒ coi như không có (không đọc phiên, không đụng khoá lượt).
  const ketQua = dongYGuiKetQua === true ? ketQuaGui : undefined;
  const daYeuCauKetQua = ketQuaGui !== undefined && dongYGuiKetQua === true;
  if (!CO_TINH_NANG[loai]()) return new NextResponse(null, { status: 404 });
  // Chưa có cấu hình gửi thật / ngoài allowlist (TEST): nói thật, KHÔNG tiêu hạn mức, KHÔNG báo «đã gửi». Tài liệu vẫn mở được trên web.
  if (!kiemTraDuocGui(email).ok) return loi("CHUA_GUI_DUOC", 503, false, THONG_BAO_CHUA_THE_GUI_TAI_LIEU);

  let khoa: string;
  try {
    khoa = getSigningSecret();
  } catch {
    console.error("[goc-gia-dinh] gui-tai-lieu: THIEU_KHOA_KY");
    return loi("CHUA_GUI_DUOC", 503, true);
  }
  // Quyền gửi = máy này ĐÃ NHẬN bộ `loai` (thẻ ký). Không tin gì khác do trình duyệt khai.
  const bayGio = new Date();
  const theRaw = docCookie(req.headers.get("cookie"), COOKIE_QUA);
  const trongThe = docTheQua(theRaw, { bayGio, khoa });
  const link = linkMoLaiChoThe(loai, trongThe, { bayGio, khoa });
  if (!link) return loi("CHUA_NHAN_QUA", 403, false);

  // Ba trần: theo IP (trên), theo thẻ+IP, theo ĐỊA CHỈ (chống dùng hệ thống xả thư vào hộp thư người khác; khoá chỉ chứa giá trị băm).
  const dc = bam(email);
  // Bấm đúp: giành cửa TRƯỚC khi tiêu ba trần bên dưới (bấm đúp không đốt hạn mức hai lần).
  if (!(await rateLimit({ key: `ggd:mail:cd:${dc}:${loai}`, ...COOLDOWN_GUI })).success) return loi("DANG_GUI", 409, true);
  const [gThe, gDc, gDcLoai] = await Promise.all([
    rateLimit({ key: `ggd:mail:the:${bam(theRaw ?? "")}:${bam(ip)}`, ...LIMIT_THE_IP }),
    rateLimit({ key: `ggd:mail:dc:${dc}`, ...LIMIT_DIA_CHI }),
    rateLimit({ key: `ggd:mail:dc:${dc}:${loai}`, ...LIMIT_DIA_CHI_LOAI }),
  ]);
  if (!gThe.success || !gDc.success || !gDcLoai.success) return loi("QUA_NHIEU_LAN", 429, true);

  const goc = gocUngDungEmail();
  if (!goc) {
    console.error("[goc-gia-dinh] gui-tai-lieu: THIEU_GOC_URL");
    return loi("CHUA_GUI_DUOC", 503, true);
  }
  // Món lấy từ cấu hình HIỆN TẠI: không hứa thứ chưa có / đã tắt.
  const bo = await boQuaChoNguoiDaNhan(loai).catch(() => null);
  if (!bo) return loi("CHUA_GUI_DUOC", 404, false, "Bộ tài liệu này đang tạm ngừng nên chưa gửi được. Ba mẹ thử lại sau nhé.");

  const linkMo = `${goc}${link.duongDan}`;
  try {
    // FA2 W2 — THƯ KẾT QUẢ THẬT: chỉ khi body có đầu vào lượt ∧ phiên PH ∧ email đích ĐÃ XÁC MINH của chính tài khoản đó. Mọi trường hợp khác (kể cả đầu vào hỏng) ⇒ rơi về thư LIÊN KẾT bên dưới,
    // phản hồi y hệt (không oracle «email này có tài khoản»). Đầu vào lượt không bao giờ được lưu/log.
    if (ketQua !== undefined) {
      const bienThe = await chonBienTheThat(email);
      if (bienThe.ketQua) {
        const dung = dungThuKetQua({ loai, ketQua, taiKhoan: bienThe.taiKhoan, goc, now: bayGio });
        if (dung) {
          const r = await guiThuKetQua({
            loai: loai === "suc-khoe" ? "E02" : "E03",
            to: email,
            khoa: khoaLuotThuKetQua(loai === "suc-khoe" ? "E02" : "E03", bienThe.userId, email, dung.canon, homNayVn(bayGio)), // L5-B L3: có NGÀY ⇒ gửi lại ngày khác vẫn gửi thật, không «da-gui» treo vĩnh viễn
            mau: dung.mau,
            gui: guiMotLanThat,
            khoaLuot: khoaLuotDb,
            now: bayGio,
            runId: randomUUID(),
          });
          if (r.ok) return thanhCong("ket-qua");
          console.error(`[goc-gia-dinh] gui-tai-lieu: KQ_${r.loi}`);
          return r.loi === "DANG_GUI" ? loi("DANG_GUI", 409, true) : loi("CHUA_GUI_DUOC", 503, true);
        }
      }
    }
    // Mẫu thật của W3 ném khi gốc không phải https (máy dev): KHÔNG gửi, không bịa.
    const kemGoiY = khongCoCanhBao === true && canhBaoNghiemTrong !== true;
    // Chỉ nêu bộ quà THẬT đang bật (Owner 02/12); cảnh báo ⇒ không có khối quà nên không cần đọc.
    const tenQuaKhac = kemGoiY ? await tenQuaKhacDangBat(loai).catch(() => []) : [];
    const thu = dungThuTaiLieu({ loai, linkMo, linkKhamPha: urlCongPhuHuynhTuGoc(goc, "/qua-tang"), kemGoiY: khongCoCanhBao === true, canhBaoNghiemTrong: canhBaoNghiemTrong === true, tenQuaKhac });
    // Bản LƯU trong nhật ký thư không giữ token mở-lại (token chỉ có trong thư tới đúng hộp thư).
    const che = (s: string) => s.split(linkMo).join(CHE_LIEN_KET);
    const r = await guiThuThat({
      to: email,
      mau: { tieuDe: thu.subject, preheader: "", html: thu.html, text: thu.text },
      mauLog: { tieuDe: thu.subject, preheader: "", html: che(thu.html), text: che(thu.text) },
      context: { type: NGU_CANH_THU, id: loai },
      // KHÔNG đặt khoá idempotency của nhà cung cấp: lượt lỗi rồi bấm lại trong cùng khoảng sẽ nhận lại kết quả lỗi cũ thay vì gửi thật. Chống gửi đôi do cửa `ggd:mail:cd:` đảm nhiệm.
    });
    if (!r.ok) {
      console.error("[goc-gia-dinh] gui-tai-lieu: GUI_LOI"); // không in lý do của nhà cung cấp (có thể chứa địa chỉ)
      return loi("CHUA_GUI_DUOC", 503, true);
    }
    return thanhCong(daYeuCauKetQua ? "lien-ket" : undefined);
  } catch {
    console.error("[goc-gia-dinh] gui-tai-lieu: GUI_NEM");
    return loi("CHUA_GUI_DUOC", 503, true);
  }
}
