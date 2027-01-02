"use client";

import { useActionState } from "react";
import { NutXT, ThongBaoXT, TruongXT } from "@/components/public/v3/ui/xac-thuc";
import { HO_TEN_TOI_DA } from "@/lib/parents/ho-ten-dang-ky";
import { legalHref } from "@/lib/legal-pages";
import { hoanTatHoSoAction } from "./_actions";

/**
 * Khác Figma có chủ đích: gợi ý ô SĐT KHÔNG hứa «gửi lịch học, nhận xét qua Zalo» (chưa luồng gửi nào đọc `contactPhone`);
 * thêm câu đồng ý chính sách (biểu mẫu đăng ký có ô tích, đường Google thì chưa có chỗ nào) và lối ra khi chọn nhầm Google.
 */
export function HoanTatHoSoForm({ hoTen, email, dich = "/portal" }: { hoTen: string; email: string; /** Trang cổng mở sau khi xong; máy chủ lọc lại. */ dich?: string }) {
  const [ket, gui, dangGui] = useActionState(hoanTatHoSoAction, null);
  return (
    <>
      <ThongBaoXT loai="thanh-cong" role="status">
        <b>Đã đăng nhập bằng Google</b>
        <p>Con đang học tại Sata Robo thì ba mẹ thêm số điện thoại để nối với hồ sơ của con.</p>
      </ThongBaoXT>
      <h1 className="pub-xt-h1 pub-t-d2">Cài đặt hồ sơ</h1>
      <form className="pub-xt-bieu-mau" action={gui} noValidate>
        <input type="hidden" name="callbackUrl" value={dich} />
        <TruongXT id="hs-ten" name="hoTen" nhan="Họ tên phụ huynh" type="text" autoComplete="name" required maxLength={HO_TEN_TOI_DA} defaultValue={hoTen} goiY="Lấy từ tài khoản Google, ba mẹ sửa được." loi={ket?.o === "hoTen" ? ket.loi : undefined} />
        <TruongXT id="hs-email" nhan="Email" type="email" value={email} readOnly disabled goiY="Email đăng nhập Google, không đổi được ở đây." />
        <TruongXT id="hs-sdt" name="soDienThoai" nhan="Số điện thoại dùng Zalo" type="tel" inputMode="tel" autoComplete="tel" required placeholder="0905 123 456" goiY="Con đang học thì nhập số đã đăng ký với trung tâm." loi={ket?.o === "soDienThoai" ? ket.loi : undefined} />
        {ket && !ket.o && (
          <ThongBaoXT loai="loi" role="alert">
            <p>{ket.loi}</p>
          </ThongBaoXT>
        )}
        <p className="pub-xt-ghi-chu pub-t-small">
          Bấm tiếp tục là ba mẹ đồng ý với <a href={legalHref("dieu-khoan-su-dung")} target="_blank" rel="noopener noreferrer">Điều khoản sử dụng</a> và{" "}
          <a href={legalHref("chinh-sach-bao-mat")} target="_blank" rel="noopener noreferrer">Chính sách bảo mật</a> của website.
        </p>
        <NutXT type="submit" disabled={dangGui}>
          {dangGui ? "Đang lưu…" : "Tiếp tục"}
        </NutXT>
      </form>
      <p className="pub-xt-chan pub-t-body">
        <a href={dich}>Để sau</a>
      </p>
      <p className="pub-xt-chan pub-t-body">
        Chọn nhầm tài khoản Google?{" "}
        {/* Route handler GET: thẻ <a> thường — next/link sẽ prefetch và tự đăng xuất. */}
        <a href="/dang-xuat">Đăng xuất</a>
      </p>
    </>
  );
}
