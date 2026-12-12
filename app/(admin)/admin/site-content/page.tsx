import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { checkAnyPermission } from "@/lib/auth/check-permission";
import { PAGE_GATES } from "@/lib/auth/page-gates";
import { SiteContentClient } from "./client";
import Link from "next/link";
import { PageHelp } from "@/components/admin/ui/page-help";
import { FIELDS, PAGES } from "./trang-cho-phep";

export const metadata = { title: "Hình ảnh & nội dung trang | Admin" };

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
        href="/site-content/hero"
        className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-sm text-foreground hover:bg-muted"
      >
        <span>
          <b className="text-primary">Hero trang chủ</b> — chữ, nút, thứ tự ảnh, chú thích và điểm lấy nét của khối ảnh lớn đầu trang chủ (nháp → xem trước → xuất bản). Bấm để mở.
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
