import type { Metadata } from "next";
import { DangNhapV3 } from "@/components/public/v3/trang/xac-thuc-v3";
import { danhSachRouteV3, isPhTuDangKyEnabled } from "@/lib/flags";
import { daChuyenV3 } from "@/lib/public-site/cutover";
import { KhungXacThuc } from "@/components/public/xac-thuc/khung-xac-thuc";
import { TranhDangNhap } from "@/components/public/xac-thuc/tranh-dangnhap";
import { KhoiGoogle } from "@/components/public/v3/ui/khoi-google";
import { layNutGoogle } from "@/lib/auth/khoi-google-trang";
import { chuTheoMaLoi, LOI_GOOGLE } from "@/lib/auth/loi-dang-nhap";
import { dichSauDangNhap } from "@/lib/auth/dich-sau-dang-nhap";
import { CheDoCoBan } from "./che-do-co-ban";
import { LoginForm } from "./login-form";
import { VeTrangQua } from "./ve-trang-qua";

// Trang đăng nhập không lập chỉ mục (artifact: robots noindex, follow).
export const metadata: Metadata = {
  title: "Đăng nhập",
  description: "Đăng nhập tài khoản Sata Robo để xem lịch học, tiến độ và học phí của con.",
  alternates: { canonical: "https://satarobo.vn/login" },
  robots: { index: false, follow: true },
};

// Giao diện CHÉP từ artifact "Login" (CSS: app/(public)/pub-design/xac-thuc.css). Tiêu đề nằm ở server để lưới [BC-03] / smoke
// thấy heading ngay cả khi biểu mẫu chưa hydrate. Biểu mẫu (client) giữ nguyên luồng Auth.js signIn.
//
// ⚠️ Biểu mẫu PHẢI nằm trong HTML do server dựng. KHÔNG bọc `<Suspense>` + `useSearchParams()` trở lại: trang dựng tĩnh khi đó
// chỉ chứa khung rỗng, và máy không chạy được JavaScript thấy một khoảng trắng (sự cố iPhone 29/11/2026).
// Đọc `searchParams` ở đây làm trang dựng theo từng request.
export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const callbackUrl = dichSauDangNhap(q.callbackUrl);
  const reason = typeof q.reason === "string" ? q.reason : null;
  const google = await layNutGoogle(); // cờ TẮT ⇒ null
  // Auth.js báo lỗi OAuth bằng `?error=<loại>` (huỷ ở Google, hết hạn state…) ⇒ một câu chung.
  const googleHong = google !== null && typeof q.error === "string" && q.error !== "CredentialsSignin";
  const loiBanDau = chuTheoMaLoi(q.loi) || (googleHong ? LOI_GOOGLE : "");
  const callbackGoc = typeof q.callbackUrl === "string" ? q.callbackUrl : null;
  // HF6 W4 (THAP-5) — cờ PH tự đăng ký chỉ quyết link «Kích hoạt tài khoản» có mang `callbackUrl` không; cờ TẮT ⇒ biểu mẫu y hệt cũ.
  const mangDich = isPhTuDangKyEnabled();
  // PS-v3 (ADR-PS-03): đúng MỘT lời gọi theo cờ; biểu mẫu là CÙNG `LoginForm`, cũng nằm trong HTML do server dựng (không Suspense).
  if (daChuyenV3("dang-nhap", danhSachRouteV3())) {
    return (
      <DangNhapV3>
        {googleHong && <VeTrangQua />}
        {/* Lời nhắn khi JavaScript không khởi động (như V2) — bản V3: hộp cảnh báo V3; biểu mẫu V3 vẫn POST thuần tới /api/dang-nhap. */}
        <CheDoCoBan v3 />
        {google && <KhoiGoogle nut={google} nhan="Tiếp tục với Google" ngan="hoặc dùng số điện thoại" dich={callbackUrl} />}
        <LoginForm bienThe="v3" callbackUrl={callbackUrl} reason={reason} loiBanDau={loiBanDau} callbackGoc={callbackGoc} mangDichSangKichHoat={mangDich} />
      </DangNhapV3>
    );
  }
  return (
    <KhungXacThuc tranh={<TranhDangNhap />}>
      {googleHong && <VeTrangQua />}
      <span className="tag">Đăng nhập</span>
      <h1 id="login-title" style={{ marginTop: "12px" }}>
        Chào mừng <span className="grad">trở lại!</span>
      </h1>
      <p style={{ margin: "6px 0 18px", color: "var(--muted)" }}>Đăng nhập để xem lịch học, bài tập và tiến độ của con.</p>
      <CheDoCoBan />
      <LoginForm callbackUrl={callbackUrl} reason={reason} loiBanDau={loiBanDau} callbackGoc={callbackGoc} mangDichSangKichHoat={mangDich} />
    </KhungXacThuc>
  );
}
