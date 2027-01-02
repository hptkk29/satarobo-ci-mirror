import { Header } from "@/components/public/header";
import { SiteFooter } from "@/components/sections/site-footer";
import { FloatingCta } from "@/components/public/floating-cta";
import { PopupHocThu11 } from "@/components/public/popup-hoc-thu-1-1";
import { CookieConsent } from "@/components/public/cookie-consent";
import { AttributionCapture } from "@/components/public/attribution-capture";
import { PubRoot } from "@/components/public/pub-root";
// Cờ đọc ở SERVER rồi truyền xuống bằng prop — client không tự đoán cờ.
import { isDiscEnabled, isDauTuEnabled, isGocGiaDinhV2Enabled, isPublicV3KhungEnabled, isSucKhoeEnabled, isTuSachEnabled, routeV3DuocGoiTen } from "@/lib/flags";
// PS-v3 KHUNG (ADR-PS-03 §4.7): cờ khung V3, đọc LÚC CHẠY, ĐÚNG MỘT lần ở tệp này; mọi trang dưới layout phải là ISR (`revalidate`) — lưới [PS3-CO-04].
import { DauTrangV3 } from "@/components/public/v3/khung/dau-trang";
import { ChanTrangV3 } from "@/components/public/v3/khung/chan-trang";
import "@/app/(public)/pub-design/pub3-token.css";
import { AnLoiMoiSom } from "@/components/public/suc-khoe/an-loi-moi-som";
import { duLieuChatbot } from "@/lib/chatbot/loi-dan";

// Giao diện public mới (artifact "Sata Robo — Website mới", 02/11/2026): mọi trang trong nhóm
// này nằm trong `<PubRoot>` (class `.sr-pub`, chủ đề sáng/tối, ba font next/font). Token và
// class CHỈ có hiệu lực bên trong `.sr-pub` — xem docs/public-redesign/NEN-PUBLIC.md.
// - FloatingCta: cụm nút nổi (≥861px) + thanh đáy điện thoại (≤860px).
// - PopupHocThu11 (popup mời đặt buổi học thử 1-1 miễn phí) tự tắt trên /lien-he và ngoài
//   cửa sổ chương trình trong @/lib/uu-dai.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const khungV3 = isPublicV3KhungEnabled();
  const coCongThongTin = { tuSach: isTuSachEnabled(), sucKhoe: isSucKhoeEnabled() };
  // Lối vào khoá online / giỏ hàng trong khung V3: route phải được GỌI ĐÚNG TÊN trong danh sách V3 (`*` không bật — giỏ chạm đường tiền).
  // Không dùng hàm đọc nguyên danh sách route (chỉ page.tsx được gọi, lưới [PS3-CO-02c]); đọc env lúc chạy, không API động ⇒ trang ISR giữ nguyên.
  const coThuongMai = { khoaOnline: routeV3DuocGoiTen("khoa-online"), gioHang: routeV3DuocGoiTen("gio-hang") };
  return (
    // Khung V3 ⇒ không nạp fx.js (viền/ánh cam khi rê chuột, tilt, xáo chữ… của V2 — PS-OD-01).
    <PubRoot fx={!khungV3}>
      {/* PHẢI đứng trước header: máy vừa gặp cảnh báo sức khỏe không được thấy nút mời học nào, kể cả trước khi JS chạy. */}
      {isGocGiaDinhV2Enabled() && isSucKhoeEnabled() ? <AnLoiMoiSom /> : null}
      {/* Giữ nguồn khách (?ref= affiliate + UTM) qua các lần chuyển trang — form
          đăng ký ở trang bất kỳ mới gửi kèm được. */}
      <AttributionCapture />
      {khungV3 ? <DauTrangV3 discEnabled={isDiscEnabled()} congThongTin={coCongThongTin} nhuongQuyen={routeV3DuocGoiTen("nhuong-quyen")} dauTu={isDauTuEnabled()} thuongMai={coThuongMai} /> : <Header discEnabled={isDiscEnabled()} congThongTin={{ tuSach: isTuSachEnabled(), sucKhoe: isSucKhoeEnabled() }} />}
      <main style={{ flex: "1 1 auto" }}>{children}</main>
      {khungV3 ? <ChanTrangV3 discEnabled={isDiscEnabled()} congThongTin={coCongThongTin} dauTu={isDauTuEnabled()} thuongMai={coThuongMai} /> : <SiteFooter />}
      <FloatingCta discEnabled={isDiscEnabled()} congThongTin={{ tuSach: isTuSachEnabled(), sucKhoe: isSucKhoeEnabled() }} chatbot={duLieuChatbot()} />
      <PopupHocThu11 />
      <CookieConsent />
    </PubRoot>
  );
}
