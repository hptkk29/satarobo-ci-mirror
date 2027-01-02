import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const isProduction = process.env.VERCEL_ENV === 'production'

  if (!isProduction) {
    return {
      rules: { userAgent: '*', disallow: '/' },
      sitemap: undefined,
    }
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/api/', '/login', '/api/admin/', '/thong-tin-hoa-don/', '/disc/xem'],
      },
    ],
    sitemap: 'https://satarobo.vn/sitemap.xml',
  }
}
