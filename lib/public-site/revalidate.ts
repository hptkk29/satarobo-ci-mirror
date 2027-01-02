import "server-only";

/**
 * PS-v3 — một chỗ liệt kê đường dẫn public phải làm mới khi bài tin đổi (ADR-PS-02 §1 dòng 12: repo làm mới theo đường dẫn).
 *
 * CHƯA ai gọi: action ở `app/(admin)/admin/news/_actions.ts` giữ nguyên. Hàm này chỉ lo phía PUBLIC; đường dẫn của admin
 * (`/news`…) vẫn do action tự làm mới.
 */
import { revalidatePath } from "next/cache";

export type BaiTinDaDoi = {
  /** Slug sau thay đổi. */
  readonly slug?: string | null;
  /** Slug trước thay đổi — đổi slug thì trang ở đường cũ cũng phải làm mới. */
  readonly slugCu?: string | null;
};

/** Danh sách tin, sơ đồ site, và trang chi tiết của slug mới lẫn cũ. Slug rỗng thì bỏ (không sinh `/tin-tuc/`). */
export function duongDanTinTuc({ slug, slugCu }: BaiTinDaDoi): string[] {
  const chiTiet = [slug, slugCu].flatMap((s) => (s?.trim() ? [`/tin-tuc/${s.trim()}`] : []));
  return [...new Set(["/tin-tuc", "/sitemap.xml", ...chiTiet])];
}

/** Gọi trong Server Action / Route Handler, SAU khi ghi thành công. */
export function lamMoiTinTuc(bai: BaiTinDaDoi): void {
  for (const duong of duongDanTinTuc(bai)) revalidatePath(duong);
}
