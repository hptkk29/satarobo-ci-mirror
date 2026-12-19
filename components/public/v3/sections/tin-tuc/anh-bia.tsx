import Image from "next/image";
import { PubAnh } from "@/components/public/pub-design/pub-anh";

/**
 * Ảnh bìa bài viết: URL do quản trị tải lên (cột `News.coverImage`, như V2 vẫn vẽ bằng `next/image`) hoặc khung giữ chỗ có logo khi bài chưa có ảnh.
 * Đây là cầu nối tạm: khoá ảnh bài viết chính thức (`AnhRef.noi-dung`) chờ ADR D-12 — khi có, thay đúng một chỗ này. Tỉ lệ khung do CSS của nơi dùng quyết định.
 */
export function AnhBia({ src, alt, sizes, uuTien = false }: { src: string | null; alt: string; sizes: string; uuTien?: boolean }) {
  return (
    <div className="pub-tt-anh">
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} priority={uuTien} className="pub-tt-anh-hinh" />
      ) : (
        <div className="pub-tt-anh-cho">
          <PubAnh id="7f3174f1b3c85f9cd78c9295c2624fe4" alt="" aria-hidden="true" sizes="72px" className="pub-tt-logo" />
        </div>
      )}
    </div>
  );
}
