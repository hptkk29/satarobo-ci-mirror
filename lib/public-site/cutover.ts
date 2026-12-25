import "server-only";

import { KHOA_TRANG } from "./kieu";

/**
 * PS-v3 — route này đã chuyển sang thân trang V3 chưa (ADR-PS-02 D-07, §4.1).
 *
 * Hàm THUẦN: người gọi đưa chuỗi danh sách vào — trang gọi `daChuyenV3("<khoá>", danhSachRouteV3())` (ADR-PS-03). Việc đọc env thuộc `lib/flags.ts`, không ở đây.
 * Fail-closed: danh sách vắng / rỗng, khoá sai dạng, mục không khớp NGUYÊN khoá ⇒ TẮT. `*` (đứng riêng một mục) bật mọi route.
 * `danhSach` cố ý không có giá trị mặc định.
 */
export function daChuyenV3(khoa: string, danhSach: string | undefined): boolean {
  if (!KHOA_TRANG.test(khoa) || danhSach === undefined) return false;
  return danhSach
    .split(",")
    .map((muc) => muc.trim())
    .some((muc) => muc === "*" || muc === khoa);
}
