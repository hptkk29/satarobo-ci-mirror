"use client";

import { useEffect } from "react";
import Link from "next/link";
import { TrangThaiDacBiet } from "./_components/ui/trang-thai-dac-biet";
import { NUT_CHINH, NUT_PHU } from "./_components/ui/dieu-khien";

// Lỗi khi tải một trang trong khu học tập: câu tiếng Việt đọc được + đường thử lại + đường về. Thanh bên/thanh trên
// (layout) vẫn dùng được nên người dùng không bị "mắc kẹt".
export default function ElearningError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Sentry đã gắn ở cấp ứng dụng; ở đây chỉ để lại dấu trong console cho người hỗ trợ.
    console.error("[elearning] lỗi tải trang", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <TrangThaiDacBiet
        kieu="loi-tai"
        moTa={
          <>
            Có lỗi khi tải dữ liệu. Tiến độ của bạn đã được lưu. Bạn thử tải lại; nếu vẫn lỗi, báo phòng Đào tạo kèm mã{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">{error.digest ?? "không có"}</code>.
          </>
        }
        hanhDong={
          <>
            <button type="button" onClick={reset} className={NUT_CHINH}>
              Thử lại
            </button>
            <Link href="/elearning" className={NUT_PHU}>
              Về tổng quan
            </Link>
          </>
        }
      />
    </div>
  );
}
