/**
 * Chức danh nhân sự CHUẨN — chọn theo (phòng ban → cấp bậc → loại hợp đồng) rồi chốt ở chức danh — 11/12/2026.
 *
 * Một nơi duy nhất quyết định "chức danh nào được phép" để form tạo/sửa nhân sự không còn
 * ô gõ tay (gốc của "Giáo viên PT" lẫn "Giáo viên Parttime"). Không còn ô "vai trò". Thuần —
 * không đọc DB, test không cần Postgres.
 */

export const CAP_BAC = ["LANH_DAO", "TRUONG_PHONG", "PHO_PHONG", "NHAN_VIEN", "TTS"] as const;
export type CapBacNhanSu = (typeof CAP_BAC)[number];
export const NHAN_CAP_BAC: Record<CapBacNhanSu, string> = {
  LANH_DAO: "Lãnh đạo",
  TRUONG_PHONG: "Trưởng phòng",
  PHO_PHONG: "Phó phòng",
  NHAN_VIEN: "Nhân viên",
  TTS: "Thực tập sinh (TTS)",
};

/** Chức danh có tên riêng (danh sách chốt 10/12/2026). Chức danh còn lại ghép "<cấp bậc> <phòng ban>". */
export const CHUC_DANH = {
  GV_PARTTIME: "Giáo viên Parttime",
  GV_FULLTIME: "Giáo viên Fulltime",
  SALE: "Tư Vấn Tuyển Sinh",
  QUAN_LY_CO_SO: "Quản lý cơ sở",
  TONG_GIAM_DOC: "Tổng Giám đốc",
  KE_TOAN_TRUONG: "Kế toán trưởng",
  PHO_PHONG_DAO_TAO: "Phó phòng Đào tạo",
  PHO_PHONG_CONG_NGHE: "Phó phòng Công Nghệ",
  PHO_PHONG_MARKETING: "Phó phòng Marketing",
} as const;

/** Phòng ban chuẩn (code DepartmentDef) — 6 phòng, chốt 10/12/2026. */
export const PHONG_BAN_CHUAN = [
  { code: "BAN_GIAM_DOC", name: "Ban Giám đốc", displayOrder: 0, isTeaching: false },
  { code: "DAO_TAO", name: "Phòng Đào tạo", displayOrder: 1, isTeaching: true },
  { code: "IT", name: "Phòng Công nghệ", displayOrder: 2, isTeaching: false },
  { code: "MARKETING", name: "Phòng Marketing", displayOrder: 3, isTeaching: false },
  { code: "KINH_DOANH", name: "Phòng Kinh doanh / CSKH", displayOrder: 4, isTeaching: false },
  { code: "KE_TOAN", name: "Phòng Kế toán / HCNS", displayOrder: 5, isTeaching: false },
] as const;

/** Code cũ không còn trong form (giữ trong enum DB — 2-phase, không drop). */
export const PHONG_BAN_NGUNG_DUNG = ["HANH_CHANH_NHAN_SU", "TUYEN_SINH", "GIAO_VU", "GIANG_DAY"] as const;

/** Tên ngắn của phòng, dùng để ghép chức danh ("Nhân viên Marketing"). */
const TEN_NGAN: Record<string, string> = {
  DAO_TAO: "Đào tạo",
  IT: "Công Nghệ",
  MARKETING: "Marketing",
  KINH_DOANH: "Kinh doanh",
  KE_TOAN: "Kế toán",
};

/** Tiền tố ghép chức danh theo cấp bậc. */
const TIEN_TO: Record<CapBacNhanSu, string> = {
  LANH_DAO: "Lãnh đạo",
  TRUONG_PHONG: "Trưởng phòng",
  PHO_PHONG: "Phó phòng",
  NHAN_VIEN: "Nhân viên",
  TTS: "Thực tập sinh",
};

const RIENG: Record<string, Partial<Record<CapBacNhanSu, string>>> = {
  DAO_TAO: { PHO_PHONG: CHUC_DANH.PHO_PHONG_DAO_TAO },
  IT: { PHO_PHONG: CHUC_DANH.PHO_PHONG_CONG_NGHE },
  MARKETING: { PHO_PHONG: CHUC_DANH.PHO_PHONG_MARKETING },
  KINH_DOANH: { NHAN_VIEN: CHUC_DANH.SALE },
  KE_TOAN: { TRUONG_PHONG: CHUC_DANH.KE_TOAN_TRUONG },
};

/** Cấp bậc có trong phòng ban: Ban Giám đốc chỉ Lãnh đạo; các phòng còn lại từ Trưởng phòng trở xuống. */
export function capBacChoPhep(phongBan: string): CapBacNhanSu[] {
  if (phongBan === "BAN_GIAM_DOC") return ["LANH_DAO"];
  return TEN_NGAN[phongBan] ? ["TRUONG_PHONG", "PHO_PHONG", "NHAN_VIEN", "TTS"] : [];
}

/**
 * Chức danh được chọn ở (phòng ban, cấp bậc). `loaiHopDong` chỉ lọc giáo viên:
 * PARTTIME → chỉ "Giáo viên Parttime", FULLTIME → chỉ "Giáo viên Fulltime", chưa chọn/loại khác → cả hai.
 */
export function chucDanhChoPhep(phongBan: string, capBac: CapBacNhanSu, loaiHopDong: string | null): string[] {
  if (!capBacChoPhep(phongBan).includes(capBac)) return [];
  if (phongBan === "BAN_GIAM_DOC") return [CHUC_DANH.TONG_GIAM_DOC, CHUC_DANH.QUAN_LY_CO_SO];
  if (phongBan === "DAO_TAO" && capBac === "NHAN_VIEN") {
    if (loaiHopDong === "PARTTIME") return [CHUC_DANH.GV_PARTTIME];
    if (loaiHopDong === "FULLTIME") return [CHUC_DANH.GV_FULLTIME];
    return [CHUC_DANH.GV_PARTTIME, CHUC_DANH.GV_FULLTIME];
  }
  const rieng = RIENG[phongBan]?.[capBac];
  if (rieng) return [rieng];
  return [`${TIEN_TO[capBac]} ${TEN_NGAN[phongBan]}`];
}

/** Mọi chức danh chuẩn có thể xuất hiện (mọi phòng × cấp × loại hợp đồng). */
export const DANH_SACH_CHUC_DANH: readonly string[] = Array.from(
  new Set(
    PHONG_BAN_CHUAN.flatMap((p) =>
      capBacChoPhep(p.code).flatMap((c) => ["PARTTIME", "FULLTIME", null].flatMap((h) => chucDanhChoPhep(p.code, c, h))),
    ),
  ),
);

/** Cấp bậc đoán từ chức danh sẵn có trong một phòng (mở form sửa nhân sự cũ). `null` = chức danh ngoài danh sách. */
export function capBacTuChucDanh(phongBan: string, chucDanh: string): CapBacNhanSu | null {
  return capBacChoPhep(phongBan).find((c) => chucDanhChoPhep(phongBan, c, null).includes(chucDanh)) ?? null;
}
