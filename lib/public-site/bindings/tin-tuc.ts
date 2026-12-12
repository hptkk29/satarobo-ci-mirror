import "server-only";

/**
 * PS-v3 — binding miền TIN TỨC. Dữ liệu THẬT như V2: `News` đã đăng (`lib/db` — trang public được đọc, WEB-02). Tự bắt lỗi nguồn: lỗi DB ⇒ danh sách rỗng.
 * Bảng đối chiếu `ROUTES.tsv` ↔ binding: `db.news` (danh sách: nổi bật trước, mới trước; chi tiết: bài + liên quan + trước/sau) ✔ · `calcReadingTime` ✔ ·
 * `tachMucLuc` ✔ · `lib/seo/jsonld` (ở page.tsx) ✔ · `lib/locations` (liên kết mạng xã hội, ở binding `lien-he`) ✔.
 * Danh sách đọc TOÀN BỘ bài đã đăng, y như V2 (V2 không giới hạn và cho xem đủ bằng «Xem thêm» lặp lại; V3 «Xem thêm» mở hết một lần). Tab chuyên mục tối đa `SO_CHUYEN_MUC_TOI_DA`.
 */
import { db } from "@/lib/db";
import { SELECT_BAI_DANH_SACH, sangTinTucItem } from "@/lib/tin-tuc/du-lieu";
import { calcReadingTime } from "@/lib/blog-utils";
import { chuyenMucCoBai, dinhDangNgay, duongDanTag, tachMucLuc, type TinTucItem } from "@/lib/tin-tuc/thuan";
import { SO_CHUYEN_MUC_TOI_DA, baiTinTucDto, chiTietTinTucDto, danhSachTinTucDto, type BaiTinTucDto, type ChiTietTinTucDto, type DanhSachTinTucDto } from "./tin-tuc-dto";

const BASE_URL = "https://satarobo.vn";
const khoaChuyenMuc = (c: string | null) => c?.trim().toLocaleLowerCase("vi") ?? null;

/** Một bài → DTO; `tab` = khoá chuyên mục của các tab đang có (để gắn chỉ số cho bộ lọc CSS). */
export function sangBaiDto(p: TinTucItem, tab: string[]): BaiTinTucDto {
  const k = khoaChuyenMuc(p.category);
  return baiTinTucDto.parse({
    slug: p.slug,
    tieuDe: p.title,
    tomTat: p.excerpt,
    anhBia: p.coverImage,
    chuyenMuc: p.category?.trim() || null,
    chiSoChuyenMuc: k ? tab.indexOf(k) : -1,
    phutDoc: p.phutDoc,
    ngay: p.ngay,
  });
}

export async function docDanhSachTinTuc(): Promise<DanhSachTinTucDto> {
  let rows: Awaited<ReturnType<typeof truyVanDanhSach>> = [];
  try {
    rows = await truyVanDanhSach();
  } catch {
    // lỗi nguồn ⇒ danh sách rỗng (binding không ném: DungTrang ném cả trang nếu loader ném)
  }
  const bai = rows.map(sangTinTucItem);
  const cm = chuyenMucCoBai(bai).slice(0, SO_CHUYEN_MUC_TOI_DA);
  const tab = cm.length >= 2 ? cm.map((c) => c.key) : [];
  return danhSachTinTucDto.parse({
    chuyenMuc: tab.length ? cm.map((c) => ({ nhan: c.label })) : [],
    bai: bai.map((p) => sangBaiDto(p, tab)),
  });
}

const truyVanDanhSach = () =>
  db.news.findMany({
    where: { isPublished: true },
    orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }, { displayOrder: "asc" }],
    select: SELECT_BAI_DANH_SACH,
  });

/** Bài đã được `page.tsx` lấy + kiểm đã đăng (404 trước khi tới đây) ⇒ KHÔNG truy vấn lại. */
type BaiDaLay = {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  category: string | null;
  tags: string[];
  publishedAt: Date | null;
};

export function dtoChiTietTinTuc(
  post: BaiDaLay,
  them: { lienQuan: Parameters<typeof sangTinTucItem>[0][]; truoc: { slug: string; title: string } | null; sau: { slug: string; title: string } | null },
): ChiTietTinTucDto {
  return chiTietTinTucDto.parse({
    slug: post.slug,
    tieuDe: post.title,
    tomTat: post.excerpt,
    chuyenMuc: post.category?.trim() || null,
    ngay: dinhDangNgay(post.publishedAt),
    phutDoc: calcReadingTime(post.content),
    anhBia: post.coverImage,
    url: `${BASE_URL}/tin-tuc/${post.slug}`,
    noiDung: { loai: "markdown", van: post.content },
    mucLuc: tachMucLuc(post.content),
    tag: post.tags.map((t) => ({ nhan: t, href: duongDanTag(t) })),
    truoc: them.truoc ? { slug: them.truoc.slug, tieuDe: them.truoc.title } : null,
    sau: them.sau ? { slug: them.sau.slug, tieuDe: them.sau.title } : null,
    lienQuan: them.lienQuan.map((r) => sangBaiDto(sangTinTucItem(r), [])),
  });
}
