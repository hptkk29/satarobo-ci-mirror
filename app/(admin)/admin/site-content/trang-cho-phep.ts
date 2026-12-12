import { khoaMucCuaTrang } from "@/lib/public-site/noi-dung-trang";

/**
 * Danh sách DUY NHẤT các trang + ô mà màn `/site-content` (cửa ghi thô `saveSiteContentAction`) được sửa.
 * Màn hiển thị VÀ Server Action cùng đọc đây ⇒ action từ chối mọi `pageKey`/`contentKey` ngoài danh sách.
 *
 * Vì sao là ALLOWLIST (11/12/2026, chỉ thị Owner «Hoàn tất News Agent-CEO», mục 6): trước đó action nhận MỌI pageKey
 * nên người có `site-content:edit` gọi thẳng action với `pub-hero` / `pub-anh*` / `kiem-toan-anh-nghi` là ghi được
 * bản ĐANG CHẠY của hero / ảnh public, đi vòng luồng nháp → xem trước → xuất bản (và kiểm ảnh nghi) của các màn riêng.
 * Trang có luồng riêng KHÔNG được thêm vào đây.
 */
export const FIELDS = [
  { key: "hero-image-url", label: "URL ảnh hero", type: "avatar" as const },
  { key: "hero-title", label: "Tiêu đề hero", type: "text" as const },
  { key: "hero-subtitle", label: "Phụ đề hero", type: "textarea" as const },
];

// Trang hợp tác CHƯA công khai (PS-v3 B1, Owner 01/12): nội dung chính thức là JSON theo từng mục, kiểm bằng schema Zod khi lưu (`lib/public-site/noi-dung-trang.ts`).
const NHAN_MUC_JSON: Record<string, string> = {
  hero: "Đầu trang (nhãn, tiêu đề, câu dẫn, hai nút)",
  "thong-ke": "Dải số liệu nổi bật",
  "co-hoi": "Cơ hội đầu tư (lý do + nguồn)",
  phi: "Bảng chính sách phí theo gói",
  "so-lieu-tinh": "Bảng số liệu theo tỉnh/thành",
  "lo-trinh": "Lộ trình từ ký đến khai trương",
  "dang-ky": "Khối nhận hồ sơ hợp tác (chữ giới thiệu)",
  "ho-so-co-so": "Hồ sơ cơ sở (nhãn – giá trị)",
  "chi-so": "Bảng chỉ số quyết định",
  "trao-doi": "Trao đổi với Sata Robo (lời mời + nút)",
  "cau-hinh": 'Cấu hình bản đồ: {"coSo":[{"ma":"CS1","truyVan":"211 Nguyễn Hữu Thọ, Hòa Cường, Đà Nẵng","zoom":16}]} — bỏ trống = tự lấy địa chỉ cơ sở; "an":true ẩn bản đồ một cơ sở; "tat":true tắt cả trang',
};
const truongJson = (pageKey: "nha-dau-tu" | "lien-he-ban-do") =>
  khoaMucCuaTrang(pageKey).map((key) => ({ key, label: NHAN_MUC_JSON[key] ?? key, type: "json" as const }));

// 10 page slugs hỗ trợ override hero image + title + subtitle.
// Dùng existing SitePageContent key-value pattern (pageKey, contentKey, contentValue).
export const PAGES = [
  { pageKey: "home", label: "Trang chủ" },
  { pageKey: "khoa-hoc", label: "Khoá học (overview)" },
  { pageKey: "khoa-hoc/laptrinhrobot", label: "Lập trình Robot (Sata1-8)" },
  { pageKey: "khoa-hoc/luyenthirobosim", label: "Luyện thi RoboSim" },
  { pageKey: "ve-chung-toi", label: "Về chúng tôi" },
  { pageKey: "tuyen-dung", label: "Tuyển dụng" },
  { pageKey: "lien-he", label: "Liên hệ" },
  { pageKey: "lien-he-ban-do", label: "Liên hệ — Bản đồ Google Maps", fields: truongJson("lien-he-ban-do") },
  { pageKey: "hoc-cu", label: "Học cụ" },
  // `nhuong-quyen` KHÔNG còn ở đây (Owner 10/12/2026): sửa bằng form ở `/site-content/nhuong-quyen`, chỉ lên trang khi SUPER_ADMIN duyệt.
  { pageKey: "nha-dau-tu", label: "Nhà đầu tư (chưa công khai)", fields: truongJson("nha-dau-tu") },
];

/** Ô (`contentKey`) của một trang trong danh sách; `null` = trang KHÔNG được sửa ở màn này. */
export function oCuaTrang(pageKey: string): readonly string[] | null {
  const t = PAGES.find((p) => p.pageKey === pageKey);
  if (!t) return null;
  return ("fields" in t && t.fields ? t.fields : FIELDS).map((f) => f.key);
}
