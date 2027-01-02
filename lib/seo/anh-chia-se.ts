import type { Metadata } from "next";

/**
 * Ảnh CHIA SẺ mặc định (og:image) của trang công khai — Owner 04/12/2026 «Media & Content Audit».
 *
 * Đo TEST + PROD 04/12: trang chủ trỏ `/images/og/homepage.jpg` ⇒ **404** (tệp chưa từng có trong repo), `/lien-he` và `/tuyen-dung`
 * dùng ảnh stock Unsplash (`lib/page-images.ts`) ⇒ chia sẻ link lên Facebook/Zalo hiện ảnh KHÔNG phải của Sata Robo.
 * Thay bằng logo thương hiệu có thật trong repo (644×380).
 *
 * Owner 05/12 «Security Closure» mục D — chuẩn hoá 1200×630 (khung Facebook/Zalo/LinkedIn khuyến nghị): logo GIỮ NGUYÊN 644×380
 * (KHÔNG phóng to — repo không có logo vector/độ phân giải cao hơn), đặt giữa nền trắng trùng nền logo. Đề xuất KỸ THUẬT, chờ Owner
 * duyệt thương hiệu; có ảnh chia sẻ được duyệt thì thay tệp `public/brand/anh-chia-se-1200x630.jpg` (giữ 1200×630).
 * URL tuyệt đối về satarobo.vn (metadataBase cũng trỏ PROD, kể cả trên TEST) ⇒ tệp mới chỉ hiện khi chia sẻ sau bản phát hành PROD.
 */
export const ANH_CHIA_SE_MAC_DINH = {
  url: "https://satarobo.vn/brand/anh-chia-se-1200x630.jpg",
  width: 1200,
  height: 630,
  alt: "Sata Robo — Trung tâm đào tạo STEM, Lập trình Robotics & AI tại Đà Nẵng",
} as const;

type OpenGraph = NonNullable<Metadata["openGraph"]>;

/**
 * og:image mặc định cho MỌI trang công khai (Owner 04/12/2026 «Chốt nghiệm thu Media Studio & D2», VI.4).
 *
 * Next GỘP NÔNG metadata (tài liệu kèm gói: generate-metadata.md «Merging»): trang nào khai `openGraph` là THAY CẢ khối `openGraph` của layout
 * ⇒ mất ảnh. Đo TEST 1840ddda7: 27/30 route không có og:image. Bọc `openGraph` của trang bằng hàm này: trang ĐÃ tự khai `images`
 * (ảnh bìa bài viết, ảnh riêng của trang — tức cấu hình riêng theo trang) giữ nguyên; trang chưa khai ⇒ thêm ảnh mặc định.
 */
export function voiAnhChiaSe(og: OpenGraph): OpenGraph {
  if (og.images !== undefined && og.images !== null) return og;
  return { ...og, images: [ANH_CHIA_SE_MAC_DINH] };
}
