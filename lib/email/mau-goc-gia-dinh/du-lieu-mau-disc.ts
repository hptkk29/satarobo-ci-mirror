// lib/email/mau-goc-gia-dinh/du-lieu-mau-disc.ts — mẫu xem trước nguồn DISC (W1 SỞ HỮU tệp này). Kết quả GIẢ cố định (nhãn «DỮ LIỆU GIẢ» ở trang xem trước); KHÔNG gọi engine, KHÔNG dữ liệu thật.
import { KQ_DISC_GIA_DAY_DU, KQ_DISC_GIA_GIOI_HAN } from "./kq-disc-gia";
import { mauE01KetQuaDisc } from "./mau-disc";
import { URL_DANG_NHAP_XEM_TRUOC, URL_QUA_TANG_XEM_TRUOC, type MauXemTruoc } from "./xem-truoc-kieu";

export const MAU_XEM_TRUOC_DISC: readonly MauXemTruoc[] = [
  {
    ma: "disc-day-du",
    nhom: "disc",
    nhan: "DISC · báo cáo đầy đủ",
    coTaiKhoan: true,
    dung: (taiKhoan) => mauE01KetQuaDisc({ ketQua: KQ_DISC_GIA_DAY_DU, emailDaXacMinh: true, taiKhoan, urlQuaTang: URL_QUA_TANG_XEM_TRUOC, urlDangNhap: URL_DANG_NHAP_XEM_TRUOC }),
  },
  {
    ma: "disc-gioi-han",
    nhom: "disc",
    nhan: "DISC · báo cáo giới hạn",
    coTaiKhoan: true,
    dung: (taiKhoan) => mauE01KetQuaDisc({ ketQua: KQ_DISC_GIA_GIOI_HAN, emailDaXacMinh: true, taiKhoan, urlQuaTang: URL_QUA_TANG_XEM_TRUOC, urlDangNhap: URL_DANG_NHAP_XEM_TRUOC }),
  },
];
