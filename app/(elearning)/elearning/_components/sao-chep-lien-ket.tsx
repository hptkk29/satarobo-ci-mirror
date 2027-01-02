"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { NUT_PHU } from "./ui/nut";

/**
 * Nút «Sao chép đường dẫn xác minh» (Figma 283:108256). Chỉ chép chuỗi địa chỉ do máy chủ truyền vào — không gọi máy chủ, không đổi dữ liệu.
 *
 * Trạng thái nói THẬT: «Đã sao chép» chỉ hiện SAU KHI `clipboard.writeText` thành công (trình duyệt chặn quyền, trang không an toàn,
 * hay không có API đều cho lỗi). Lỗi thì nói rõ và để người dùng chép tay — dòng «Kiểm tra» ngay trên nút vẫn là liên kết bấm được.
 */
export function SaoChepLienKet({
  url,
  className,
}: {
  url: string;
  className?: string;
}) {
  const [tt, setTt] = useState<"nghi" | "xong" | "loi">("nghi");
  const hen = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function chep() {
    if (hen.current) clearTimeout(hen.current);
    try {
      await navigator.clipboard.writeText(url);
      setTt("xong");
    } catch {
      setTt("loi");
    }
    hen.current = setTimeout(() => setTt("nghi"), 4000);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={chep}
        className={className ?? `${NUT_PHU} h-12 w-full min-[961px]:h-10`}
      >
        {tt === "xong" ? (
          <Check className="size-[18px]" aria-hidden />
        ) : (
          <Copy className="size-[18px]" aria-hidden />
        )}
        Sao chép đường dẫn xác minh
      </button>
      <p
        role="status"
        aria-live="polite"
        className={`min-h-[18px] text-xs leading-[18px] ${tt === "loi" ? "text-state-danger-ink" : "text-muted-foreground"}`}
      >
        {tt === "xong"
          ? "Đã sao chép đường dẫn."
          : tt === "loi"
            ? "Không sao chép được — hãy bấm vào đường dẫn ở dòng «Kiểm tra» để mở và chép thủ công."
            : ""}
      </p>
    </div>
  );
}
