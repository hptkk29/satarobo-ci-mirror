import Link from "next/link";
import { docDanhMucMenuKhoaOnline } from "@/lib/public-site/bindings/khoa-online";
import { hrefDanhMucOnline } from "@/lib/public/khoa-online-url";

/**
 * PS-v3 KHUNG — danh mục phần «Khoá online» trong bảng xổ «Khoá học» (Owner 22/12: lấy danh mục trong admin E-learning › Khoá online).
 * Server component, đọc FAIL-SOFT + đệm 5 phút (`docDanhMucMenuKhoaOnline`): chỉ danh mục đang có khoá công khai; lỗi / chưa có ⇒ không vẽ gì
 * (phần này vẫn còn «Tất cả khoá online» do `dau-trang-dao.tsx` vẽ). Mỗi liên kết mở `/khoa-online?danh-muc=<slug>` — bộ lọc chọn sẵn danh mục đó.
 */
export async function DanhMucOnlineBang() {
  const ds = await docDanhMucMenuKhoaOnline();
  if (ds.length === 0) return null;
  return (
    <ul className="pub-mega-ds" data-testid="khoa-online-danh-muc">
      {ds.map((d) => (
        <li key={d.slug}>
          <Link href={hrefDanhMucOnline(d.slug)} className="pub-mega-khoa-lk">
            <span className="pub-t-body-sb">{d.ten}</span>
            <span className="pub-t-caption pub-mega-phu">{d.soKhoa} khoá</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Cùng danh mục, dạng dòng con của menu Mobile Web (đứng trước dòng «Tất cả khoá online»). */
export async function DanhMucOnlineDiDong() {
  const ds = await docDanhMucMenuKhoaOnline();
  return ds.map((d) => (
    <li key={d.slug}>
      <Link href={hrefDanhMucOnline(d.slug)} className="pub-menu-con-lk pub-t-body">
        {d.ten}
      </Link>
    </li>
  ));
}
