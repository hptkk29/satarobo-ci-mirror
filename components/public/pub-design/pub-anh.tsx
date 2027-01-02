"use client";

import Image, { type ImageProps } from "next/image";
import { KICH_THUOC_ANH } from "./pub-anh-kich-thuoc";
import { ANH_KHOA_HOC } from "@/components/public/khoa-hoc/anh-khoa-hoc";
import { useGhiDeAnh } from "./pub-anh-ghi-de";
import { ANH_TACH_NEN } from "@/lib/pub-anh/tach-nen";
import { HOST_CDN_MAC_DINH } from "@/lib/pub-anh/ghi-de-thuan";
import { ANH_GIU_CHO, ANH_NGHI_CHUA_DUYET } from "@/lib/pub-anh/anh-nghi";

/**
 * Ảnh của giao diện public — MỘT cách nhúng cho mọi trang (chống ảnh mờ).
 *
 * Quy tắc (xem docs/public-redesign/NEN-PUBLIC-V2.md):
 *  1. `sizes` BẮT BUỘC (kiểu TS), ghi ĐÚNG bề rộng hiển thị theo CSS (vd `"(max-width: 860px) 100vw, 600px"`).
 *     Thiếu `sizes` thì next/image chỉ sinh srcset 1x/2x theo `width` và ở DPR1 trình duyệt chọn bản 1x rất nhỏ ⇒ mờ.
 *  2. `quality` mặc định 85 (mặc định của next/image là 75; được phép: 75 · 85 · 90 trong `next.config.ts`).
 *  3. width/height lấy từ kích thước THẬT của tệp (`pub-anh-kich-thuoc.ts`, sinh từ dims.json) — KHÔNG gõ tay.
 *  4. Ảnh trên màn hình đầu (LCP) truyền `priority`.
 *
 * ẢNH THAY TỪ ADMIN (04/11/2026): nếu admin/marketing đã thay ảnh này ở `/site-content/anh-public` thì `src` là ảnh mới (đã cắt
 * đúng tỉ lệ ô ở trình duyệt, nằm trên CDN), còn `width`/`height` VẪN là của ô — khung trang không đổi dù ảnh thay có cỡ nào.
 * Đây là component client (đọc context do `PubRoot` thả xuống); props truyền từ server component vẫn phải tuần tự hoá được
 * (đừng truyền hàm `onLoad`… từ server component).
 *
 * ẢNH TÁCH NỀN (04/12/2026): mã trong `ANH_TACH_NEN` (robot/kit/linh vật nền trong suốt) mang `data-tach-nen` ⇒ CSS V3 hiện đủ hình (`contain`)
 * thay vì cắt tràn khung. Gắn theo MÃ Ô, kể cả khi admin đã thay ảnh: ảnh thay bị ép đúng tỉ lệ ẢNH GỐC (vd 489×900), không phải tỉ lệ khung
 * hiển thị (hero 1440×640) ⇒ để cover sẽ cắt lại đúng như lỗi cũ.
 *
 * ẢNH NGHI CHƯA DUYỆT (Owner 05/12): mã trong `ANH_NGHI_CHUA_DUYET` mà chỗ này CHƯA có ảnh admin đã xuất bản ⇒ vẽ ô giữ chỗ trung tính
 * (`ANH_GIU_CHO`, alt nói thật «đang cập nhật») cùng width/height/className/style/`data-vt` ⇒ khung trang không đổi. Ảnh admin đã duyệt thì thắng.
 */
export type PubAnhProps = Omit<ImageProps, "src" | "width" | "height" | "sizes" | "alt"> & {
  /** Mã ảnh của artifact (tên tệp trong `public/pub`, không đuôi), vd `"659c303937fe76b0d2be11b04c59889e"`. */
  id: string;
  alt: string;
  sizes: string;
  /** D2: khoá VỊ TRÍ (`lib/pub-anh/vi-tri-khoa.ts`) — admin thay ảnh riêng chỗ này mà không đổi chỗ khác dùng cùng mã. Gắn `data-vt`. */
  vt?: string;
};

export function PubAnh({ id, alt, sizes, quality = 85, vt, ...rest }: PubAnhProps) {
  const ghiDe = useGhiDeAnh(id, vt);
  const tachNen = ANH_TACH_NEN.has(id) ? "" : undefined;
  // Ảnh thay ở kho KHÁC cdn.satarobo.vn (TEST: `pub-….r2.dev`) ⇒ bỏ qua bộ tối ưu: `/_next/image` chỉ nhận host trong
  // `images.remotePatterns` (đã ghim, NIC-01 — KHÔNG nới) nên trả 400. Host đã được kiểm khi lưu/đọc; admin đã xuất WebP ≤ 2000px.
  // Nháp RIÊNG TƯ khi xem trước (`/api/pub-anh/tep-nhap/<mã>`, đường tương đối) cũng bỏ bộ tối ưu: `/_next/image` không gọi `/api/**` và không mang
  // cookie vé ⇒ trình duyệt phải tự tải (cùng origin, mang vé).
  const khongToiUu = ghiDe ? ghiDe.url.startsWith("/") || new URL(ghiDe.url).host !== HOST_CDN_MAC_DINH : undefined;
  const k = KICH_THUOC_ANH[id];
  if (!ghiDe && ANH_NGHI_CHUA_DUYET.has(id)) {
    const [w, h] = k ? [k[0], k[1]] : [ANH_KHOA_HOC[id]?.w ?? 1200, ANH_KHOA_HOC[id]?.h ?? 800];
    return <Image {...rest} src={ANH_GIU_CHO.src} width={w} height={h} alt={ANH_GIU_CHO.alt} sizes={sizes} data-vt={vt} data-anh-giu-cho="" unoptimized />;
  }
  if (!k) {
    // Mười hai blob của artifact CHỈ nằm ở public/images/khoa-hoc (không có trong public/pub, artifact cũng không có tệp lớn hơn —
    // xem docs/public-redesign/ANH-DO-PHAN-GIAI.md). Linh vật của trang đăng nhập / DISC / chính sách dùng vài mã trong số đó.
    const a = ANH_KHOA_HOC[id];
    if (!a) throw new Error(`PubAnh: không có ảnh "${id}" trong public/pub lẫn public/images/khoa-hoc (chạy lại genanh.mjs sau khi thêm ảnh)`);
    return <Image src={ghiDe?.url ?? `/images/khoa-hoc/${id}.${a.ext}`} width={a.w} height={a.h} alt={alt} sizes={sizes} quality={quality} data-tach-nen={tachNen} data-vt={vt} unoptimized={khongToiUu} {...rest} />;
  }
  return <Image src={ghiDe?.url ?? `/pub/${id}.${k[2]}`} width={k[0]} height={k[1]} alt={alt} sizes={sizes} quality={quality} data-tach-nen={tachNen} data-vt={vt} unoptimized={khongToiUu} {...rest} />;
}
