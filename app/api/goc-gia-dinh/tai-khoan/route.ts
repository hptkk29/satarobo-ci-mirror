/**
 * POST /api/goc-gia-dinh/tai-khoan — bộ quà thuộc về TÀI KHOẢN phụ huynh đang đăng nhập (hợp đồng `lib/goc-gia-dinh/qua-tai-khoan-hop-dong.ts`).
 *
 *  → 200 `{ ok:true }` · 404 rỗng (cờ tắt / bộ không còn cấp mới) · 401 (mọi lý do về phiên) · 400/403/413/415/429/503 `{ ok:false, ma, thongBao }`.
 *
 *  - cùng các cổng với phiếu SĐT (`nhan-qua`): cờ V2 → cùng nguồn gốc → trần tần suất → trần body → cờ tính năng → phép «mời + cấp mới»;
 *  - `userId` chỉ từ phiên; ghi quyền xong mới tới CRM, và CRM chạy SAU phản hồi (`after`) ⇒ thời gian trả lời không cho biết số đã có hồ sơ hay chưa;
 *  - «gan-the» KHÔNG ghi CRM: phiếu SĐT đã ghi rồi, và lượt này không có hành động đồng ý nào của người dùng.
 */
import { createHash } from "node:crypto";
import { after, NextResponse } from "next/server";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { rateLimit } from "@/lib/rate-limit";
import { chanYeuCauNgoaiTrang } from "@/lib/security/cung-nguon";
import { ipChoRateLimit } from "@/lib/security/client-ip";
import { getSigningSecret } from "@/lib/security/signing-key";
import { COOKIE_GIOI_THIEU } from "@/lib/affiliate/theo-doi-cong-khai";
import { docBodyCoTran } from "@/lib/disc/doc-body";
import { maLoiAnToan } from "@/lib/disc/crm";
import { docCookieHeader } from "@/lib/disc/tien-trinh/phien";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { COOKIE_QUA, docTheQua } from "@/lib/goc-gia-dinh/the-qua";
import { yeuCauQuaTaiKhoanSchema, type MaLoiQuaTaiKhoan, type PhanHoiQuaTaiKhoan } from "@/lib/goc-gia-dinh/qua-tai-khoan-hop-dong";
import { capQuaChoTaiKhoan, ghiLienHeQua, taiKhoanNhanQua } from "@/lib/goc-gia-dinh/server/qua-tai-khoan";
import { henGhiSuKien } from "@/lib/goc-gia-dinh/server/su-kien-may-chu";
import { boGanDuoc } from "@/lib/goc-gia-dinh/server/tai-khoan-trang";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TRAN_BODY_BYTE = 1024;
const LIMIT_IP = { max: 30, windowMs: 10 * 60_000 };
const LIMIT_USER = { max: 20, windowMs: 60 * 60_000 };
const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };
const KHONG_DEM = { "Cache-Control": "private, no-store" } as const;

const THONG_BAO: Record<MaLoiQuaTaiKhoan, string> = {
  CHUA_DANG_NHAP: "Phiên đăng nhập đã hết hạn. Ba mẹ đăng nhập lại, hoặc để lại số điện thoại để nhận quà.",
  QUA_NHIEU_LAN: "Ba mẹ thử lại sau ít phút nhé.",
  DU_LIEU_SAI: "Dữ liệu gửi lên chưa đúng. Ba mẹ tải lại trang rồi thử lại nhé.",
  CHUA_GHI_DUOC: "Hệ thống đang bận, chưa ghi nhận được. Ba mẹ thử lại giúp Sata Robo nhé.",
};

const bam = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);
const tra = (body: PhanHoiQuaTaiKhoan, status: number) => NextResponse.json(body, { status, headers: KHONG_DEM });
const loi = (ma: MaLoiQuaTaiKhoan, status: number) => tra({ ok: false, ma, thongBao: THONG_BAO[ma] }, status);
const khongCo = () => new NextResponse(null, { status: 404 });

export async function POST(req: Request) {
  if (!isGocGiaDinhV2Enabled() || !Object.values(CO_TINH_NANG).some((f) => f())) return khongCo();
  const ngoai = chanYeuCauNgoaiTrang(req.headers, "goc-gia-dinh:tai-khoan");
  if (ngoai) return loi("DU_LIEU_SAI", ngoai.status);
  if (!(await rateLimit({ key: `ggd:tk:ip:${bam(ipChoRateLimit(req.headers))}`, ...LIMIT_IP })).success) return loi("QUA_NHIEU_LAN", 429);

  const doc = await docBodyCoTran(req, TRAN_BODY_BYTE);
  if (!doc.ok) return loi("DU_LIEU_SAI", 413);
  let tho: unknown;
  try {
    tho = JSON.parse(doc.text);
  } catch {
    return loi("DU_LIEU_SAI", 400);
  }
  const kq = yeuCauQuaTaiKhoanSchema.safeParse(tho);
  if (!kq.success) return loi("DU_LIEU_SAI", 400);
  const yc = kq.data;
  if (yc.viec === "nhan" && !CO_TINH_NANG[yc.loai]()) return khongCo();

  try {
    const tk = await taiKhoanNhanQua();
    if (!tk) return loi("CHUA_DANG_NHAP", 401);
    if (yc.viec === "nhan" && !(await boQuaDeMoiVaCapMoi(yc.loai))) return khongCo();
    if (!(await rateLimit({ key: `ggd:tk:user:${bam(tk.userId)}`, ...LIMIT_USER })).success) return loi("QUA_NHIEU_LAN", 429);

    const cookie = req.headers.get("cookie");
    if (yc.viec === "gan-the") {
      const the = docTheQua(docCookieHeader(cookie, COOKIE_QUA), { bayGio: new Date(), khoa: getSigningSecret() });
      await capQuaChoTaiKhoan(tk.userId, boGanDuoc(the), "FORM_CARD");
      return tra({ ok: true }, 200);
    }

    const moi = await capQuaChoTaiKhoan(tk.userId, [yc.loai], "ACCOUNT");
    if (moi > 0) {
      const gioiThieu = { cookieGioiThieu: docCookieHeader(cookie, COOKIE_GIOI_THIEU), origin: req.headers.get("origin") };
      after(() => ghiLienHeQua(tk, [yc.loai], gioiThieu));
      // Nút nhận trong Cổng không báo từ trình duyệt; trang công khai có báo thì rơi vào CÙNG dòng của máy đó, số máy không đổi.
      await henGhiSuKien("gift_granted", yc.loai);
    }
    return tra({ ok: true }, 200);
  } catch (e) {
    console.error("[goc-gia-dinh] tai-khoan:", maLoiAnToan(e));
    return loi("CHUA_GHI_DUOC", 503);
  }
}
