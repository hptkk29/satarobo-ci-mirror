/**
 * ĐỒNG BỘ HỒ SƠ GIA ĐÌNH → CRM — phần THUẦN (không DB, không `server-only`) — FA W6b (03/12/2026).
 * Phần chạm DB: `server/dong-bo-crm.ts`. Thiết kế đã duyệt: `_ggd-bang-chung/fa/W6b-thiet-ke.md`.
 *
 * Luật cốt lõi:
 *  - SĐT là định danh ĐĂNG NHẬP, không phải bằng chứng duy nhất để hợp nhất: chỉ khớp lead khi `User.phoneVerifiedAt` đã có; email KHÔNG phải khoá
 *    hợp nhất (`Lead.email` không có cột nguồn gốc/xác minh).
 *  - Không bao giờ TẠO lead. Nhiều lead mở / lead của tài khoản khác ⇒ XUNG_DOT: không hợp nhất, KHÔNG ghi gì vào DB (chỉ một dòng cảnh báo mã cố định).
 *  - Chỉ lead đã đồng ý TƯ VẤN mới nhận dữ liệu (`MUC_DUOC_GHI_CRM` — MỘT điểm chuyển; Owner đổi ý chỉ đổi chỗ này).
 *  - KHÔNG BAO GIỜ chạm cột đồng ý/phân công của lead (`COT_LEAD_DUOC_GHI` là danh sách trắng duy nhất).
 */
import { z } from "zod";
import { chuanTen, nhanLopTrenPhieu } from "@/lib/disc/thong-tin-sau-nhan";

// ─── Hằng điều khiển ────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * ⚖️ QUYẾT ĐỊNH OWNER (Coordinator 03/12: giữ mặc định CHẶT; Owner có thể mở riêng họ tên + địa chỉ PH sáng nghiệm thu).
 * Bậc `Lead.familyConsentStage` được nhận đồng bộ, TÁCH THEO NHÓM DỮ LIỆU để mở người lớn KHÔNG kéo theo dữ liệu của TRẺ:
 *  - `MUC_GHI_NGUOI_LON`: họ tên + địa chỉ của phụ huynh. ← nếu Owner muốn «mở riêng họ tên + địa chỉ», thêm bậc VÀO ĐÂY, chỉ ở đây.
 *  - `MUC_GHI_CON`: tên · tuổi · lớp của con. Giữ `TU_VAN` (dữ liệu trẻ em: tối thiểu, cần đồng ý rõ nhất).
 * `TAI_LIEU`/`NHAN_TIN` chỉ đồng ý «cấp hồ sơ và bộ quà» (`VAN_BAN_DONG_Y.xuLy`) ⇒ mặc định KHÔNG vào CRM.
 * `null` (hồ sơ không đến từ phiếu quà) xử riêng ở `duocGhiVaoCrm`: bậc đi theo SỐ (`xetThuaKeBac`), NULL không phải bằng chứng đồng ý.
 * Mở thêm bậc ≠ nâng bậc: hàm này KHÔNG BAO GIỜ ghi `familyConsentStage`.
 */
export const MUC_GHI_NGUOI_LON: readonly string[] = ["TU_VAN"];
export const MUC_GHI_CON: readonly string[] = ["TU_VAN"];

/** Cột `Lead` duy nhất hàm này được ghi. Thêm cột = đổi luật, phải qua Owner. */
export const COT_LEAD_DUOC_GHI = ["parentName", "city", "ward", "addressLine"] as const;
const COT_LEAD_DUOC_GHI_SET: ReadonlySet<string> = new Set(COT_LEAD_DUOC_GHI);

export const TRAN_UNG_VIEN = 20;
export const TRAN_CON_MOI_LEAD = 8;
export const TRAN_CON_MOI_LUOT = 6;
export const TRAN_LUOT_MOI_GIO = 20;

