/** Dòng đường dẫn trên đầu các trang khu quà (Figma: «Góc gia đình / … / …»). Mục cuối là trang đang đứng. */
import Link from "next/link";
import "@/app/(public)/pub-design/goc-gia-dinh-duong.css";

export function DuongDanTrang({ muc }: { muc: readonly { nhan: string; href?: string }[] }) {
  return (
    <nav className="ggd-duong ggd-khong-in" aria-label="Đường dẫn">
      <ol>
        {muc.map((m) => (
          <li key={m.nhan}>
            {m.href ? (
              <Link href={m.href} prefetch={false}>
                {m.nhan}
              </Link>
            ) : (
              <span aria-current="page">{m.nhan}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
