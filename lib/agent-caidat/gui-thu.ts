import "server-only";
// Gửi thư từ hộp @satarobo.vn khai ở «Cài đặt Agent». Đường RIÊNG, không đụng `sendEmail` (Resend) của hoá đơn/tài khoản.
// EmailLog chỉ được tạo MỘT lần ở trạng thái cuối (SENT/FAILED) ⇒ hàng đợi không nhặt lại để gửi lần hai.

import { db } from "@/lib/db";
import { MAY_CHU_MAIL, NHAN_HOP, type LoaiHop } from "./cau-hinh";
import { docCauHinh } from "./kho";
import { giaiMaMatKhau } from "./khoa";
import { guiSmtp } from "./smtp";

export type KetQuaGuiThu = { ok: true; ghiChu?: string } | { ok: false; loi: string };

export async function guiThuTuHop(
  loai: LoaiHop,
  thu: { den: string; tieuDe: string; noiDung: string },
  nguoi: { id: string; name: string },
): Promise<KetQuaGuiThu> {
  const c = await docCauHinh();
  const hop = c.hop[loai];
  if (!hop.bat) return { ok: false, loi: `${NHAN_HOP[loai]} đang tắt.` };
  if (!hop.diaChi || !hop.matKhauMaHoa) return { ok: false, loi: `${NHAN_HOP[loai]} chưa khai địa chỉ hoặc mật khẩu.` };

  let matKhau: string;
  try {
    matKhau = giaiMaMatKhau(loai, hop.matKhauMaHoa);
  } catch {
    return { ok: false, loi: "Không giải mã được mật khẩu — kiểm tra biến AGENT_KHOA_BI_MAT hoặc nhập lại mật khẩu." };
  }

  const kq = await guiSmtp(
    { mayChu: MAY_CHU_MAIL, taiKhoan: hop.diaChi, matKhau },
    { tu: hop.diaChi, tenTu: hop.tenHienThi, den: thu.den, tieuDe: thu.tieuDe, noiDung: thu.noiDung },
  );

  // Thư có thể đã đi — lỗi ghi nhật ký không được biến thành «gửi lỗi» (người dùng sẽ gửi lần hai).
  let daGhi = true;
  try {
    await db.emailLog.create({
    data: {
      toEmail: thu.den,
      subject: thu.tieuDe,
      bodyText: thu.noiDung,
      bodyHtml: "",
      status: kq.ok ? "SENT" : "FAILED",
      failureReason: kq.ok ? null : kq.loi,
      sentAt: kq.ok ? new Date() : null,
      contextType: loai === "nhaDauTu" ? "THU_NHA_DAU_TU" : "THU_CHUNG",
      triggeredByUserId: nguoi.id,
      triggeredByName: nguoi.name,
      triggerType: "MANUAL",
    },
  });
  } catch {
    daGhi = false;
  }

  if (!kq.ok) return { ok: false, loi: kq.loi };
  return { ok: true, ghiChu: daGhi ? undefined : "Máy chủ đã nhận thư nhưng chưa lưu được nhật ký — đừng gửi lại." };
}