export const LY_DO_AUDIT_PH = "Phụ huynh hoàn thiện hồ sơ gia đình (SĐT đã xác minh) — đồng bộ sang phiếu lead";
export const LY_DO_AUDIT_CON = "Phụ huynh hoàn thiện hồ sơ gia đình (SĐT đã xác minh) — cập nhật bé trên phiếu lead";
export const GHI_CHU_CON_MOI = "Từ hồ sơ gia đình do phụ huynh khai ở cổng.";

// ─── Kiểu ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type LyDoDongBo =
  | "OK"
  | "CO_TAT"
  | "DAU_VAO_KHONG_HOP_LE"
  | "QUA_TRAN"
  | "KHONG_DUOC_PHEP" // tài khoản không đủ điều kiện (vai/khoá/chưa đổi mật khẩu/không tồn tại)
  | "CHUA_XAC_MINH_SDT"
  | "KHONG_CO_HO_SO"
  | "XUNG_DOT"
  | "CHUA_DONG_Y_MUC_DICH"
  | "THAY_DOI_GIUA_CHUNG"
  | "LOI";

export type KetQuaDongBo = { daDongBo: boolean; lyDo: LyDoDongBo };

// ─── Đầu vào (Zod là nguồn kiểu; `.strict()` ⇒ KHÔNG nhận ô ngoài danh sách) ─────────────────────────────────────────────

const chuoi = (max: number) => z.string().trim().max(max);

export const diaChiSchema = z
  .object({ soNha: chuoi(200).nullish(), phuong: chuoi(100).nullish(), thanhPho: chuoi(100).nullish() })
  .strict();

export const conKhaiBaoSchema = z
  .object({
    /** Id nội bộ của W5 để khớp trong một lượt — KHÔNG vào CRM. */
    khoa: chuoi(64).min(1),
    hoTen: chuoi(80).min(1),
    namSinh: z.number().int().min(1920).max(2100).nullish(),
    /** "1".."12" | "mam-non" (cùng mã với Sổ gia đình). */
    lop: z.enum(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "mam-non"]).nullish(),
  })
  .strict();

export const dauVaoDongBoSchema = z
  .object({
    userId: chuoi(64).min(1),
    nguoiLon: z.object({ hoTen: chuoi(80).nullish(), diaChi: diaChiSchema.nullish() }).strict().nullish(),
    con: z.array(conKhaiBaoSchema).max(TRAN_CON_MOI_LUOT).nullish(),
  })
  .strict();

export type DauVaoDongBo = z.infer<typeof dauVaoDongBoSchema>;
export type ConKhaiBao = z.infer<typeof conKhaiBaoSchema>;

// ─── Cổng tài khoản (cổng 3) ────────────────────────────────────────────────────────────────────────────────────────────

export type TaiKhoanDoc = {
  role: string;
  isActive: boolean;
  deletedAt: Date | null;
  accountStatus: string;
  mustChangePassword: boolean;
  phone: string | null;
  phoneVerifiedAt: Date | null;
};

/** Tài khoản PH hợp lệ để chạy nhánh học viên (không cần SĐT xác minh). */
export function taiKhoanDuDieuKien(u: TaiKhoanDoc | null): u is TaiKhoanDoc {
  return !!u && u.role === "PARENT" && u.isActive && !u.deletedAt && u.accountStatus === "ACTIVE" && !u.mustChangePassword;
}

/** SĐT đã chứng minh sở hữu (OTP) — điều kiện duy nhất để khớp lead theo SĐT. */
export function sdtDaXacMinh(u: TaiKhoanDoc): u is TaiKhoanDoc & { phone: string; phoneVerifiedAt: Date } {
  return !!u.phone && !!u.phoneVerifiedAt;
}

// ─── Chọn lead (cổng 5–6) ───────────────────────────────────────────────────────────────────────────────────────────────

export type UngVienLead = {
  id: string;
  status: string;
  createdAt: Date;
  familyConsentStage: string | null;
  /** Lead đã nối `Student` có `parentUserId` KHÁC người đang đồng bộ (và không rỗng). */
  thuocTaiKhoanKhac: boolean;
};

