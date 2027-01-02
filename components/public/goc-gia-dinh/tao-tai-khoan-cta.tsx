"use client";

import Link from "next/link";
import { useMocAnLoiMoi } from "@/components/public/suc-khoe/an-loi-moi";
import { DUONG_DAN_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { DUONG_TAO_TAI_KHOAN_GIA_DINH } from "@/lib/parents/cap-tai-khoan-thong-bao";
import { MoiTaiKhoan } from "./nhan-bang-tai-khoan";
import { useTaiKhoanTrang } from "./tai-khoan-context";
import { LOP_GGD2 } from "./v2/phong";
import { useKhachChuaDangNhapGocGiaDinh, useTrangGocGiaDinhV2 } from "./tin-hieu-v2";
import "@/app/(public)/pub-design/goc-gia-dinh-phieu.css";
import "@/app/(public)/pub-design/ggd2-phieu.css";

/** Bài DISC chỉ nằm trong tab ⇒ đăng nhập xong về đúng trang làm bài: trang tự dựng lại kết quả và mời lưu vào Sổ gia đình (quà cũng nhận ở đó). */
const DICH_DISC = "/disc/bat-dau";

/**
 * LỜI MỜI TÀI KHOẢN DUY NHẤT của một màn kết quả DISC / Sức khỏe / Tủ sách (Owner 27/12/2026): mỗi màn đặt component này đúng một lần.
 * Máy chủ cho biết trạng thái tài khoản (`CungCapTaiKhoan`) ⇒ khách thấy `MoiTaiKhoan` (Google / email), người đang đăng nhập không thấy gì.
 * Mốc ẩn lời mời 24 giờ (OD-06) ẩn cả khối này, TRỪ DISC: ở đó đăng nhập là bước kế tiếp của bài (Owner 29/12/2026), không phải lời mời quà.
 *
 * Không có trạng thái đó (đọc phiên lỗi, ngoài khu bọc) ⇒ thẻ cũ của FA2 W1 dưới đây.
 * Hiện CHỈ KHI: trang đang ở khu Góc gia đình V2 (cờ bật) ∧ khách CHƯA đăng nhập (hai tín hiệu do layout máy chủ phát). Thiếu một ⇒ không vẽ gì.
 * Liên kết KHÔNG mang SĐT/email/kết quả nào trên URL — phụ huynh gõ lại SĐT và email ở trang tạo tài khoản (giới hạn đã được chấp thuận).
 */
export function TaoTaiKhoanCta({ nguon, coQua }: { nguon: NguonQua; /** Bộ quà này đang mời hoặc đã nhận ⇒ đăng nhập xong về trang quà của bộ; không thì về trang tổng (trang quà lúc đó 404). DISC: luôn về màn kết quả. */ coQua: boolean }) {
  const taiKhoan = useTaiKhoanTrang();
  const an = useMocAnLoiMoi() === true && nguon !== "disc";
  const v2 = useTrangGocGiaDinhV2();
  const khach = useKhachChuaDangNhapGocGiaDinh();
  if (an || taiKhoan?.kieu === "phu-huynh") return null;
  if (taiKhoan?.kieu === "khach") {
    return (
      <section className={`wrap ggd-p ${LOP_GGD2}`}>
        <MoiTaiKhoan nguon={nguon} khach={taiKhoan} dich={nguon === "disc" ? DICH_DISC : coQua ? DUONG_DAN_QUA(nguon) : "/goc-gia-dinh"} />
      </section>
    );
  }
  if (!v2 || !khach) return null;
  return (
    <aside data-testid="tao-tk-cta" className="mx-auto my-6 w-full max-w-xl rounded-lg border p-4 text-center">
      <p className="font-semibold">Lưu quà và hồ sơ của cả nhà</p>
      <p className="mt-1 text-sm text-muted-foreground break-words">Tạo tài khoản gia đình bằng số điện thoại và email để mở lại kho quà bất cứ lúc nào.</p>
      <Link href={DUONG_TAO_TAI_KHOAN_GIA_DINH} className="mt-3 inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
        Tạo tài khoản gia đình
      </Link>
    </aside>
  );
}
