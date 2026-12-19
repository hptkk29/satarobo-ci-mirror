"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { danhDauDaDocAction } from "../actions";

/**
 * Nút «Đã đọc xong» của bài ĐỌC. Chỉ gửi `courseId` + `lessonStableId`; con đang chọn do máy chủ lấy từ phiên. Hoàn thành do MÁY CHỦ quyết (ghi COMPLETED + cập nhật % khoá),
 * giao diện chỉ làm mới trang khi máy chủ báo ok. Lỗi/khoá/hết hạn ⇒ hiện đúng lý do máy chủ trả, không giả vờ đã ghi.
 */
export function NutDaDoc({ courseId, lessonStableId }: { courseId: string; lessonStableId: string }) {
  const router = useRouter();
  const [dangGhi, batDau] = useTransition();
  const [loi, datLoi] = useState<string | null>(null);

  const bam = () => {
    datLoi(null);
    batDau(async () => {
      try {
        const r = await danhDauDaDocAction({ courseId, lessonStableId });
        if (r.ok) router.refresh();
        else datLoi(r.thongBao);
      } catch {
        datLoi("Chưa ghi được tiến độ. Ba mẹ thử lại sau ít phút.");
      }
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={bam}
        disabled={dangGhi}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--sr-orange)] px-5 text-[15px] font-bold text-[var(--sr-on-orange)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-fit"
      >
        <CheckCircle2 className="size-5" aria-hidden="true" />
        {dangGhi ? "Đang ghi…" : "Đã đọc xong"}
      </button>
      {loi ? (
        <p role="alert" className="m-0 text-[13px] font-semibold text-[var(--sr-danger,#b91c1c)]">
          {loi}
        </p>
      ) : null}
    </div>
  );
}
