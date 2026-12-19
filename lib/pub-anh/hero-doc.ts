import { cache } from "react";
import { db } from "@/lib/db";
import { dangXemTruocAnh } from "./doc-ghi-de";
import { HERO_TRANG_CHU, PUB_HERO_NHAP_PAGE_KEY, PUB_HERO_PAGE_KEY, phanTichBanHero, type CauHinhHero } from "./hero-thuan";

/**
 * Cấu hình hero ĐANG CHẠY của trang chủ. Không có dòng / dòng hỏng / lỗi DB ⇒ `null` = dùng cấu hình gốc trong mã (trang công khai không sập).
 * `SitePageContent` là model toàn cục (∉ SCOPED_MODELS) nên đọc trần bằng `db`, giống `doc-ghi-de.ts`.
 */
export const docCauHinhHeroChay = cache(async (): Promise<CauHinhHero | null> => {
  try {
    const d = await db.sitePageContent.findUnique({
      where: { pageKey_contentKey: { pageKey: PUB_HERO_PAGE_KEY, contentKey: HERO_TRANG_CHU } },
      select: { contentValue: true },
    });
    const b = phanTichBanHero(d?.contentValue);
    return b?.loai === "cau-hinh" ? b.cauHinh : null;
  } catch {
    return null;
  }
});

/**
 * Cấu hình cho LƯỢT VẼ này: khách thường ⇒ bản chạy. Đang XEM TRƯỚC (Draft Mode + vé `pub_anh_xt` còn hiệu lực — cùng vé với ảnh nháp)
 * ⇒ nháp nếu có (nháp «về cấu hình gốc» ⇒ `null`). Ngoài Draft Mode không chạm DB thêm.
 */
export const docCauHinhHero = cache(async (): Promise<CauHinhHero | null> => {
  const chay = await docCauHinhHeroChay();
  if (!(await dangXemTruocAnh())) return chay;
  try {
    const d = await db.sitePageContent.findUnique({
      where: { pageKey_contentKey: { pageKey: PUB_HERO_NHAP_PAGE_KEY, contentKey: HERO_TRANG_CHU } },
      select: { contentValue: true },
    });
    const b = phanTichBanHero(d?.contentValue);
    if (!b) return chay;
    return b.loai === "cau-hinh" ? b.cauHinh : null;
  } catch {
    return chay;
  }
});
