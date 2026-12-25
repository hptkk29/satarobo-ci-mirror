/**
 * Cấu hình quản trị của bộ quà «Góc gia đình» — phần THUẦN (không DB): `lib/settings/registry.ts`, máy chủ và màn quản trị cùng import.
 *
 * 🔴 Cấu hình CHỈ CHỨA THỨ BỊ TẮT (`tat`, `monTat`) và chữ lời mời. Không có trường nào để BẬT: món mà mã để `bat: false`
 * không có đường nào hiện ra từ cấu hình. Thuật toán DISC và công thức sức khỏe KHÔNG nằm ở đây và không được thêm vào.
 *
 * 🔴 Schema cố ý KHÔNG đối chiếu mã món với catalog. Giá trị lưu không khớp schema thì `resolveSettingValue` rơi về mặc định `{}`
 * ⇒ MỌI lệnh tắt mất hiệu lực cùng lúc. Gỡ một món khỏi mã không được gây ra điều đó. Mã lạ bị chặn ở đường GHI (`kiemMaMon`).
 */
import { z } from "zod";
import { NGUON_QUA, type BoQua, type NguonQua } from "../hop-dong";

export const KHOA_CAU_HINH_QUA = "gocGiaDinh.boQua" as const;

/**
 * Quyền sửa bộ quà + lời mời ở màn «Góc gia đình» (Owner 23/12/2026: «mở quyền cho marketing vào sửa được»).
 * Quyền RIÊNG, KHÔNG dùng `settings:edit` (quyền đó mở cả Cấu hình vận hành: giá, trần giảm…). Cấp: Marketing Hội sở + Quản trị tối cao.
 * Khoá `gocGiaDinh.boQua` khai `quyenSuaRieng` = hằng này ⇒ `setGlobalSettingQuyenRieng` nhận người có quyền này (không chỉ quản trị tối cao).
 */
export const QUYEN_SUA_GOC_GIA_DINH = "goc-gia-dinh:manage" as const;

export const TRAN_TIEU_DE = 90;
export const TRAN_MO_TA_LOI_MOI = 240;
export const TRAN_NUT = 30;

/** Rỗng = dùng chữ mặc định trong mã. */
const chu = (tran: number) => z.string().trim().max(tran, `Tối đa ${tran} ký tự`).default("");

export const cauHinhMotBoSchema = z.object({
  /** Tắt lời mời của tính năng này: ngừng MỜI và ngừng CẤP MỚI. KHÔNG thu hồi quà của gia đình đã nhận. */
  tat: z.boolean().default(false),
  /** Mã những món bị tắt — ẩn với MỌI người, kể cả gia đình đã nhận (đường thu hồi tài liệu sai). */
  monTat: z.array(z.string().min(1).max(80)).max(100).default([]),
  tieuDe: chu(TRAN_TIEU_DE),
  moTa: chu(TRAN_MO_TA_LOI_MOI),
  nutNhan: chu(TRAN_NUT),
});
export type CauHinhMotBo = z.infer<typeof cauHinhMotBoSchema>;

export const cauHinhQuaSchema = z.object({
  disc: cauHinhMotBoSchema.optional(),
  "suc-khoe": cauHinhMotBoSchema.optional(),
  "tu-sach": cauHinhMotBoSchema.optional(),
});
export type CauHinhQua = z.infer<typeof cauHinhQuaSchema>;

export const CAU_HINH_QUA_MAC_DINH: CauHinhQua = {};

export function cauHinhCuaBo(cauHinh: CauHinhQua, nguon: NguonQua): CauHinhMotBo {
  return cauHinh[nguon] ?? { tat: false, monTat: [], tieuDe: "", moTa: "", nutNhan: "" };
}

// Hai phép áp cho HAI đối tượng khác nhau — tên mang đối tượng để không gọi nhầm. Cả hai CHỈ TRỪ ĐI. Đầu vào là `boQuaDangBat(nguon)`;
// lọc `m.bat` lần nữa để một người gọi đưa nhầm bộ đầy đủ trong catalog cũng không làm lọt món chưa bật.

/**
 * Cho gia đình ĐÃ NHẬN quà (đã có thẻ): chỉ áp lệnh tắt TỪNG MÓN. Lệnh tắt lời mời KHÔNG có tác dụng ở đây — lời hứa đã phát ra.
 * `null` ⇒ không còn món nào để mở. ⚠️ KHÔNG dùng để quyết có mời / có cấp mới hay không.
 */
export function apCauHinhChoNguoiDaNhan(bo: BoQua | null, cauHinh: CauHinhQua): BoQua | null {
  if (!bo) return null;
  const tat = new Set(cauHinhCuaBo(cauHinh, bo.nguon).monTat);
  const mon = bo.mon.filter((m) => m.bat && !tat.has(m.id));
  return mon.length > 0 ? { ...bo, mon } : null;
}

/** Cho LỜI MỜI và CẤP MỚI: áp cả lệnh tắt lời mời lẫn tắt từng món. `null` ⇒ KHÔNG mời, KHÔNG cấp. */
export function apCauHinhDeMoiVaCapMoi(bo: BoQua | null, cauHinh: CauHinhQua): BoQua | null {
  if (!bo || cauHinhCuaBo(cauHinh, bo.nguon).tat) return null;
  return apCauHinhChoNguoiDaNhan(bo, cauHinh);
}

export type ChuLoiMoi = { tieuDe: string | null; moTa: string | null; nutNhan: string | null };

/** Chữ lời mời / nút do quản trị đặt. `null` ⇒ người gọi dùng chữ mặc định của mình. */
export function chuLoiMoiTuCauHinh(cauHinh: CauHinhQua, nguon: NguonQua): ChuLoiMoi {
  const c = cauHinhCuaBo(cauHinh, nguon);
  return { tieuDe: c.tieuDe || null, moTa: c.moTa || null, nutNhan: c.nutNhan || null };
}

/** Mã món (theo từng bộ) KHÔNG có trong catalog — đường ghi từ chối thay vì lặng lẽ lưu một lệnh tắt không tắt gì. */
export function kiemMaMon(cauHinh: CauHinhQua, catalog: Readonly<Record<NguonQua, BoQua>>): string[] {
  return NGUON_QUA.flatMap((n) => {
    const coThat = new Set(catalog[n].mon.map((m) => m.id));
    return (cauHinh[n]?.monTat ?? []).filter((id) => !coThat.has(id)).map((id) => `${n}/${id}`);
  });
}
