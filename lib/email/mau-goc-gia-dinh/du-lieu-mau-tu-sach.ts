// lib/email/mau-goc-gia-dinh/du-lieu-mau-tu-sach.ts — mẫu xem trước nguồn TỦ SÁCH (W3 SỞ HỮU tệp này). E03 theo lớp; mỗi mẫu có đủ 3 biến thể tài khoản (khối cổng của W1).
// Nội dung thư lấy từ CHÍNH nguồn thật (`THU_THACH`, `HOAT_DONG_STEM`); chỉ có «lớp» và tài khoản là dữ liệu GIẢ cố định (xem `TAI_KHOAN_GIA`). Không gửi, không sinh tài khoản/mật khẩu thật.
import { mauE03TuSachTheoLop } from "./e03-tu-sach";
import { URL_DANG_NHAP_XEM_TRUOC, URL_QUA_TANG_XEM_TRUOC, type MauXemTruoc } from "./xem-truoc-kieu";

const mau = (ma: string, nhan: string, bacHoc: string | null): MauXemTruoc => ({
  ma,
  nhom: "tu-sach",
  nhan,
  coTaiKhoan: true,
  dung: (taiKhoan) => mauE03TuSachTheoLop({ bacHoc, emailDaXacMinh: true, cong: { taiKhoan, urlQuaTang: URL_QUA_TANG_XEM_TRUOC, urlDangNhap: URL_DANG_NHAP_XEM_TRUOC } }).mau,
});

export const MAU_XEM_TRUOC_TU_SACH: readonly MauXemTruoc[] = [
  mau("tu-sach", "Tủ sách · lớp 2 (nhóm 6–7 tuổi)", "2"),
  mau("tu-sach-lop4", "Tủ sách · lớp 4 (nhóm 8–9 tuổi)", "4"),
  mau("tu-sach-lop6", "Tủ sách · lớp 6 (nhóm 10–12 tuổi)", "6"),
  mau("tu-sach-thieu-lop", "Tủ sách · chưa có lớp (giới hạn trung thực)", null),
  mau("tu-sach-ngoai-pham-vi", "Tủ sách · lớp 9 (ngoài phạm vi)", "9"),
];
