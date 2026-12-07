import { cache } from "react";
import { cookies, draftMode } from "next/headers";
import { db } from "@/lib/db";
import { PUB_ANH_PAGE_KEY, hostChoPhep, phanTichGhiDe, type GhiDeAnh } from "./ghi-de-thuan";
import { layOAnh } from "./danh-muc";
import { PUB_ANH_VT_NHAP_PAGE_KEY, PUB_ANH_VT_PAGE_KEY, laKhoaViTri } from "./vi-tri-thuan";
import { COOKIE_VE_XEM_TRUOC, PUB_ANH_NHAP_PAGE_KEY, tronNhap, type BanAnh } from "./nhap-thuan";
import { veXemTruocConHieuLuc } from "./ve-xem-truoc";
// Nháp có thể là tệp RIÊNG TƯ `/api/pub-anh/tep-nhap/<mã>` (mục 5 Owner 05/12) — chỉ trình đọc XEM TRƯỚC nhận dạng đó.
import { phanTichNhap } from "./tep-nhap-thuan";

/**
 * Mọi ảnh public đang bị admin thay: mã ảnh → `{url,w,h}`. Đọc MỘT câu cho cả trang (bọc `cache` của React nên PubRoot lồng
 * nhau không hỏi lại). Lỗi DB / dòng hỏng / mã lạ / host lạ ⇒ bỏ qua dòng đó — ảnh là phần trang trí, KHÔNG được làm sập trang công khai.
 * `SitePageContent` là model toàn cục (∉ SCOPED_MODELS) nên đọc trần bằng `db` giống `lib/page-images.ts`.
 */
export const docAnhGhiDe = cache(async (): Promise<Record<string, GhiDeAnh>> => {
  try {
    const dong = await db.sitePageContent.findMany({
      where: { pageKey: PUB_ANH_PAGE_KEY },
      select: { contentKey: true, contentValue: true },
    });
    const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
    const kq: Record<string, GhiDeAnh> = {};
    for (const d of dong) {
      if (!layOAnh(d.contentKey)) continue;
      const g = phanTichGhiDe(d.contentValue, hosts);
      if (g) kq[d.contentKey] = g;
    }
    return kq;
  } catch {
    return {};
  }
});

/**
 * Đang XEM TRƯỚC ảnh nháp? = Draft Mode bật (cookie `__prerender_bypass` của Next) VÀ cookie vé `pub_anh_xt` còn hạn, đúng chữ ký.
 * Lúc dựng tĩnh/ISR `draftMode()` trả «tắt» mà KHÔNG làm trang thành động; `cookies()` chỉ được gọi trong nhánh đã bật
 * ⇒ trang công khai giữ nguyên ISR cho khách thường (đo header trước/sau triển khai — docs/public-redesign).
 */
export const dangXemTruocAnh = cache(async (): Promise<boolean> => {
  try {
    if (!(await draftMode()).isEnabled) return false;
    // Vé còn hạn VÀ người phát còn sống (Owner 05/12 mục 4) — chỉ chạy khi Draft Mode bật, trang thường không chạm DB thêm.
    return (await veXemTruocConHieuLuc((await cookies()).get(COOKIE_VE_XEM_TRUOC)?.value)) > 0;
  } catch {
    return false;
  }
});

/** Ảnh cho trang ĐANG XEM TRƯỚC: bản chạy + mọi nháp. Lỗi DB ⇒ chỉ bản chạy. */
export const docAnhGhiDeXemTruoc = cache(async (): Promise<Record<string, GhiDeAnh>> => {
  const chay = await docAnhGhiDe();
  try {
    const dong = await db.sitePageContent.findMany({
      where: { pageKey: PUB_ANH_NHAP_PAGE_KEY },
      select: { contentKey: true, contentValue: true },
    });
    const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
    const nhap: Record<string, BanAnh> = {};
    for (const d of dong) {
      if (!layOAnh(d.contentKey)) continue;
      const b = phanTichNhap(d.contentValue, hosts);
      if (b) nhap[d.contentKey] = b;
    }
    return tronNhap(chay, nhap);
  } catch {
    return chay;
  }
});

/**
 * D2 — ảnh RIÊNG theo vị trí đang chạy: khoá vị trí → `{url,w,h}`. Cùng luật đọc như `docAnhGhiDe`: khoá sai dạng / giá trị hỏng / host lạ
 * ⇒ bỏ dòng; lỗi DB ⇒ rỗng (ảnh theo mã / ảnh gốc hiện ra, trang công khai không sập). Ghi đã gác theo sổ vị trí ở server action.
 */
export const docAnhViTri = cache(async (): Promise<Record<string, GhiDeAnh>> => {
  try {
    const dong = await db.sitePageContent.findMany({ where: { pageKey: PUB_ANH_VT_PAGE_KEY }, select: { contentKey: true, contentValue: true } });
    const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
    const kq: Record<string, GhiDeAnh> = {};
    for (const d of dong) {
      if (!laKhoaViTri(d.contentKey)) continue;
      const g = phanTichGhiDe(d.contentValue, hosts);
      if (g) kq[d.contentKey] = g;
    }
    return kq;
  } catch {
    return {};
  }
});

/** Ảnh theo vị trí cho trang ĐANG XEM TRƯỚC: bản chạy + nháp vị trí (nháp «theo ảnh chung» gỡ ảnh riêng). Lỗi DB ⇒ chỉ bản chạy. */
export const docAnhViTriXemTruoc = cache(async (): Promise<Record<string, GhiDeAnh>> => {
  const chay = await docAnhViTri();
  try {
    const dong = await db.sitePageContent.findMany({ where: { pageKey: PUB_ANH_VT_NHAP_PAGE_KEY }, select: { contentKey: true, contentValue: true } });
    const hosts = hostChoPhep(process.env.R2_PUBLIC_URL);
    const nhap: Record<string, BanAnh> = {};
    for (const d of dong) {
      if (!laKhoaViTri(d.contentKey)) continue;
      const b = phanTichNhap(d.contentValue, hosts);
      if (b) nhap[d.contentKey] = b;
    }
    return tronNhap(chay, nhap);
  } catch {
    return chay;
  }
});
