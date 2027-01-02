"use client";

/** Trang quà hoặc một món tải lỗi: nói thật và cho thử lại tại chỗ. Không ghi log nội dung lỗi ra màn hình. */
import { startTransition } from "react";
import { useRouter } from "next/navigation";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { TheTrangThai } from "@/components/public/goc-gia-dinh/v2/the-trang-thai";
import "@/app/(public)/pub-design/goc-gia-dinh-mo-qua.css";

export default function LoiMoQua({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  return (
    <section className={`wrap ggd-qua ggd-mo ${LOP_GGD2}`}>
      <TheTrangThai
        kieu="loi-mang"
        role="alert"
        tieuDe="Chưa tải được phần này"
        hanhDong={
          <button
            type="button"
            className="g2-nut g2-nut--muc"
            onClick={() =>
              startTransition(() => {
                router.refresh();
                reset();
              })
            }
          >
            Thử lại
          </button>
        }
      >
        <p>Có lỗi khi mở trang quà. Anh chị kiểm tra mạng rồi bấm thử lại.</p>
      </TheTrangThai>
    </section>
  );
}
