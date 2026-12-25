/**
 * Đường dẫn công khai của danh sách khoá online — THUẦN, dùng chung cho header V3 (server) và bộ lọc `LocThe` (client).
 * Tách riêng để không import hằng từ tệp `"use client"` sang tệp server (sẽ nhận về client reference thay vì giá trị).
 */
export const HREF_KHOA_ONLINE = "/khoa-online";
/** Tham số URL chọn sẵn một danh mục ở `/khoa-online` (bộ lọc chạy ở trình duyệt nên trang vẫn ISR). Giá trị = `OnlCategory.slug`. */
export const THAM_SO_DANH_MUC = "danh-muc";
export const hrefDanhMucOnline = (slug: string): string => `${HREF_KHOA_ONLINE}?${THAM_SO_DANH_MUC}=${encodeURIComponent(slug)}`;
