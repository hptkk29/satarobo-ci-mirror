// lib/news/slug.ts — slug bài tin tức. THUẦN.
export const NEWS_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const NEWS_SLUG_MAX = 120;

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, NEWS_SLUG_MAX)
    .replace(/-+$/g, "");
}

/** Slug dựng từ tiêu đề; tiêu đề toàn ký hiệu (không ra chữ nào) ⇒ KHÔNG BAO GIỜ trả chuỗi rỗng. */
export function slugTuTieuDe(title: string, nhanDuPhong: () => string): string {
  const s = slugify(title);
  return s.length > 0 ? s : `bai-viet-${nhanDuPhong()}`;
}

/** Chọn slug chưa dùng: `base`, `base-2`, `base-3`… (`taken` = tập slug đã có). */
export function chonSlugChuaDung(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  for (let i = 2; i < 10_000; i++) {
    const suffix = `-${i}`;
    const cand = `${base.slice(0, NEWS_SLUG_MAX - suffix.length)}${suffix}`;
    if (!taken.has(cand)) return cand;
  }
  return `${base.slice(0, 100)}-${Date.now().toString(36)}`;
}
