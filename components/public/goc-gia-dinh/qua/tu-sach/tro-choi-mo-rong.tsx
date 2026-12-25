"use client";
/** Quà E: màn nâng cao của trò chơi. Đường vào món này đã được trang quà gác bằng thẻ nhận quà — không dựng khoá thứ hai ở đây. */
import { useCallback, useRef } from "react";
import { TroChoiRobot, docTienDo } from "@/components/public/goc-gia-dinh/tro-choi/tro-choi-robot";
import { MAN_NANG_CAO } from "@/lib/goc-gia-dinh/tro-choi/man-nang-cao";
import { baoDungQua } from "@/lib/goc-gia-dinh/bao-dung-qua";

/** Đo lường: màn nâng cao gửi số bước từ 101 (12 màn công khai dùng 1–12). */
const LECH_BUOC_NANG_CAO = 100;
const KHOA_TIEN_DO = "sr-tro-choi-robot-nang-cao";

export function QuaTroChoiMoRong() {
  // Gộp với tiến độ đã lưu: gia đình có thể qua các màn ở nhiều lần mở. Bộ nhớ trình duyệt bị chặn thì vẫn còn phần của lần này.
  const daQua = useRef(new Set<number>());
  const khiThang = useCallback((so: number) => {
    daQua.current.add(so);
    for (const x of docTienDo(KHOA_TIEN_DO)?.xong ?? []) daQua.current.add(x);
    if (MAN_NANG_CAO.every((m) => daQua.current.has(m.so))) baoDungQua("tu-sach", "tro-choi-mo-rong", "xong");
  }, []);
  return <TroChoiRobot man={MAN_NANG_CAO} khoaTienDo={KHOA_TIEN_DO} lechBuocDo={LECH_BUOC_NANG_CAO} onThang={khiThang} />;
}
