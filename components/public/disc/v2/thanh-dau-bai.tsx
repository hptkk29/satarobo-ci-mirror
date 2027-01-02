/**
 * Thanh đầu của màn làm bài DISC V2 (Figma 227:208809 · 227:208897): nhãn hành trình, phần giữa tuỳ màn (tiến độ), lối «Thoát».
 * Nằm DƯỚI header của site (header công khai không đổi). «Thoát» chỉ là liên kết về trang giới thiệu: bài làm dở vẫn ở trong tab.
 */
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";

export function ThanhDauBai({ children }: { children?: ReactNode }) {
  return (
    <div className="dv2-dau">
      <p className="g2-body-sb dv2-dau-ten">
        <Image src="/brand/logo-satarobo-tron.png" alt="" width={28} height={28} />
        <span>Khám phá Robot tính cách</span>
      </p>
      <div className="dv2-dau-giua">{children}</div>
      <Link href="/disc" className="g2-small-sb dv2-thoat" prefetch={false}>
        <X aria-hidden="true" size={18} />
        <span>Thoát</span>
      </Link>
    </div>
  );
}
