/**
 * POST /api/disc/vao-so — phụ huynh ĐANG đăng nhập lưu bài DISC vừa làm vào Sổ gia đình (hợp đồng `lib/disc/vao-so-hop-dong.ts`).
 *
 *  → 200 `{ ok:true, … }` · 404 rỗng (cờ DISC hoặc cờ V2 tắt) · 401 (mọi lý do về phiên) · 400/403/409/413/415/422/429/503 `{ ok:false, ma, thongBao }`.
 *
 *  - Thứ tự: cờ → cùng nguồn gốc → trần theo IP → trần thân → zod → phiên phụ huynh thuần (vai đọc lại từ DB, không ở cổng học sinh) → trần theo tài khoản → ghi.
 *  - `userId` chỉ từ phiên. Không CRM, không phân tích, không log thân yêu cầu / điểm / lớp / tên.
 */
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { isDiscEnabled, isGocGiaDinhV2Enabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { ipChoRateLimit, ipKhachHang } from "@/lib/security/client-ip";
import { maLoiAnToan } from "@/lib/disc/crm";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { layEngine } from "@/lib/disc/engine";
import { ensureDiscEngine } from "@/lib/disc/engine-dang-ky";
import { docSoDeChon, luuTuCongKhai } from "@/lib/disc/so-gia-dinh/luu-tu-cong-khai";
import { SO_THANH_VIEN_TOI_DA_SO } from "@/lib/disc/so-gia-dinh/validators";
import { yeuCauVaoSoSchema, type MaLoiVaoSo, type PhanHoiDocSo, type PhanHoiLuuVaoSo } from "@/lib/disc/vao-so-hop-dong";
import { taiKhoanNhanQua } from "@/lib/goc-gia-dinh/server/qua-tai-khoan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 8 * 1024;
const LIMIT_IP = { max: 40, windowMs: 10 * 60_000 };
const LIMIT_USER = { max: 30, windowMs: 60 * 60_000 };
const KHONG_DEM = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } as const;

const LOI: Record<MaLoiVaoSo, { status: number; thongBao: string }> = {
  CHUA_DANG_NHAP: { status: 401, thongBao: "Phiên đăng nhập đã hết hạn nên chưa lưu được. Ba mẹ đăng nhập lại ngay trong tab này, bài vẫn còn." },
  QUA_NHIEU_LAN: { status: 429, thongBao: "Ba mẹ thử nhiều lần trong thời gian ngắn. Đợi vài phút rồi bấm lại, bài vẫn còn." },
  DU_LIEU_SAI: { status: 400, thongBao: "Thông tin gửi lên chưa đúng nên chưa lưu. Ba mẹ tải lại trang rồi thử lại nhé." },
  BAI_KHONG_HOP_LE: { status: 422, thongBao: "Câu trả lời không khớp bộ câu hỏi hiện tại nên chưa lưu. Ba mẹ bấm «Sửa câu trả lời» để kiểm tra rồi xem kết quả lại." },
  KHONG_TIM_THAY: { status: 409, thongBao: "Không tìm thấy người đã chọn trong Sổ của ba mẹ. Ba mẹ chọn lại giúp nhé." },
  LOP_KHONG_KHOP: { status: 409, thongBao: "Bộ câu hỏi con vừa làm không hợp với lớp hoặc năm sinh đang ghi trong Sổ của bé đã chọn, nên chưa lưu gì. Ba mẹ chọn đúng bé, hoặc sửa thông tin của bé trong Sổ rồi quay lại." },
  CAN_NGUOI_LON: { status: 409, thongBao: "Tài khoản chưa có Sổ gia đình. Ba mẹ nhập tên gọi của mình để lập Sổ nhé." },
  DAY_THANH_VIEN: { status: 409, thongBao: `Sổ gia đình có tối đa ${SO_THANH_VIEN_TOI_DA_SO} thành viên. Ba mẹ chọn một người đã có trong Sổ.` },
  QUA_NHIEU_BAI: { status: 409, thongBao: "Người này đã đủ số lần làm bài trong 12 tháng. Ba mẹ xoá bớt lần cũ trong Sổ rồi lưu lại." },
  CHUA_GHI_DUOC: { status: 503, thongBao: "Hệ thống đang bận, chưa xác nhận được là đã lưu. Bài vẫn còn trong tab này, ba mẹ bấm lưu lại; bấm nhiều lần cũng chỉ có một bản." },
};

const bam = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);
const tra = (body: PhanHoiDocSo | PhanHoiLuuVaoSo, status = 200) => NextResponse.json(body, { status, headers: KHONG_DEM });
const loi = (ma: MaLoiVaoSo, status = LOI[ma].status) => tra({ ok: false, ma, thongBao: LOI[ma].thongBao }, status);

export async function POST(req: Request) {
  if (!isDiscEnabled() || !isGocGiaDinhV2Enabled()) return new NextResponse(null, { status: 404 });
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "disc:vao-so");
  if (ngoai) return loi("DU_LIEU_SAI", ngoai.status);

  try {
    if (!(await rateLimit({ key: `disc:vao-so:ip:${bam(ipChoRateLimit(req.headers))}`, ...LIMIT_IP })).success) return loi("QUA_NHIEU_LAN");
    const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
    if (!doc.ok) return loi("DU_LIEU_SAI", 413);
    let tho: unknown;
    try {
      tho = JSON.parse(doc.text);
    } catch {
      return loi("DU_LIEU_SAI");
    }
    const p = yeuCauVaoSoSchema.safeParse(tho);
    if (!p.success) return loi("DU_LIEU_SAI");

    const tk = await taiKhoanNhanQua();
    if (!tk) return loi("CHUA_DANG_NHAP");
    if (!(await rateLimit({ key: `disc:vao-so:user:${bam(tk.userId)}`, ...LIMIT_USER })).success) return loi("QUA_NHIEU_LAN");

    if (p.data.viec === "doc") return tra({ ok: true, so: await docSoDeChon(tk.userId) });

    ensureDiscEngine();
    const engine = layEngine();
    if (!engine) return loi("CHUA_GHI_DUOC");
    const r = await luuTuCongKhai(tk.userId, p.data, { engine, now: new Date(), ip: ipKhachHang(req.headers) ?? undefined, userAgent: req.headers.get("user-agent") ?? undefined });
    return r.ok ? tra(r) : loi(r.ma);
  } catch (e) {
    // Chỉ MÃ lỗi: thông điệp gốc có thể mang tên hoặc câu trả lời.
    const ma = maLoiAnToan(e);
    console.error("[disc/vao-so]", ma);
    return loi("CHUA_GHI_DUOC");
  }
}
