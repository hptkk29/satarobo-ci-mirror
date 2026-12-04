import "server-only";

/**
 * PS-v3 — trang TÀI KHOẢN: /dang-ky (trang giải thích). KHÔNG đọc cờ / env (PS3-CO-03): cờ route đọc ở `page.tsx`.
 * Không có tự đăng ký: tài khoản phụ huynh do trung tâm cấp rồi kích hoạt ở /kich-hoat (luồng giữ nguyên, không đụng actions / auth).
 */
import { dinhNghiaTrang, dung } from "@/lib/public-site/kieu";
import { khoiDauTrang } from "../sections/chung/dau-trang/dinh-nghia";
import { khoiDangKyGiaiThich } from "../sections/tai-khoan/dang-ky-giai-thich/dinh-nghia";
import "../sections/tai-khoan/pub3-tai-khoan.css";

export const trangDangKy = dinhNghiaTrang({
  key: "dang-ky",
  route: "/dang-ky",
  zones: {
    main: [
      dung(khoiDauTrang, {
        duongDan: [{ nhan: "Trang chủ", href: "/" }, { nhan: "Đăng ký" }],
        tieuDe: "ĐĂNG KÝ PHỤ HUYNH",
        moTa: "Sata Robo chưa mở tự đăng ký trên website. Tài khoản phụ huynh được trung tâm tạo khi con vào học, ba mẹ chỉ cần kích hoạt.",
      }),
      dung(khoiDangKyGiaiThich, {
        buoc: [
          { tieuDe: "Đăng ký học thử hoặc nhờ tư vấn", moTa: "Ba mẹ để lại thông tin, tư vấn viên liên hệ và xếp lịch học thử tại trung tâm." },
          { tieuDe: "Trung tâm tạo tài khoản cho ba mẹ", moTa: "Khi con bắt đầu học, trung tâm tạo tài khoản phụ huynh bằng số điện thoại hoặc email ba mẹ đã đăng ký." },
          { tieuDe: "Ba mẹ kích hoạt tài khoản", moTa: "Vào trang kích hoạt, nhập mã xác minh gửi qua Zalo hoặc email rồi đặt mật khẩu." },
          { tieuDe: "Đăng nhập để theo dõi con", moTa: "Xem lịch học, điểm danh, nhận xét của giáo viên và tiến độ của con." },
        ],
        nhanKichHoat: "Kích hoạt tài khoản",
        hrefKichHoat: "/kich-hoat",
        nhanTuVan: "Nhờ tư vấn",
        hrefTuVan: "/lien-he",
        nhanDangNhap: "Đã có tài khoản? Đăng nhập",
        hrefDangNhap: "/login",
      }),
    ],
  },
});
