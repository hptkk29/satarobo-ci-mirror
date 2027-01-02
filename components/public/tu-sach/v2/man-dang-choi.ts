"use client";
import { useEffect, useState } from "react";
import { docTienDo } from "@/components/public/goc-gia-dinh/tro-choi/tro-choi-robot";
import { MAN_CHOI } from "@/lib/goc-gia-dinh/tro-choi/man";
import type { ManChoi } from "@/lib/goc-gia-dinh/tro-choi/engine";
import { KHOA_TIEN_DO_CONG_KHAI } from "./kho-kham-pha";

/** Màn mà người chơi đang đứng (màn 1 nếu chưa chơi / máy không nhớ). Đọc lại mỗi khi đổi sang «màn» khác của trang. */
export function useManDangChoi(dangXem: string): ManChoi {
  const [so, setSo] = useState(1);
  useEffect(() => {
    const dang = docTienDo(KHOA_TIEN_DO_CONG_KHAI)?.dang ?? 0;
    setSo(MAN_CHOI.some((m) => m.so === dang) ? dang : 1);
  }, [dangXem]);
  return MAN_CHOI.find((m) => m.so === so) ?? MAN_CHOI[0]!;
}
