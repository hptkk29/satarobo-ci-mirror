"use client";

/** Trang quà hoặc một món tải lỗi: nói thật và cho thử lại tại chỗ. Không ghi log nội dung lỗi ra màn hình. */
import { startTransition } from "react";
import { useRouter } from "next/navigation";
import "@/app/(public)/pub-design/goc-gia-dinh-mo-qua.css";

export default function LoiMoQua({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  return (
    <section className="wrap ggd-qua ggd-mo">
      <div className="ggd-mo-trong" role="alert">
        <img src="/portal/sticker/tim-kiem.webp" alt="" />
        <h1>Chưa tải được phần này</h1>
        <p>Có lỗi khi mở trang quà. Anh chị kiểm tra mạng rồi bấm thử lại.</p>
        <button
          type="button"
          className="btn btn-acc"
          onClick={() =>
            startTransition(() => {
              router.refresh();
              reset();
            })
          }
        >
          Thử lại
        </button>
      </div>
    </section>
  );
}
