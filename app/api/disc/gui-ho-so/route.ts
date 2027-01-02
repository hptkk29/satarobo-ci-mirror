/**
 * POST /api/disc/gui-ho-so  body {"email":"…","idempotencyKey":"<khoá lượt>"} — gửi MỘT thư có liên kết bảo mật mở hồ sơ DISC của đúng lượt khảo sát (quyết định D1).
 *
 * Bất biến:
 *  - cờ DISC_ENABLED tắt HOẶC DISC_MOI_ENABLED tắt (W15, không theo cờ V2) ⇒ 404 TRƯỚC mọi việc; chỉ nhận từ chính trang của mình (Origin/Sec-Fetch-Site + `application/json`) — chặn CSRF/trang lạ;
 *  - bài xác định bằng KHOÁ LƯỢT (`idempotencyKey` của đúng lượt làm bài, UNIQUE) + chứng «cùng trình duyệt» từ cookie ký do server giữ (`sr_disc_hs` hoặc `sr_disc_tt` — xem `xacDinhLuot`): hai tab không gửi nhầm hồ sơ của nhau.
 *    Body CHỈ có `{email, idempotencyKey}`; không token/SĐT/submissionId từ client;
 *  - chặn tần suất theo IP; trần theo địa chỉ (băm) và theo bài nằm trong `guiHoSo`;
 *  - NÓI THẬT: `DA_GUI` chỉ khi nhà cung cấp trả thành công. Lỗi ⇒ mã lỗi + `coTheGuiLai`; kết quả bài không bị đụng;
 *  - KHÔNG log email/SĐT/token (không có console nào mang giá trị người dùng); email/SĐT không bao giờ nằm trong URL; `no-store`.
 */
