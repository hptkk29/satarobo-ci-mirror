/**
 * HF6 W1 — «Tải» các món ảnh của bộ quà DISC trong kho quà Cổng PH (Public Site đã gỡ mọi nút tải ở HF5 F2).
 * THUẦN (trình duyệt và máy chủ cùng import): danh sách TỆP HỢP LỆ theo món + hàm tra ngược. Không đọc cookie, không DB, không fs.
 * Route tải duy nhất là của W5 (`/api/portal/qua-tang/tai/disc/<mon>/<tep>`): auth + quyền bộ + whitelist `TEP_TAI_DISC`; tệp này chỉ khai whitelist.
 *
 * Hai loại tệp, cả hai là ảnh CÔNG KHAI sẵn có của thương hiệu (không phải dữ liệu của gia đình):
 *  - `robot-<d|i|s|c>.webp`  ảnh Robot dùng làm NGUYÊN LIỆU để trình duyệt vẽ thẻ / hình nền (canvas);
 *  - `<sticker>.webp`        sticker WebP tải thẳng (món `hinh-nen`).
 * Tên tệp đến từ URL KHÔNG BAO GIỜ được ghép vào đường dẫn: phải tra ngược trong `STICKER` / bốn mã nhóm (`phanGiaiTepDisc`).
 */
import type { MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { STICKER } from "./disc-sticker";

export const NHOM_ROBOT: readonly MaNhom[] = ["D", "I", "S", "C"];

export type MucTaiDisc = { loai: "robot"; ma: MaNhom } | { loai: "sticker"; tep: string };

export const tepRobot = (ma: MaNhom): string => `robot-${ma.toLowerCase()}.webp`;

const TEP_ROBOT: readonly string[] = NHOM_ROBOT.map(tepRobot);
const TEP_STICKER: readonly string[] = STICKER.map((s) => s.tep);

/** Món DISC có tải ⇒ tệp được phép (whitelist cho route của W5). Món khác (hồ sơ, cẩm nang, 14 thử thách) KHÔNG có nguồn tải. */
export const TEP_TAI_DISC: Readonly<Record<"the-suu-tam" | "hinh-nen", readonly string[]>> = {
  "the-suu-tam": TEP_ROBOT,
  "hinh-nen": [...TEP_ROBOT, ...TEP_STICKER],
};

/** Giải tên tệp từ URL. Chỉ trả giá trị nằm trong danh sách đóng; mọi thứ khác ⇒ `null`. */
export function phanGiaiTepDisc(tep: string): MucTaiDisc | null {
  const ma = NHOM_ROBOT.find((n) => tepRobot(n) === tep);
  if (ma) return { loai: "robot", ma };
  const s = STICKER.find((x) => x.tep === tep);
  return s ? { loai: "sticker", tep: s.tep } : null;
}

export function tenTaiDisc(m: MucTaiDisc): string {
  return m.loai === "robot" ? tepRobot(m.ma) : `satarobo-${m.tep}`;
}
