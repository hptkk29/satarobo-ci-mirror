import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { breadcrumbJsonLd, jsonLdScript } from '@/lib/seo/jsonld'
import { POSTS_PER_PAGE } from '@/lib/blog-utils'
import { TinTucHero } from '@/components/blog/tin-tuc-khung'
import { SELECT_BAI_DANH_SACH, sangTinTucItem } from '@/components/blog/tin-tuc-du-lieu'
import { giaiMaTag } from '@/components/blog/tin-tuc-thuan'
import { DanhSachPhanTrang } from '../../_components/danh-sach-phan-trang'
import { DIEU_KIEN_CONG_KHAI } from '@/lib/news/cong-khai'
import { TinTucChuyenMucV3 } from '@/components/public/v3/trang/tin-tuc-chuyen-muc-v3'
import { danhSachRouteV3 } from '@/lib/flags'
import { daChuyenV3 } from '@/lib/public-site/cutover'
import { dtoChuyenMucTinTuc } from '@/lib/public-site/bindings/tin-tuc-chuyen-muc'
import { voiAnhChiaSe } from "@/lib/seo/anh-chia-se";

const BASE_URL = 'https://satarobo.vn'

interface Params {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ page?: string }>
}

// Trang ĐÃ động từ V2 (`await searchParams` để phân trang ?page=) nên KHÔNG khai `revalidate`/`force-dynamic`: nằm trong danh sách «đã động từ V2» của lưới PS3-CO-02 (không được khai revalidate) và danh sách «không khai cấu hình» của PS3-CO-04 (cạnh /kich-hoat).

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  // `giaiMaTag`: tham số có thể đã được giải mã sẵn; `%` lẻ không được làm trang nổ URIError.
  const tag = giaiMaTag(slug)
  const title = `#${tag} — Tin tức Sata Robo`
  const description = `Bài viết gắn tag #${tag} từ Sata Robo — Robotics & STEM.`

  return {
    title,
    description,
    alternates: { canonical: `${BASE_URL}/tin-tuc/tag/${slug}` },
    openGraph: voiAnhChiaSe({
      title,
      description,
      url: `${BASE_URL}/tin-tuc/tag/${slug}`,
      siteName: 'Sata Robo',
      locale: 'vi_VN',
      type: 'website',
    }),
  }
}

export default async function TagPage({ params, searchParams }: Params) {
  const { slug } = await params
  const { page: pageStr } = await searchParams

  const tag = giaiMaTag(slug)

  const parsed = parseInt(pageStr ?? '1', 10)
  const currentPage = Number.isFinite(parsed) ? Math.max(1, parsed) : 1
  const skip = (currentPage - 1) * POSTS_PER_PAGE

  const where = { ...DIEU_KIEN_CONG_KHAI, tags: { has: tag } }

  const [rawPosts, total] = await Promise.all([
    db.news
      .findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        take: POSTS_PER_PAGE,
        skip,
        select: SELECT_BAI_DANH_SACH,
      })
      .catch(() => []),
    db.news.count({ where }).catch(() => 0),
  ])

  const posts = rawPosts.map(sangTinTucItem)

  if (posts.length === 0 && currentPage === 1) notFound()

  const totalPages = Math.ceil(total / POSTS_PER_PAGE)
  const baseHref = `/tin-tuc/tag/${slug}`
  // PS-v3 (ADR-PS-03, ngoại lệ «trang đã động từ V2»): trang này ĐÃ động vì đọc `searchParams`, nên đọc cờ ở đây không đổi chế độ dựng; không force-dynamic.
  // Đúng MỘT lời gọi, đặt SAU toàn bộ logic V2 (giải mã thẻ, truy vấn, 404, phân trang): V3 chỉ đổi cách vẽ, dữ liệu và JSON-LD là của V2.
  const v3 = daChuyenV3('tin-tuc.tag', danhSachRouteV3())

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            breadcrumbJsonLd([
              { name: 'Trang chủ', url: '/' },
              { name: 'Tin tức', url: '/tin-tuc' },
              { name: `#${tag}`, url: `/tin-tuc/tag/${slug}` },
            ])
          ),
        }}
      />

      {v3 ? (
        <TinTucChuyenMucV3
          loai="the"
          dto={dtoChuyenMucTinTuc(posts, {
            nhan: 'Thẻ bài viết',
            tieuDe: 'Bài viết gắn thẻ',
            tieuDeNhan: `#${tag}`,
            moTa: `${total} bài viết gắn thẻ này.`,
            rong: 'Chưa có bài viết nào gắn thẻ này',
            // Đoạn slug dựng LẠI từ thẻ đã giải mã (khoảng trắng, ?, #, / trong thẻ được mã hoá) — `slug` thô có thể đã bị giải mã sẵn.
            baseHref: `/tin-tuc/tag/${encodeURIComponent(tag)}`,
            trangHienTai: currentPage,
            tongTrang: totalPages,
          })}
        />
      ) : (
        <>
          <TinTucHero
            duongDan={[{ ten: 'Tin tức', href: '/tin-tuc' }, { ten: `#${tag}` }]}
            nhan="Thẻ bài viết"
            tieuDe="Bài viết gắn thẻ"
            tieuDeNhan={`#${tag}`}
            moTa={`${total} bài viết gắn thẻ này.`}
          />

          <DanhSachPhanTrang
            posts={posts}
            currentPage={currentPage}
            totalPages={totalPages}
            baseHref={baseHref}
            tieuDeRong="Chưa có bài viết nào gắn thẻ này"
          />
        </>
      )}
    </>
  )
}
