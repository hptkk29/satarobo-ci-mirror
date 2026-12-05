import type { CSSProperties, ReactNode } from "react";
import { PUB_FONT_CLASSES, PUB_FONT_VARS } from "@/components/public/pub-fonts";
import { PUB_THEME_SCRIPT } from "@/components/public/pub-theme";
import { PubFx } from "@/components/public/pub-design/pub-fx";
import { PubAnhGhiDeProvider } from "@/components/public/pub-design/pub-anh-ghi-de";
import { dangXemTruocAnh, docAnhGhiDe, docAnhGhiDeXemTruoc, docAnhViTri, docAnhViTriXemTruoc } from "@/lib/pub-anh/doc-ghi-de";
import "@/app/(public)/pub-design/chung.css";
import "@/components/public/pub-design/phan-bo-sung.css";

/**
 * Phần tử gốc `.page` của giao diện public (đúng như artifact: `<div id="top" class="page theme-…">`).
 * MỌI selector của `app/(public)/pub-design/*.css` nằm dưới `.page` (không đụng `:root`/`body`, không ảnh hưởng
 * admin / portal / giáo viên). `sr-pub` là lớp đánh dấu để mã JS tìm gốc.
 *
 * Dùng ở `app/(public)/layout.tsx` và `app/(auth)/layout.tsx`. Là server component có chủ ý: class chủ đề do
 * script đặt (không do React quản lý) nên không bị ghi đè khi điều hướng. CSS riêng từng trang (`trang-chu.css`,
 * `disc.css`…) do chính trang import.
 */
/** `fx={false}`: không nạp fx.js (layout public truyền `!khungV3` — khung V3 không dùng hiệu ứng V2, PS-OD-01). */
export async function PubRoot({ children, id = "top", fx = true }: { children: ReactNode; id?: string; fx?: boolean }) {
  // Ảnh admin đã thay (một câu SELECT nhỏ; lỗi DB ⇒ rỗng ⇒ ảnh mặc định). Các trang ISR chỉ đọc lúc dựng lại.
  // Xem trước ảnh NHÁP (admin bấm «Xem trước»): chỉ trình duyệt có Draft Mode + vé hợp lệ; khách thường luôn nhánh dưới (ISR).
  const xemTruoc = await dangXemTruocAnh();
  const [anhGhiDe, anhViTri] = xemTruoc ? await Promise.all([docAnhGhiDeXemTruoc(), docAnhViTriXemTruoc()]) : await Promise.all([docAnhGhiDe(), docAnhViTri()]);
  const style = {
    display: "flex",
    flexDirection: "column",
    flex: "1 1 auto",
    // KHÔNG dùng `100vh` trần: `.page` có zoom (1.18 → 2.3 ở màn rộng) nhân cả chiều cao này, trang tràn (đo 2400×1350: cao 2062px). --pz là đúng hệ số zoom (phan-bo-sung.css).
    minHeight: "calc(100vh / var(--pz, 1))",
    // Bitter 800 đã nạp ở app/layout.tsx dưới tên `--font-display`.
    "--font-bitter-800": "var(--font-display)",
    ...PUB_FONT_VARS,
  } as CSSProperties;
  return (
    <div id={id} className={`sr-pub page theme-light ${PUB_FONT_CLASSES}`} style={style} suppressHydrationWarning>
      <script>{PUB_THEME_SCRIPT}</script>
      <div className="progress iri" aria-hidden="true" />
      {xemTruoc ? (
        <div role="status" className="pub-xem-truoc-anh" style={{ position: "fixed", insetInline: 0, top: 0, zIndex: 2147483000, display: "flex", gap: 12, justifyContent: "center", alignItems: "center", padding: "6px 12px", background: "#1f1147", color: "#fff", font: "600 13px/1.4 system-ui, sans-serif" }}>
          <span>Đang XEM TRƯỚC ảnh nháp — khách truy cập chưa thấy.</span>
          {/* Route handler (không phải trang) ⇒ thẻ <a> thường, không dùng next/link. */}
          <a href="/api/pub-anh/xem-truoc?thoat=1" style={{ color: "#ffd28a", textDecoration: "underline" }}>
            Thoát xem trước
          </a>
        </div>
      ) : null}
      <PubAnhGhiDeProvider ghiDe={anhGhiDe} ghiDeViTri={anhViTri}>{children}</PubAnhGhiDeProvider>
      <PubFx tat={!fx} />
    </div>
  );
}