export type KetQuaChonLead =
  | { kieu: "KHONG_CO_HO_SO" }
  | { kieu: "XUNG_DOT" }
  | { kieu: "CHON"; lead: UngVienLead };

/**
 * Hợp nhất AN TOÀN: đúng MỘT lead đang mở, không thuộc tài khoản khác. Mọi trường hợp còn lại không ghi dữ liệu.
 * (Lead «đã mất» không nhận dữ liệu; chỉ lead mở được xét — cùng tinh thần `findRecentDuplicate`: mở thắng.)
 */
export function chonLead(ungVien: readonly UngVienLead[]): KetQuaChonLead {
  if (ungVien.length === 0) return { kieu: "KHONG_CO_HO_SO" };
  const moi = [...ungVien].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const mo = moi.filter((l) => l.status !== "DA_MAT");
  if (ungVien.length > TRAN_UNG_VIEN) return { kieu: "XUNG_DOT" };
  if (moi.some((l) => l.thuocTaiKhoanKhac)) return { kieu: "XUNG_DOT" };
  if (mo.length >= 2) return { kieu: "XUNG_DOT" };
  if (mo.length === 0) return { kieu: "KHONG_CO_HO_SO" };
  return { kieu: "CHON", lead: mo[0]! };
}

/**
 * Mục đích/đồng ý (cổng 7), tính RIÊNG cho từng nhóm dữ liệu qua `muc` (`MUC_GHI_NGUOI_LON` hoặc `MUC_GHI_CON`).
 * `thuaKe` = kết quả `xetThuaKeBac(phone, null, leadId).kieu`, CHỈ cần khi bậc là `null`.
 * Bậc có giá trị nhưng không nằm trong `muc` ⇒ false. Bậc `null` ⇒ true chỉ khi hồ sơ khác cùng số KHÔNG giữ mức chưa đồng ý.
 */
export function duocGhiVaoCrm(bac: string | null, thuaKe: "KHONG" | "GIU" | "NANG" | null, muc: readonly string[]): boolean {
  if (bac === null) return thuaKe !== null && thuaKe !== "GIU";
  return muc.includes(bac);
}

// ─── Patch người lớn → Lead ─────────────────────────────────────────────────────────────────────────────────────────────

const sach = (v: string | null | undefined): string | null => {
  const s = (v ?? "").trim();
  return s === "" ? null : s;
};

/** Ô PH từ đầu vào (CHỈ ô có giá trị — ô trắng không xoá hồ sơ). Dạng `PhHocVien` để dùng chung `phHvSangLead`/`ghiPhTrongTx`. */
export function oPhTuDauVao(nl: DauVaoDongBo["nguoiLon"]): {
  parentName?: string;
  address?: string;
  ward?: string;
  city?: string;
} {
  const out: { parentName?: string; address?: string; ward?: string; city?: string } = {};
  if (!nl) return out;
  const ten = sach(nl.hoTen);
  if (ten) out.parentName = ten;
  const dc = nl.diaChi;
  if (dc) {
    const so = sach(dc.soNha);
    const phuong = sach(dc.phuong);
    const tp = sach(dc.thanhPho);
    if (so) out.address = so;
    if (phuong) out.ward = phuong;
    if (tp) out.city = tp;
  }
  return out;
}

/** Lọc patch ghi vào Lead về danh sách trắng. Trả cột bị loại để test/QA thấy. */
export function chiGiuCotChoPhep<T extends Record<string, unknown>>(patch: T): { giu: Partial<T>; loai: string[] } {
  const giu: Record<string, unknown> = {};
  const loai: string[] = [];
  for (const [k, v] of Object.entries(patch)) {
    if (COT_LEAD_DUOC_GHI_SET.has(k)) giu[k] = v;
    else loai.push(k);
  }
  return { giu: giu as Partial<T>, loai };
}

