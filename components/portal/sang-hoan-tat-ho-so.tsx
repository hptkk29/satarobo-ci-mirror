"use client";

import { useEffect } from "react";
import { useSelectedLayoutSegments } from "next/navigation";

/** Đường «Cài đặt hồ sơ» mang theo trang cổng đang mở. Trang chủ cổng ⇒ đường trần. Trang đích tự lọc lại `callbackUrl` (`dichSauHoSo`). */
export function duongHoanTatKemDich(duong: string, doan: readonly string[], search: string): string {
  const that = doan.filter((d) => !/^[(@]/.test(d) && d !== "__PAGE__");
  if (that.length === 0) return duong;
  return `${duong}?${new URLSearchParams({ callbackUrl: `/portal/${that.join("/")}${search}` })}`;
}

/**
 * Layout cổng vẽ khối này THAY cho trang khi tài khoản Google chưa có số liên hệ (trang không vào cây ⇒ không chạy). Chuyển ở trình duyệt vì layout máy chủ
 * không biết đang mở trang nào; đoạn đường lấy theo cây route đã rewrite nên đúng cả trên host cổng riêng (`/qua-tang` ⇒ `/portal/qua-tang`).
 */
export function SangHoanTatHoSo({ duong }: { duong: string }) {
  const doan = useSelectedLayoutSegments();
  useEffect(() => {
    window.location.replace(duongHoanTatKemDich(duong, doan, window.location.search));
  }, [duong, doan]);
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 text-center text-sm">
      <p>Ba mẹ thêm số điện thoại liên hệ để vào cổng phụ huynh.</p>
      <a href={duong} className="mt-3 inline-flex min-h-11 items-center font-bold underline">
        Cài đặt hồ sơ
      </a>
    </main>
  );
}
