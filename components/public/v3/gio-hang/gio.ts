/**
 * PS-v3 — GIỎ HÀNG phía trình duyệt: logic THUẦN (không DOM, không env, không server-only ⇒ dùng được ở client và test).
 *
 * Quyết định MASTER (A3): giỏ = trạng thái CLIENT `{ loai, id, soLuong }` và NHIỀU HƠN KHÔNG GÌ; không lưu giá, tên, học viên. Giá luôn ĐỌC lại từ nguồn công khai khi hiển thị
 * (`ghepGio` ghép với BẢNG GIÁ do server đưa xuống). Chỉ khoá ONLINE đang công khai mới vào được giỏ: mọi thứ khác (khoá tại trung tâm / Offline, học cụ, id lạ, dữ liệu hỏng)
 * bị loại ở bước ghép — bộ lọc nằm ở ĐÂY, không ở giao diện.
 * KHÔNG có phép tính tiền thật: «Tạm tính» chỉ là tổng các giá ĐÃ ĐỌC; không mã khuyến mãi, không phí, không giảm giá. Giá cuối do hệ thống tính khi thanh toán.
 */
import { z } from "zod";

export const KHOA_LUU_GIO = "sata.gio-hang.v1";
/** Trần số dòng: chặn dữ liệu phình / bị nhét. */
export const TOI_DA_DONG_GIO = 20;
export const LOAI_KHOA_ONLINE = "khoa-online";

export type DongGioLuu = { loai: string; id: string; soLuong: number };

const dongSchema = z.object({ loai: z.string().min(1).max(40), id: z.string().min(1).max(120), soLuong: z.number().int().min(1).max(99) });

/** Đọc chuỗi đã lưu. Mọi lỗi (JSON hỏng, sai dạng, quá dài) ⇒ giỏ rỗng; dòng sai dạng bị bỏ riêng từng dòng. */
export function docGio(raw: string | null | undefined): DongGioLuu[] {
  if (!raw || raw.length > 20_000) return [];
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return [];
  }
  const mang = json && typeof json === "object" && !Array.isArray(json) ? (json as { dong?: unknown }).dong : null;
  if (!Array.isArray(mang)) return [];
  const ra: DongGioLuu[] = [];
  for (const m of mang.slice(0, TOI_DA_DONG_GIO * 2)) {
    const r = dongSchema.safeParse(m);
    if (r.success) ra.push({ loai: r.data.loai, id: r.data.id, soLuong: r.data.soLuong });
    if (ra.length >= TOI_DA_DONG_GIO) break;
  }
  return ra;
}

export function ghiChuoiGio(dong: DongGioLuu[]): string {
  return JSON.stringify({ v: 1, dong: dong.slice(0, TOI_DA_DONG_GIO).map((d) => ({ loai: d.loai, id: d.id, soLuong: d.soLuong })) });
}

/** Một dòng của BẢNG GIÁ (server đọc từ danh sách khoá online công khai). */
export type MucBangGia = {
  id: string; // slug
  ten: string;
  href: string;
  /** «Khoá online · 12 tháng» */
  nhan: string;
  gia: { hien: string; goc: string | null; so: number } | null;
  sapMo: string | null;
};

export type DongGioHienThi = { id: string; ten: string; href: string; nhan: string; gia: MucBangGia["gia"]; sapMo: string | null };

export type KetQuaGhep = { dong: DongGioHienThi[]; boQua: number };

/**
 * Ghép giỏ đã lưu với bảng giá hiện có. Chỉ `khoa-online` có trong bảng giá mới được giữ; khoá online mua MỘT lần cho một học viên nên mỗi id chỉ một dòng, số lượng = 1.
 * `boQua` = số dòng bị loại (id không còn công khai, loại khác, trùng) — để giao diện báo «có dòng không còn bán».
 */
export function ghepGio(dong: DongGioLuu[], bang: MucBangGia[]): KetQuaGhep {
  const theoId = new Map(bang.map((m) => [m.id, m]));
  const thay = new Set<string>();
  const ra: DongGioHienThi[] = [];
  let boQua = 0;
  for (const d of dong) {
    const m = d.loai === LOAI_KHOA_ONLINE ? theoId.get(d.id) : undefined;
    if (!m || thay.has(m.id)) {
      boQua += 1;
      continue;
    }
    thay.add(m.id);
    ra.push({ id: m.id, ten: m.ten, href: m.href, nhan: m.nhan, gia: m.gia, sapMo: m.sapMo });
  }
  return { dong: ra, boQua };
}

/** Tổng các giá ĐÃ ĐỌC. `chuaCoGia` = số dòng chưa niêm yết giá (không cộng). */
export function tamTinh(dong: DongGioHienThi[]): { so: number; chuaCoGia: number } {
  let so = 0;
  let chuaCoGia = 0;
  for (const d of dong) {
    if (d.gia) so += d.gia.so;
    else chuaCoGia += 1;
  }
  return { so, chuaCoGia };
}

/** «2.403.000đ» — định dạng cố định (không phụ thuộc ICU) để máy chủ và trình duyệt in giống nhau. */
export function dinhDangVnd(n: number): string {
  return `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}đ`;
}

export type KetQuaThem = "ok" | "da-co" | "day" | "loi";

/** Thêm một khoá online vào danh sách (thuần). Đã có ⇒ giữ nguyên; đầy ⇒ từ chối. */
export function themDong(dong: DongGioLuu[], id: string): { dong: DongGioLuu[]; kq: KetQuaThem } {
  if (dong.some((d) => d.loai === LOAI_KHOA_ONLINE && d.id === id)) return { dong, kq: "da-co" };
  if (dong.length >= TOI_DA_DONG_GIO) return { dong, kq: "day" };
  return { dong: [...dong, { loai: LOAI_KHOA_ONLINE, id, soLuong: 1 }], kq: "ok" };
}

export function boDong(dong: DongGioLuu[], id: string): DongGioLuu[] {
  return dong.filter((d) => !(d.loai === LOAI_KHOA_ONLINE && d.id === id));
}
