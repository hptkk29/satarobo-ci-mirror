import { Header } from "@/components/public/header";
import { SiteFooter } from "@/components/sections/site-footer";
import { FloatingCta } from "@/components/public/floating-cta";
import { CookieConsent } from "@/components/public/cookie-consent";
import { PubRoot } from "@/components/public/pub-root";
import { Khoi404 } from "@/components/not-found/khoi-404";
import { ChiHienOHostCongKhai } from "@/components/not-found/host-cong-khai";
import { isDiscEnabled, isPublicV3KhungEnabled, isSucKhoeEnabled, isTuSachEnabled, routeV3DuocGoiTen } from "@/lib/flags";
import { duLieuChatbot } from "@/lib/chatbot/loi-dan";
// PS-v3: khung V3 bật ⇒ 404 dựng y như layout nhóm (public) với khung V3 (header/footer V3 + token + thân 404 V3), không nạp fx.js.
import { DauTrangV3 } from "@/components/public/v3/khung/dau-trang";
import { ChanTrangV3 } from "@/components/public/v3/khung/chan-trang";
import { Khoi404V3 } from "@/components/public/v3/trang/khong-tim-thay-v3";
import "@/app/(public)/pub-design/pub3-token.css";

export const metadata = { title: "Không tìm thấy trang" };

// Trang 404 toàn site theo artifact "Sata Robo — Website mới" — dùng cho URL KHÔNG khớp route nào
// (không có layout nhóm nên tự bọc `<PubRoot>` + thanh trên + chân trang). Khi `notFound()` bắn từ một
// trang public thì `app/(public)/not-found.tsx` lo (layout nhóm đã có khung). Link "về trang chính" tuỳ
// theo subdomain đang truy cập — chọn ở TRÌNH DUYỆT; ở admin / giáo viên / cổng PH khung tiếp thị ẩn đi.
//
// ⛔ KHÔNG import `next/headers` / `cookies()` ở đây [lỗi 500 slug lạ, 30/10/2026]: trang này được render
// trong ngữ cảnh TĨNH khi `notFound()` bắn từ route ISR (`/tin-tuc/<x>`, `/tuyen-dung/<x>`, `/vinh-danh/<x>`),
// và một API động ở đó làm cả route lỗi "Page changed from static to dynamic at runtime" ⇒ 500.
// Lưới: lib/routing/dich-den-404.test.ts ([NF404-W1]).
export default function NotFound() {
  const discEnabled = isDiscEnabled();
  // Cờ hai cổng thông tin cũng phải đi cùng: trước 10/11/2026 trang 404 truyền thiếu ⇒ «Tủ sách» / «Sức khỏe» không có trong menu ở trang này.
  const congThongTin = { tuSach: isTuSachEnabled(), sucKhoe: isSucKhoeEnabled() };
  // Cùng cờ thương mại với `app/(public)/layout.tsx` (thiếu ⇒ trang 404 mất lối vào khoá online / giỏ mà không gì báo). Đọc process.env, không API động.
  const thuongMai = { khoaOnline: routeV3DuocGoiTen("khoa-online"), gioHang: routeV3DuocGoiTen("gio-hang") };
  // Cờ khung V3 đọc từ process.env (KHÔNG phải API động của request) — giữ được ngữ cảnh tĩnh [NF404-W]. Cùng cờ với `app/(public)/layout.tsx`.
  const khungV3 = isPublicV3KhungEnabled();
  // MỘT cây duy nhất, chọn V3/V2 theo từng chỗ: Header/FloatingCta/chatbot chỉ xuất hiện một lần trong tệp (lưới DISC-QA-WIRE-02, chatbot day-noi).
  // Khung V3: không nạp fx.js (như layout nhóm public, PS-OD-01). Khung tiếp thị vẫn bọc ChiHienOHostCongKhai (admin/GV/PH không thấy).
  return (
    <PubRoot fx={!khungV3}>
      <ChiHienOHostCongKhai>
        {khungV3 ? (
          <DauTrangV3 discEnabled={discEnabled} congThongTin={congThongTin} nhuongQuyen={routeV3DuocGoiTen("nhuong-quyen")} thuongMai={thuongMai} />
        ) : (
          <Header discEnabled={discEnabled} congThongTin={congThongTin} />
        )}
      </ChiHienOHostCongKhai>
      <main id="noi-dung" style={{ flex: "1 1 auto" }}>
        {khungV3 ? <Khoi404V3 /> : <Khoi404 />}
      </main>
      <ChiHienOHostCongKhai>
        {khungV3 ? <ChanTrangV3 discEnabled={discEnabled} congThongTin={congThongTin} thuongMai={thuongMai} /> : <SiteFooter />}
        <FloatingCta discEnabled={discEnabled} congThongTin={congThongTin} chatbot={duLieuChatbot()} />
      </ChiHienOHostCongKhai>
      <CookieConsent />
    </PubRoot>
  );
}
