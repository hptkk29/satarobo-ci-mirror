/**
 * FA2 W-HS — MÁY CHỦ: PH ĐÃ ĐĂNG NHẬP có hồ sơ gia đình ⇒ «bé đang chọn» tự lấy từ hồ sơ để sang DISC / Tủ sách / Sức khỏe khỏi chọn lớp lại.
 * Chỉ dùng trong layout `force-dynamic` của /disc, /suc-khoe, /tu-sach (đặt cạnh `<DanhDauKhachGocGiaDinh />`).
 *
 * Điều kiện (mọi nhánh không đạt ⇒ `null`, fail-closed, không ném, không log):
 *  · cờ V2 bật; phiên có `.user` (AUTH-8FPG-03b), vai PARENT, phiên còn sống, không bị buộc đổi mật khẩu — đúng cổng `docPhienMienPhi` đang dùng cho Tủ sách/Sức khỏe;
 *  · không ở chế độ học sinh (`dangOCheDoHocSinh`);
 *  · đọc con của CHÍNH tài khoản (`docTuDienGiaDinh`, CHỈ ĐỌC); ĐÚNG MỘT con có lớp 1..12 ⇒ trả `lop`. 0 hoặc ≥ 2 con có lớp ⇒ `null` — KHÔNG chọn hộ («nhiều bé» là giới hạn đã chốt).
 * Khách chưa đăng nhập ⇒ dừng ngay ở phiên, KHÔNG chạm DB. Chỉ MỘT số nguyên `lop` xuống client: không tên, không id, không năm sinh.
 */
import { isPhTuDangKyEnabled } from "@/lib/flags";
import { laLopHopLe } from "@/lib/goc-gia-dinh/be-dang-chon";
import { docTuDienGiaDinh } from "@/lib/portal/gia-dinh/tu-dien";
import { docPhienMienPhi } from "@/lib/portal/phien-mien-phi";
import { dangOCheDoHocSinh } from "@/lib/portal/session";
import { GhiBeTuHoSo } from "./be-tu-ho-so-client";

export async function BeTuHoSo() {
  if (!isPhTuDangKyEnabled()) return null;
  try {
    const phien = await docPhienMienPhi(true);
    if (!phien.ok) return null; // khách / không phải PARENT / phiên chết / phải đổi mật khẩu
    if (await dangOCheDoHocSinh()) return null;
    const tuDien = await docTuDienGiaDinh(phien.userId);
    const lop = tuDien.con.map((c) => Number(c.lop)).filter(laLopHopLe); // «mam-non»/«tren-12»/null ⇒ NaN ⇒ bị loại
    if (lop.length !== 1) return null;
    return <GhiBeTuHoSo lop={lop[0]} />;
  } catch {
    return null; // lỗi đọc ⇒ fail-closed: không ghi gì
  }
}
