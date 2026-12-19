import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { checkAnyPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { SiteContentClient } from "./client";
import Link from "next/link";
import { PageHelp } from "@/components/admin/ui/page-help";
import { khoaMucCuaTrang } from "@/lib/public-site/noi-dung-trang";

export const metadata = { title: "Hình ảnh & nội dung trang | Admin" };

// 10 page slugs hỗ trợ override hero image + title + subtitle.
// Dùng existing SitePageContent key-value pattern (pageKey, contentKey, contentValue).
const FIELDS = [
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
const PAGES = [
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

export default async function SiteContentPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await checkAnyPermission(PAGE_GATES["/site-content"]))) {
    redirect("/dashboard");
  }

  // Load tất cả site content cho 10 pages.
  // SitePageContent là model global (∉ SCOPED_MODELS) → sdb pass-through.
  const actor = await resolveActor(session.user.id);
  const allContent = await scopedDb(actor).sitePageContent.findMany({
    where: { pageKey: { in: PAGES.map((p) => p.pageKey) } },
  });

  // Build map: pageKey → { contentKey: contentValue }
  const contentMap: Record<string, Record<string, string>> = {};
  for (const page of PAGES) {
    contentMap[page.pageKey] = {};
  }
  for (const row of allContent) {
    if (contentMap[row.pageKey]) {
      contentMap[row.pageKey][row.contentKey] = row.contentValue;
    }
  }

  return (
    <div className="max-w-5xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">
          Hình ảnh & nội dung trang
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Ảnh bìa và tiêu đề của các trang công khai
        </p>
      </div>

      <Link
        href="/site-content/anh-public"
        className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-primary bg-primary-soft p-4 text-sm text-foreground hover:bg-muted"
      >
        <span>
          <b className="text-primary">Ảnh giao diện public (mới)</b> — thay ảnh chụp lớp học, học viên, linh vật… trên website. Bấm để mở.
        </span>
        <span aria-hidden="true">→</span>
      </Link>

      <Link
        href="/site-content/nhuong-quyen"
        className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-sm text-foreground hover:bg-muted"
      >
        <span>
          <b className="text-primary">Trang nhượng quyền</b> — sửa nội dung và số liệu bằng form (nháp → Quản trị tối cao duyệt → lên trang). Bấm để mở.
        </span>
        <span aria-hidden="true">→</span>
      </Link>

      <PageHelp>
        <p>
          Override hero image + title + subtitle cho từng public page. Để trống
          ô = fallback về Unsplash mặc định (
          <code className="text-xs">lib/page-images.ts</code>).
        </p>
      </PageHelp>

      <SiteContentClient
        pages={PAGES}
        fields={FIELDS}
        initialContent={contentMap}
      />
    </div>
  );
}
