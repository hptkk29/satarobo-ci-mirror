import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";

/** Thẻ liên kết dùng chung của primitive: đường nội bộ đi qua `next/link`, còn lại (`#`, `tel:`, `mailto:`, `https://`) là `<a>`. */
export function DuongDan({ href, children, ...rest }: { href: string; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return href.startsWith("/") ? (
    <Link href={href} {...rest}>
      {children}
    </Link>
  ) : (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}