import { NextResponse } from "next/server";
import { isDiscEnabled, isDiscMoiEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { guiHoSo, khoaLuotSchema, xacDinhLuot } from "@/lib/disc/email-ho-so";
import { chuanHoaEmail, loiApi, phanHoiTuKetQua } from "@/lib/disc/email-ho-so-api";
import { mauThuHoSo } from "@/lib/disc/email-ho-so-mau";
import { tenQuaKhacDangBat } from "@/lib/goc-gia-dinh/server/qua-khac-dang-bat";
import { chiGuiKhiChoPhepDiscMoi, kiemTraDuocGuiDiscMoi } from "@/lib/disc/email-cho-phep-gui";
import { guiThuThat } from "@/lib/disc/email-gui-that";
import { gioiHanHoSoThat, hoSoStore, timBaiTheoKhoaLuot } from "@/lib/disc/email-ho-so-prisma";
import { danhDauDaYeuCauHoSo, docLeadIdTuCookie, docSubmissionIdTuCookie } from "@/lib/disc/tien-trinh/server";
import { gocUngDungEmail } from "@/lib/disc/email-goc";
import { ipDiscChoGioiHan } from "@/lib/disc/phone-key";
import { dungKetQuaCongKhaiTuBai } from "@/lib/disc/tai-bao-cao-ho-so";
import type { KetQuaCongKhai } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { thanhCongGuiThuE01 } from "@/lib/goc-gia-dinh/server/thu-ket-qua";
import { chonBienTheThat, docBaiChoThuKetQua, guiMotLanThat } from "@/lib/goc-gia-dinh/server/thu-ket-qua-that";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 2 * 1024;
const LIMIT_IP = { max: 10, windowMs: 10 * 60_000 };
const KHONG_LUU_DEM = { "Cache-Control": "no-store" } as const;
const tra = (r: { status: number; body: unknown }) => NextResponse.json(r.body, { status: r.status, headers: KHONG_LUU_DEM });

export async function POST(req: Request) {
  // Đường này là của DISC MỚI (UI V1 không gọi): cờ DISC tắt HOẶC cờ DISC MỚI tắt ⇒ 404 rỗng TRƯỚC mọi việc (không đọc body/cookie/DB, không giành lượt, không gửi thư).
  if (!isDiscEnabled() || !isDiscMoiEnabled()) return new NextResponse(null, { status: 404 });
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "disc:gui-ho-so");
  if (ngoai) return tra(loiApi("DU_LIEU_KHONG_HOP_LE"));
  try {
    const gioiHan = await rateLimit({ key: `disc:gui-ho-so:ip:${ipDiscChoGioiHan(req.headers)}`, ...LIMIT_IP });
    if (!gioiHan.success) return tra(loiApi("QUA_NHIEU_YEU_CAU", true));

    const khaiBao = Number(req.headers.get("content-length"));
    if (Number.isFinite(khaiBao) && khaiBao > TRAN_BODY_BYTE) return tra(loiApi("BODY_QUA_LON"));
    const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
    if (!doc.ok) return tra(loiApi("BODY_QUA_LON"));
    let body: { email?: unknown; idempotencyKey?: unknown } | null;
    try {
      body = JSON.parse(doc.text);
    } catch {
      body = null;
    }
    if (!body || typeof body !== "object") return tra(loiApi("DU_LIEU_KHONG_HOP_LE"));

    // Kiểm email TRƯỚC khi tra phiên: email hỏng không tốn truy vấn DB và cho phép sửa ngay.
    const email = chuanHoaEmail(body.email);
    if (!email) return tra(loiApi("EMAIL_KHONG_HOP_LE", true));

    // Khoá LƯỢT làm bài (cùng khoá đã gửi ở `/api/disc/luu`): chọn ĐÚNG bài khi trình duyệt mở nhiều tab (cookie `sr_disc_hs` chỉ giữ lượt SAU CÙNG).
    const khoa = khoaLuotSchema.safeParse(body.idempotencyKey);
    if (!khoa.success) return tra(loiApi("DU_LIEU_KHONG_HOP_LE"));

    const now = new Date();
    const [cookieBaiId, cookieLeadId] = await Promise.all([docSubmissionIdTuCookie(req, now), docLeadIdTuCookie(req, now)]);
    // Không cookie hợp lệ nào ⇒ nói «hết phiên» trước khi tra DB theo khoá.
    const bai = cookieBaiId || cookieLeadId ? await timBaiTheoKhoaLuot(khoa.data) : null;
    const luot = xacDinhLuot({ bai, cookieBaiId, cookieLeadId });
    if (!luot.ok) return tra(loiApi(luot.loi));
    const submissionId = luot.submissionId;

    const goc = gocUngDungEmail();
    // Khối «Niềm vui chưa dừng lại» chỉ nêu bộ quà THẬT đang bật (Owner 02/12). Lỗi đọc cấu hình ⇒ không nêu tên nào, thư vẫn đi.
    const tenQuaKhac = await tenQuaKhacDangBat("disc").catch(() => []);
    // FA2 W2 — E01 KẾT QUẢ THẬT: chỉ khi phiên PH ∧ email đích đã xác minh của chính tài khoản đó ∧ bài là của tài khoản đó (phoneKey khớp). Ngược lại ⇒ thư LIÊN KẾT như cũ (phản hồi y hệt).
    // Bản lưu EmailLog của thư kết quả là mẫu TĨNH (không điểm/tên/diễn giải); idempotency + trần vẫn do `guiHoSo` (CAS) lo.
    const bienThe = await chonBienTheThat(email);
    let ketQuaThu: KetQuaCongKhai | null = null;
    if (bienThe.ketQua) {
      const baiKq = await docBaiChoThuKetQua(submissionId, bienThe.userId);
      ketQuaThu = baiKq ? dungKetQuaCongKhaiTuBai(baiKq) : null;
    }
    const taiKhoanKq = bienThe.ketQua && ketQuaThu ? bienThe.taiKhoan : null;
    const r = await guiHoSo({
      submissionId,
      email,
      goc,
      now,
      store: hoSoStore,
      gioiHan: gioiHanHoSoThat,
      // W15 D-2 (Owner 06/12): thư DISC MỚI chỉ đi khi cờ `DISC_EMAIL_SEND_ENABLED` bật + allowlist địa chỉ CỤ THỂ — hỏi trước khi giành lượt (`choPhep`)
      // VÀ ngay trước khi chạm nhà cung cấp (`chiGuiKhiChoPhepDiscMoi`).
      guiThu: chiGuiKhiChoPhepDiscMoi(taiKhoanKq ? thanhCongGuiThuE01(guiMotLanThat) : guiThuThat),
      choPhep: (e) => kiemTraDuocGuiDiscMoi(e),
      dungMau: (m) => mauThuHoSo({ ...m, goc: goc ?? "", tenQuaKhac, ...(taiKhoanKq ? { ketQua: ketQuaThu, emailDaXacMinh: true, taiKhoan: taiKhoanKq } : {}) }),
    });
    // «Đã yêu cầu hồ sơ» lên lead: CHỈ sau khi nhà cung cấp trả OK, best-effort (lỗi ghi CRM không làm thư đã đi thành «lỗi»).
    if (r.ok) {
      try {
        await danhDauDaYeuCauHoSo(submissionId, now);
      } catch {
        console.error("[disc/gui-ho-so] danh dau lead loi"); // `danhDauDaYeuCauHoSo` không ném; lưới thứ hai
      }
    }
    return tra(phanHoiTuKetQua(r, email));
  } catch {
    // Không đính lỗi gốc: có thể mang mảnh dữ liệu cá nhân.
    console.error("[disc/gui-ho-so] loi ha tang");
    return tra(loiApi("GUI_THAT_BAI", true));
  }
}
