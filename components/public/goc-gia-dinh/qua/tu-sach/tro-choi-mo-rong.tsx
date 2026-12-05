"use client";
/** Quà E: màn nâng cao của trò chơi. Đường vào món này đã được trang quà gác bằng thẻ nhận quà — không dựng khoá thứ hai ở đây. */
import { TroChoiRobot } from "@/components/public/goc-gia-dinh/tro-choi/tro-choi-robot";
import { MAN_NANG_CAO } from "@/lib/goc-gia-dinh/tro-choi/man-nang-cao";

/** Đo lường: màn nâng cao gửi số bước từ 101 (12 màn công khai dùng 1–12). */
const LECH_BUOC_NANG_CAO = 100;

export function QuaTroChoiMoRong() {
  return <TroChoiRobot man={MAN_NANG_CAO} khoaTienDo="sr-tro-choi-robot-nang-cao" lechBuocDo={LECH_BUOC_NANG_CAO} />;
}
