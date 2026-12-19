/**
 * Đường công khai của «Góc gia đình» được khai vào sitemap — THUẦN, cờ được TIÊM.
 *
 * Chỉ ba trang GIỚI THIỆU của ba tính năng. KHÔNG khai: `/disc/bat-dau` (trang làm bài, riêng tư) và `/goc-gia-dinh/qua/**`
 * (trang quà, noindex). Cờ V2 TẮT ⇒ không thêm gì, sitemap như trước đợt này.
 */
export type CoSitemapGocGiaDinh = { v2: boolean; disc: boolean; sucKhoe: boolean; tuSach: boolean };

export function duongDanSitemapGocGiaDinh(co: CoSitemapGocGiaDinh): ("/disc" | "/suc-khoe" | "/tu-sach")[] {
  if (!co.v2) return [];
  return [...(co.disc ? ["/disc" as const] : []), ...(co.sucKhoe ? ["/suc-khoe" as const] : []), ...(co.tuSach ? ["/tu-sach" as const] : [])];
}