// ─── Khớp con trong lead (cổng B3) ──────────────────────────────────────────────────────────────────────────────────────

export type ConTrenLead = {
  id: string;
  fullName: string;
  ageYears: number | null;
  gradeLevel: string | null;
  createdAt: Date;
  /** Đã nối `Student` (học viên chính thức là chủ — CRM-02). */
  daNoiHocVien: boolean;
};

export type KeHoachCon =
  | { kieu: "TAO"; fullName: string; ageYears: number | null; gradeLevel: string | null; note: string }
  | { kieu: "DIEN_TRONG"; id: string; ageYears?: number; gradeLevel?: string }
  | { kieu: "KHONG_DOI" }
  | { kieu: "XUNG_DOT" };

export function tuoiTuNamSinh(namSinh: number | null | undefined, namNay: number): number | null {
  return typeof namSinh === "number" && namSinh >= 1920 && namSinh <= namNay ? namNay - namSinh : null;
}

/**
 * Năm sinh khai có MÂU THUẪN với tuổi đã lưu không. `ageYears` là ảnh chụp tại NĂM TẠO dòng ⇒ năm sinh suy ra = năm tạo − tuổi (không trôi
 * theo năm hiện tại, nên sang năm cùng đầu vào không sinh XUNG_DOT giả). Dung sai ±1 vì tuổi do Sale gõ tay có thể lệch một năm.
 */
export function mauThuanNamSinh(c: { ageYears: number | null; createdAt: Date }, namSinh: number | null | undefined): boolean {
  if (c.ageYears === null || typeof namSinh !== "number") return false;
  return Math.abs(c.createdAt.getUTCFullYear() - c.ageYears - namSinh) > 1;
}

/**
 * Khoá tự nhiên = `chuanTen(fullName)` TRONG CÙNG lead (cùng khoá với đường DISC `keHoachSauNhan` — hai người ghi không đẻ trùng nhau).
 * Năm sinh KHÔNG nằm trong khoá, chỉ dùng phát hiện mâu thuẫn. Không bao giờ đổi `fullName`; không bao giờ ghi đè ô đã có.
 */
export function keHoachChoCon(p: {
  con: ConKhaiBao;
  conTrenLead: readonly ConTrenLead[];
  tenHocVienCuaTaiKhoan: ReadonlySet<string>; // đã `chuanTen`
  namNay: number;
}): KeHoachCon {
  const { con, namNay } = p;
  const khoa = chuanTen(con.hoTen);
  if (!khoa) return { kieu: "KHONG_DOI" };
  if (p.tenHocVienCuaTaiKhoan.has(khoa)) return { kieu: "KHONG_DOI" }; // đã là học viên chính thức của tài khoản
  const gradeLevel = con.lop ? nhanLopTrenPhieu(con.lop === "mam-non" ? "MN" : con.lop) : null;
  const ageYears = tuoiTuNamSinh(con.namSinh, namNay);

  const trung = p.conTrenLead.filter((c) => chuanTen(c.fullName) === khoa);
  if (trung.length === 0) {
    return { kieu: "TAO", fullName: con.hoTen.trim(), ageYears, gradeLevel, note: GHI_CHU_CON_MOI };
  }
  if (trung.length > 1) return { kieu: "XUNG_DOT" }; // đã có nhiều dòng cùng tên: không đoán
  const c = trung[0]!;
  if (c.daNoiHocVien) return { kieu: "KHONG_DOI" };
  if (mauThuanNamSinh(c, con.namSinh)) return { kieu: "XUNG_DOT" };
  const dien: { ageYears?: number; gradeLevel?: string } = {};
  if (c.ageYears === null && ageYears !== null) dien.ageYears = ageYears;
  if ((c.gradeLevel === null || c.gradeLevel.trim() === "") && gradeLevel) dien.gradeLevel = gradeLevel;
  return Object.keys(dien).length === 0 ? { kieu: "KHONG_DOI" } : { kieu: "DIEN_TRONG", id: c.id, ...dien };
}
