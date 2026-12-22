import type { Metadata } from "next";
import { QuenMatKhauV3 } from "@/components/public/v3/trang/xac-thuc-v3";
import { danhSachRouteV3, isParentCounterResetEnabled } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { KhungXacThuc } from "@/components/public/xac-thuc/khung-xac-thuc";
import { TranhQuenMatKhau } from "@/components/public/xac-thuc/tranh-quenmatkhau";
import { BuocProvider, ThanhBuoc } from "@/components/public/xac-thuc/buoc-xac-thuc";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = {
  title: "Quên mật khẩu",
  description: "Nhận mã xác thực qua Zalo hoặc email để đặt lại mật khẩu tài khoản Sata Robo.",
  alternates: { canonical: "https://satarobo.vn/quen-mat-khau" },
  robots: { index: false, follow: true },
};

// Giao diện CHÉP từ artifact "Forgot" (CSS: pub-design/xac-thuc.css). Thanh bước: artifact có 3 mục "Tài khoản · Xác minh · Mật khẩu mới";
// luồng thật gộp xác minh + mật khẩu mới vào một màn nên mục 2 đặt tên "Mã & mật khẩu mới", mục 3 "Hoàn tất".
// Trang đọc cờ ⇒ ISR (ADR-PS-03 §3.2): trước đây tĩnh thuần.
export const revalidate = 300;

export default function ForgotPasswordPage() {
  // 16/12/2026 — lối «Tôi đã có mã từ trung tâm» chỉ vẽ khi cờ khôi phục tại quầy BẬT (máy chủ cũng từ chối mã quầy khi cờ tắt).
  // Trang ISR 300s ⇒ bật/tắt cờ có thể trễ tối đa ~5 phút ở giao diện; cổng thật nằm ở `resetPassword`.
  const coMaTaiQuay = isParentCounterResetEnabled();
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi theo cờ; metadata giữ nguyên. Biểu mẫu là CÙNG `ResetForm` (cùng Server Action).
  if (daChuyenV3("quen-mat-khau", danhSachRouteV3())) {
    return (
      <QuenMatKhauV3>
        <BuocProvider>
          <ThanhBuoc bienThe="v3" ten="Các bước đặt lại mật khẩu" nhan={["Tài khoản", "Mã & mật khẩu mới", "Hoàn tất"]} />
          <ResetForm bienThe="v3" coMaTaiQuay={coMaTaiQuay} />
        </BuocProvider>
      </QuenMatKhauV3>
    );
  }
  return (
    <KhungXacThuc tranh={<TranhQuenMatKhau />}>
      <BuocProvider>
        <ThanhBuoc ten="Các bước đặt lại mật khẩu" nhan={["Tài khoản", "Mã & mật khẩu mới", "Hoàn tất"]} />
        <ResetForm coMaTaiQuay={coMaTaiQuay} />
      </BuocProvider>
    </KhungXacThuc>
  );
}
