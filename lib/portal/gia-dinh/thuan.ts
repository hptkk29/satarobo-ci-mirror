/**
 * FA W5 / M2 — «Hoàn thiện hồ sơ gia đình» (bước 2 onboarding PH). LUẬT THUẦN: không DB, không phiên, không `server-only` (dùng chung cho form + action + test).
 *
 * Kho «con của PH không phải Student» = Sổ gia đình DISC (`DiscThanhVien`, `studentId` nullable) — quyết định Coordinator Q1. Hạn chế đo được:
 * ≤ 7 con (trần 8 thành viên gồm chủ sổ), tên ≤ 30 ký tự. KHÔNG tạo `Student`/`Lead`/`StudentConsent`.
 * Tuổi KHÔNG được lưu: lưu `namSinh = năm hiện tại (giờ VN) − tuổi`, đọc lại ra tuổi (tuổi không bao giờ cũ).
 */
import { z } from "zod";
import { chuanTen } from "@/lib/disc/thong-tin-sau-nhan";
import { LOP_HOP_LE } from "@/lib/disc/so-gia-dinh/validators";
import { TRAN_CON_MOI_LUOT, type DauVaoDongBo } from "@/lib/goc-gia-dinh/dong-bo-crm-thuan";

export const TRAN_CON = 7;
export const TEN_TOI_DA = 30;
export const TUOI_NHO_NHAT = 3;
export const TUOI_LON_NHAT = 18;
export const DIA_CHI_TOI_DA = 200;

export const VAI_CHU_SO = ["bo", "me", "ong", "ba", "nguoi-than", "khac"] as const;
export type VaiChuSo = (typeof VAI_CHU_SO)[number];
export const NHAN_VAI_CHU_SO: Record<VaiChuSo, string> = { bo: "Bố", me: "Mẹ", ong: "Ông", ba: "Bà", "nguoi-than": "Người thân", khac: "Khác" };

export const LOP_CHON: readonly { gia: string; nhan: string }[] = LOP_HOP_LE.map((l) => ({
  gia: l,
  nhan: l === "mam-non" ? "Mầm non" : l === "tren-12" ? "Trên lớp 12" : `Lớp ${l}`,
}));

export type LopHopLe = (typeof LOP_HOP_LE)[number];
/** Lớp hợp lệ của sổ (hoặc null). Dùng khi tự điền từ nguồn khác để không đưa vào form giá trị mà Zod sẽ từ chối. */
export const lopHopLe = (x: string | null | undefined): LopHopLe | null => (x !== null && x !== undefined && (LOP_HOP_LE as readonly string[]).includes(x) ? (x as LopHopLe) : null);

const chuoi = (max: number) => z.string().trim().max(max);

/** Một dòng con trong form. `id` = thành viên đã có trong sổ (sửa); `hocVienId` = học viên của tài khoản này (nối khi lưu lần đầu); cả hai vắng = con mới. */
export const dongConSchema = z
  .object({
    khoa: chuoi(64).min(1),
    id: chuoi(64).min(1).nullish(),
    hocVienId: chuoi(64).min(1).nullish(),
    ten: chuoi(TEN_TOI_DA).min(1, "Nhập tên gọi của con."),
    tuoi: z.number().int().min(TUOI_NHO_NHAT, `Tuổi từ ${TUOI_NHO_NHAT} đến ${TUOI_LON_NHAT}.`).max(TUOI_LON_NHAT, `Tuổi từ ${TUOI_NHO_NHAT} đến ${TUOI_LON_NHAT}.`).nullish(),
    lop: z.enum(LOP_HOP_LE).nullish(),
  })
  .strict();
export type DongCon = z.infer<typeof dongConSchema>;

/** Đầu vào của action. `.strict()` ⇒ ô lạ bị từ chối; KHÔNG có SĐT/email/userId/URL (SĐT-email đã xác minh không hỏi lại). */
export const hoSoGiaDinhSchema = z
  .object({
    hoTen: chuoi(80).min(2, "Nhập họ và tên của ba/mẹ."),
    diaChi: chuoi(DIA_CHI_TOI_DA).nullish(),
    vaiTro: z.enum(VAI_CHU_SO),
    con: z.array(dongConSchema).max(TRAN_CON, `Tối đa ${TRAN_CON} con.`),
  })
  .strict();
export type HoSoGiaDinh = z.infer<typeof hoSoGiaDinhSchema>;

/** Năm theo giờ VN (UTC+7) — cùng cách `ngayVN` của sổ DISC. */
export function namHienTaiVN(bayGio: Date): number {
  return new Date(bayGio.getTime() + 7 * 3_600_000).getUTCFullYear();
}
export const namSinhTuTuoi = (tuoi: number, bayGio: Date): number => namHienTaiVN(bayGio) - tuoi;
export function tuoiTuNamSinh(namSinh: number | null | undefined, bayGio: Date): number | null {
  if (namSinh === null || namSinh === undefined || !Number.isInteger(namSinh)) return null;
  const t = namHienTaiVN(bayGio) - namSinh;
  return t >= 0 && t <= 120 ? t : null;
}

