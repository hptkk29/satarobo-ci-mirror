import { LogoGoogle } from "@/components/public/xac-thuc/logo-google";
import type { NutGoogle } from "@/lib/auth/goc-google";

/**
 * Nút Google + vạch ngăn (Figma 366:101877 · 366:102209). Server component, KHÔNG cần JavaScript: `gui` = POST thuần tới `/api/dang-nhap-google`;
 * `lien-ket` = host khác host gốc ⇒ dẫn về màn đăng nhập ở host gốc. Trang chỉ dựng khối này khi cờ BẬT.
 */
export function KhoiGoogle({
  nut,
  nhan,
  ngan,
  dich,
  lop: l = { khoi: "pub-xt-khoi-google", nut: "pub-nut pub-nut--phu pub-xt-nut pub-xt-google", ngan: "pub-xt-ngan pub-t-small" },
}: {
  nut: NutGoogle;
  nhan: string;
  /** Rỗng ⇒ không vẽ vạch ngăn. */
  ngan: string;
  dich: string;
  /** Lớp CSS khi đặt ngoài màn xác thực V3 (trang khác không nạp `pub3-xac-thuc.css`). */
  lop?: { khoi: string; nut: string; ngan: string };
}) {
  const lop = l.nut;
  return (
    <div className={l.khoi} data-dang-nhap="">
      {nut.kieu === "gui" ? (
        <form method="post" action={`/api/dang-nhap-google?${new URLSearchParams({ callbackUrl: dich })}`}>
          <button type="submit" className={lop}>
            <LogoGoogle />
            {nhan}
          </button>
        </form>
      ) : (
        <a href={nut.href} className={lop}>
          <LogoGoogle />
          {nhan}
        </a>
      )}
      {ngan ? <p className={l.ngan}>{ngan}</p> : null}
    </div>
  );
}
