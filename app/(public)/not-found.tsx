import { Khoi404 } from "@/components/not-found/khoi-404";
import { Khoi404V3 } from "@/components/public/v3/trang/khong-tim-thay-v3";
import { isPublicV3KhungEnabled } from "@/lib/flags";

export const metadata = { title: "Không tìm thấy trang" };

// 404 của `notFound()` bắn từ trang public: render BÊN TRONG layout nhóm (thanh trên + chân trang +
// `<main>` đã có) nên chỉ cần thân trang. URL không khớp route nào thì dùng `app/not-found.tsx`.
//
// ⛔ KHÔNG đọc API động của request ở đây (xem lưới [NF404-W] trong lib/routing/dich-den-404.test.ts).
export default function NotFoundPublic() {
  // Layout nhóm đã dựng khung theo cùng cờ (process.env, không phải API động): khung V3 ⇒ thân 404 V3 cho khớp header/footer V3.
  return isPublicV3KhungEnabled() ? <Khoi404V3 /> : <Khoi404 />;
}
