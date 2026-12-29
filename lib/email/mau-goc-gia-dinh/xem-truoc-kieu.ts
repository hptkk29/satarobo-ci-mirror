// lib/email/mau-goc-gia-dinh/xem-truoc-kieu.ts — KIỂU + hằng dữ liệu GIẢ dùng chung cho đăng ký xem trước (FA). W1 sở hữu; W2/W3 chỉ import.
// Mỗi nguồn (DISC · Sức khỏe · Tủ sách) có TỆP RIÊNG `du-lieu-mau-<nguon>.ts` xuất một mảng `MauXemTruoc[]`; `dang-ky-xem-truoc.ts` chỉ gom — thêm mẫu không đụng tệp nguồn khác.
// THUẦN, không DB/env. Dữ liệu giả CỐ ĐỊNH, KHÔNG sinh tài khoản/mật khẩu thật.
import { urlXemBoQuaTuGoc } from "./duong-dan-cong";
import type { TaiKhoanEmail } from "./khoi-cong-hoc-vien";
import type { MauEmail } from "./thanh-phan";

export type NhomXemTruoc = "disc" | "suc-khoe" | "tu-sach" | "khac";
export type BienTheTaiKhoan = TaiKhoanEmail["loai"];
export const CAC_BIEN_THE_TAI_KHOAN: ReadonlyArray<{ ma: BienTheTaiKhoan; nhan: string }> = [
  { ma: "moi", nhan: "PH mới được cấp tài khoản" },
  { ma: "da-co", nhan: "PH đã có tài khoản" },
  { ma: "khong", nhan: "Không nhắc tài khoản" },
];

export type MauXemTruoc = {
  /** Mã ổn định, duy nhất toàn đăng ký (vd. `disc-day-du`). */
  ma: string;
  nhom: NhomXemTruoc;
  nhan: string;
  /** `false` ⇒ mẫu chưa có khối cổng/không áp dụng (vd. cảnh báo nghiêm trọng, E05) — trang chỉ hiện MỘT bản. */
  coTaiKhoan: boolean;
  dung: (taiKhoan: TaiKhoanEmail) => MauEmail;
};

export const GOC_XEM_TRUOC = "https://satarobo.vn";
/** CTA «Xem các bộ quà khác» (ĐẢO 19/12/2026: về /goc-gia-dinh) của bản xem trước (cùng helper với thư thật). */
export const URL_QUA_TANG_XEM_TRUOC = urlXemBoQuaTuGoc(GOC_XEM_TRUOC) as string;
export const URL_DANG_NHAP_XEM_TRUOC = "https://hocvien.satarobo.vn";

/** DỮ LIỆU GIẢ CỐ ĐỊNH (mật khẩu demo, SĐT giả) — không bao giờ là tài khoản thật. */
export const TAI_KHOAN_GIA: Record<BienTheTaiKhoan, TaiKhoanEmail> = {
  moi: { loai: "moi", tenDangNhap: "09xxxxxxxx", matKhauKhoiTao: "MK-XXXX-DEMO", hanDung: "23:59 ngày 10/12/2026" },
  "da-co": { loai: "da-co" },
  khong: { loai: "khong" },
};
