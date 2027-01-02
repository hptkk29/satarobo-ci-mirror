/**
 * Khung ảnh có tỉ lệ. `thiet-ke` vẽ qua `PubAnh` (giữ ảnh admin thay). `noi-dung` (ảnh bài viết) CHƯA vẽ — chờ ADR D-12 —
 * nên hiện ô giữ chỗ giống trạng thái «Ảnh lỗi» của thẻ trong Figma; không có ảnh cũng vậy.
 * `url`: CẦU NỐI TẠM cho ảnh do quản trị tải lên mà binding đã giải sẵn thành URL công khai (ảnh bìa khoá Online, Owner 22/12/2026) — cùng khuôn
 * `AnhBia` của tin tức; `AnhRef` vẫn không bao giờ là URL. Ảnh ngoài CDN chính (kho TEST) không qua bộ tối ưu vì host đó không nằm trong `remotePatterns`.
 */
import Image from "next/image";
import { Bot } from "lucide-react";
import { PubAnh } from "@/components/public/pub-design/pub-anh";
import type { AnhRef } from "@/lib/public-site/kieu";

/** `the` = 404×300 (ảnh thẻ) · `lon` = 600×520 máy tính, 740×380 tablet, 350×240 mobile (ảnh khối kêu gọi). */
export type TiLeKhung = "the" | "lon";

/** Host ảnh công khai có trong `images.remotePatterns` (next.config) — chỉ ảnh từ đây mới qua `/_next/image`. */
const GOC_CDN = "https://cdn.satarobo.vn/";

export function KhungAnh({ anh, url, alt = "", tiLe, sizes }: { anh?: AnhRef; url?: string | null; alt?: string; tiLe: TiLeKhung; sizes: string }) {
  return (
    <div className={`pub-khung pub-khung--${tiLe}`}>
      {anh?.loai === "thiet-ke" ? (
        <PubAnh id={anh.id} vt={anh.vt} alt={alt} sizes={sizes} className="pub-khung-anh" />
      ) : url ? (
        <Image src={url} alt={alt} fill sizes={sizes} unoptimized={!url.startsWith(GOC_CDN)} className="pub-khung-anh" />
      ) : (
        <div className="pub-khung-cho">
          <Bot size={40} aria-hidden="true" />
          <span className="pub-t-caption">Ảnh đang cập nhật</span>
        </div>
      )}
    </div>
  );
}
