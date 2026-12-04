import { createHash } from "node:crypto";

/**
 * MOBILE-11 (P0, 29/11/2026) — SO NỘI DUNG ỔN ĐỊNH. THUẦN, trung lập miền (lớp offline và khoá Online cùng dùng, không bên nào phải import bên kia).
 * KHÔNG so bằng `JSON.stringify` trần: Postgres `jsonb` SẮP LẠI khoá đối tượng khi lưu, nên bản đọc lại từ DB khác thứ tự với bản app gửi ⇒ đỏ oan.
 */

/** JSON chuẩn tắc: khoá đối tượng được sắp; khoá có giá trị `undefined` bị bỏ (như `JSON.stringify`). Thứ tự MẢNG giữ nguyên — chỗ nào mảng là TẬP HỢP thì nơi gọi tự sắp trước. */
export function jsonChuan(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (v instanceof Date) return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(jsonChuan).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${jsonChuan(o[k])}`)
    .join(",")}}`;
}

export const cungNoiDung = (a: unknown, b: unknown): boolean => jsonChuan(a) === jsonChuan(b);

/** Dấu nội dung: 32 ký tự hex đầu của SHA-256 trên JSON chuẩn tắc. Dùng làm `revision` — app coi là chuỗi MỜ, chỉ gửi lại đúng giá trị đã nhận. */
export const dauNoiDung = (v: unknown): string => createHash("sha256").update(jsonChuan(v)).digest("hex").slice(0, 32);

/** Mảng mang nghĩa TẬP HỢP ⇒ sắp theo JSON chuẩn tắc của từng phần tử (không đổi mảng gốc). */
export const nhuTapHop = <T>(ds: readonly T[]): T[] => [...ds].sort((a, b) => (jsonChuan(a) < jsonChuan(b) ? -1 : jsonChuan(a) > jsonChuan(b) ? 1 : 0));

/**
 * Quyền GHI ĐÈ: `hienTai` = revision của nội dung đang lưu (`null` = chưa lưu gì); `base` = revision app nói là đã thấy (`undefined` = app không gửi, tức app bản cũ).
 *   - app không gửi + chưa lưu gì ⇒ được (lần đầu không ghi đè ai);
 *   - app không gửi + đã có nội dung ⇒ `THIEU_BASE` (không âm thầm ghi đè);
 *   - app gửi ⇒ phải KHỚP đúng bản đang lưu (kể cả `null` khi chưa lưu gì).
 */
export function kiemBaseRevision<T extends string | number>(base: T | null | undefined, hienTai: T | null): "DUOC_GHI" | "THIEU_BASE" | "BASE_CU" {
  if (base === undefined) return hienTai === null ? "DUOC_GHI" : "THIEU_BASE";
  return base === hienTai ? "DUOC_GHI" : "BASE_CU";
}
