import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isPhTuDangKyEnabled } from "@/lib/flags";
import { XacNhanForm } from "./xac-nhan-form";

// Cờ đọc lúc CHẠY. Trang không mang token trong URL gửi đi (fragment), nhưng vẫn cấm lập chỉ mục/lưu đệm và không gửi Referer.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Xác nhận tài khoản gia đình | Sata Robo",
  robots: { index: false, follow: false, nocache: true, noarchive: true },
  referrer: "no-referrer",
};

export default function XacNhanTaiKhoanPage() {
  if (!isPhTuDangKyEnabled()) notFound();
  return (
    <main style={{ maxWidth: 560, margin: "0 auto", padding: "32px 16px" }}>
      <XacNhanForm />
    </main>
  );
}
