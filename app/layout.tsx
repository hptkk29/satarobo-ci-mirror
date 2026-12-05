import type { Metadata } from "next";
import { Be_Vietnam_Pro, Bitter } from "next/font/google";
import "./globals.css";
import { MetaPixel } from "@/components/public/meta-pixel";
import { GA4 } from "@/components/public/ga4";
import { Toaster } from "@/components/ui/sonner";
import { BfcacheReloadFix } from "@/components/public/bfcache-reload-fix";
import { ANH_CHIA_SE_MAC_DINH } from "@/lib/seo/anh-chia-se";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-sans",
  subsets: ["vietnamese", "latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

// Font tiêu đề của design system "Sata Robo" (Bitter 700/800) — cổng phụ huynh + trang
// công khai thiết kế lại dùng qua class `font-display`. Chỉ nạp 2 độ đậm đang dùng.
const bitter = Bitter({
  variable: "--font-display",
  subsets: ["vietnamese", "latin"],
  weight: ["700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://satarobo.vn"),
  title: {
    default: "Sata Robo – Trung tâm đào tạo STEM – Lập trình Robotics & AI",
    template: "%s | Sata Robo",
  },
  description:
    "Sata Robo cung cấp các khóa học Lập trình Robot, Luyện thi RoboSim và giải pháp STEM toàn diện cho học sinh lớp 1-8 tại Đà Nẵng.",
  // Trang không tự khai `openGraph` thừa hưởng khối này ⇒ phải có ảnh (Owner 04/12, VI.4 — trước đây /nhuong-quyen, /nha-dau-tu… không có og:image).
  openGraph: {
    siteName: "Sata Robo",
    locale: "vi_VN",
    type: "website",
    images: [ANH_CHIA_SE_MAC_DINH],
  },
  twitter: {
    card: "summary_large_image",
    site: "@satarobo",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${beVietnamPro.variable} ${bitter.variable} h-full antialiased`}
    >
      <body
        className="min-h-full flex flex-col font-sans"
        suppressHydrationWarning
      >
        {children}
        <MetaPixel />
        <GA4 />
        {/* MỘT Toaster DUY NHẤT cho cả 4 site. Sonner vẽ MỌI toast (không mang `toasterId`)
            ở MỌI <Toaster> đang gắn — admin + site GV từng gắn thêm bản riêng ⇒ mỗi toast
            hiện ĐÔI (26/09/2026). Portal / public / auth / e-learning dựa vào bản này nên nó
            phải ở đây. `closeButton` kế thừa từ bản của site GV (giáo viên tắt toast trên
            điện thoại). Lưới: components/ui/toaster-duy-nhat.test.ts. */}
        <Toaster position="top-right" richColors closeButton />
        <BfcacheReloadFix />
      </body>
    </html>
  );
}