/** Tuổi để ĐIỀN SẴN vào form: ngoài 3–18 ⇒ null (nếu điền, Zod từ chối cả lần lưu mà dòng đã có `id` không xoá được). */
export function tuoiDienSan(namSinh: number | null | undefined, bayGio: Date): number | null {
  const t = tuoiTuNamSinh(namSinh, bayGio);
  return t !== null && t >= TUOI_NHO_NHAT && t <= TUOI_LON_NHAT ? t : null;
}

/** Tên chủ sổ rút gọn ≤ 30 ký tự (hạn chế của `DiscThanhVien.ten`). */
export function tenChuSoTuHoTen(hoTen: string): string {
  const t = hoTen.trim();
  return t.length <= TEN_TOI_DA ? t : t.slice(0, TEN_TOI_DA).trim();
}

const LOP_CRM = ["mam-non", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"] as const;
type LopCrm = (typeof LOP_CRM)[number];
const laLopCrm = (x: string | null | undefined): x is LopCrm => x !== null && x !== undefined && (LOP_CRM as readonly string[]).includes(x);

/**
 * Đầu vào cho `dongBoHoSoGiaDinhVaoCrm` (W6b): CHỈ họ tên PH + địa chỉ (dòng) + tên · năm sinh · lớp của con. KHÔNG SĐT/email, KHÔNG điểm DISC/sức khỏe.
 * `tren-12` không có trong CRM ⇒ bỏ lớp. Không khai tuổi ⇒ không khai năm sinh.
 */
export function sangDauVaoCrm(userId: string, f: HoSoGiaDinh, bayGio: Date): DauVaoDongBo {
  const diaChi = f.diaChi?.trim();
  return {
    userId,
    nguoiLon: { hoTen: f.hoTen.trim(), diaChi: diaChi ? { soNha: diaChi } : null },
    // W6b chỉ nhận ≤ TRAN_CON_MOI_LUOT con mỗi lượt (lược đồ strict) — gửi quá sẽ bị từ chối cả lượt. Con thứ 7 chỉ nằm trong sổ gia đình, KHÔNG sang CRM (giới hạn của W6b; cần W6b nới trần mới đồng bộ được — ghi vào báo cáo).
    con: f.con.slice(0, TRAN_CON_MOI_LUOT).map((c) => ({
      khoa: c.khoa,
      hoTen: c.ten.trim(),
      namSinh: c.tuoi === null || c.tuoi === undefined ? null : namSinhTuTuoi(c.tuoi, bayGio),
      lop: laLopCrm(c.lop) ? c.lop : null,
    })),
  };
}

export type ConTrongSo = { id: string; ten: string; studentId: string | null; ghiChu: string | null; namSinh: number | null };

/**
 * Quy MỖI dòng con về một thành viên «con» đã có trong sổ, hoặc `null` = con thật sự mới. Trả `null` (cả hàm) nếu đầu vào sai:
 * `id` lạ/không phải «con», hai dòng cùng `id`, hai dòng cùng học viên.
 * Thứ tự ưu tiên: `id` → học viên đã nối vào sổ → tên chuẩn hoá. Hai lượt: các dòng có `id` được nhận TRƯỚC, để khoá tên không giành mất thành viên mà dòng khác chỉ đích danh.
 * Một thành viên chỉ được nhận bởi MỘT dòng ⇒ muốn thêm con trùng tên với con đã có thì dòng cũ giữ `id` của nó (form luôn gửi lại `id`), dòng mới mới được tạo.
 */
export function ganDongVaoThanhVien(
  dong: readonly { id?: string | null; hocVienId?: string | null; ten: string }[],
  conTrongSo: readonly ConTrongSo[],
): (ConTrongSo | null)[] | null {
  const theoId = new Map(conTrongSo.map((t) => [t.id, t]));
  const kq: (ConTrongSo | null)[] = dong.map(() => null);
  const daNhan = new Set<string>();
  const nhan = (i: number, t: ConTrongSo): boolean => {
    if (daNhan.has(t.id)) return false;
    daNhan.add(t.id);
    kq[i] = t;
    return true;
  };
  // Lượt 1: `id`.
  for (const [i, c] of dong.entries()) {
    if (!c.id) continue;
    const t = theoId.get(c.id);
    if (!t || !nhan(i, t)) return null;
  }
  // Lượt 2: học viên đã nối vào sổ (lưu dở lần trước đã nối rồi, form chưa kịp biết `id`).
  const hocVienDung = new Set<string>();
  for (const [i, c] of dong.entries()) {
    if (c.id || !c.hocVienId) continue;
    if (hocVienDung.has(c.hocVienId)) return null;
    hocVienDung.add(c.hocVienId);
    const t = conTrongSo.find((x) => x.studentId === c.hocVienId);
    if (t && !nhan(i, t)) return null;
  }
  // Lượt 3: tên chuẩn hoá — chỉ thành viên chưa ai nhận.
  for (const [i, c] of dong.entries()) {
    if (kq[i] || c.id) continue;
    const k = chuanTen(c.ten);
    if (k === "") continue;
    const t = conTrongSo.find((x) => !daNhan.has(x.id) && chuanTen(x.ten) === k);
    if (t) nhan(i, t);
  }
  return kq;
}
