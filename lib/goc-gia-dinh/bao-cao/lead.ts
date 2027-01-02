/**
 * «Góc gia đình» nhìn từ phía QUẢN TRỊ trên một lead — THUẦN (trình duyệt và máy chủ cùng import, Prisma chỉ ở mức KIỂU).
 * Nguồn dữ liệu: `Lead.familyGifts`, `Lead.familyConsentStage`, `Lead.familyConsultConsentAt` + dữ liệu học thử đang có. Không cột mới.
 */
import type { Prisma } from "@prisma/client";
import { GIAI_DOAN_LEAD, NGUON_QUA, duocVaoTuyenSinh, type GiaiDoanLead, type NguonQua } from "../hop-dong";
import { TIEN_TO_LEAD_TAI_KHOAN } from "../qua-tai-khoan-hop-dong";

export const NHAN_NGUON_QUA: Readonly<Record<NguonQua, string>> = { disc: "DISC", "suc-khoe": "Sức khỏe", "tu-sach": "Tủ sách" };

export const NHAN_GIAI_DOAN: Readonly<Record<GiaiDoanLead, string>> = {
  TAI_LIEU: "Chỉ nhận tài liệu",
  NHAN_TIN: "Nhận nội dung",
  TU_VAN: "Đồng ý tư vấn",
};

export const CANH_BAO_CHUA_DONG_Y_TU_VAN = "Phụ huynh chưa đồng ý được tư vấn: hệ thống đang chặn gọi mời học";
/** Đúng những cửa máy chủ chặn (OD-04), cộng nhắn Zalo từ phiếu (chờ Owner xác nhận). */
export const CAC_VIEC_BI_CHAN = "Bị chặn: phân tư vấn viên (tự động lẫn làm tay), tạo việc gọi, đổi bước tuyển sinh (chỉ còn đóng «Đã mất»), xếp học thử, nhắn Zalo từ phiếu.";

export function docGiaiDoan(v: string | null | undefined): GiaiDoanLead | null {
  return GIAI_DOAN_LEAD.find((g) => g === v) ?? null;
}

/** Bộ quà đã cấp, theo thứ tự cố định; giá trị lạ trong cột bị bỏ. */
export function docNguonDaCap(ds: readonly string[] | null | undefined): NguonQua[] {
  return NGUON_QUA.filter((n) => ds?.includes(n));
}

// ── Học thử ──────────────────────────────────────────────────────────────────

const TRANG_THAI_LEAD_HOC_THU: ReadonlySet<string> = new Set(["DA_HEN_HOC_THU", "DANG_HOC_THU", "DA_HOC_THU"]);

/** Mảnh `select` đủ để trả lời «phiếu này có dấu vết học thử không» — không kéo tên hay dữ liệu nào của bé. */
export const CHON_DAU_VET_TRIAL = {
  status: true,
  children: {
    select: {
      trialStatus: true,
      trialEnrollments: { where: { status: { not: "WITHDRAWN" } }, select: { status: true }, take: 1 },
      trialHistory: { where: { attendedCount: { gt: 0 } }, select: { attendedCount: true }, take: 1 },
    },
  },
} satisfies Prisma.LeadSelect;

export type DauVetTrial = {
  status: string;
  children: readonly {
    trialStatus: string;
    trialEnrollments: readonly { status: string }[];
    trialHistory: readonly { attendedCount: number }[];
  }[];
};

/** Trial Lead = phiếu đang ở bậc học thử, HOẶC có bé đã được xếp / đã học thử. Lượt xếp đã rút (`WITHDRAWN`) không tính. */
export function laTrialLead(l: DauVetTrial): boolean {
  if (TRANG_THAI_LEAD_HOC_THU.has(l.status)) return true;
  return l.children.some(
    (c) =>
      c.trialStatus !== "NONE" ||
      c.trialEnrollments.some((e) => e.status !== "WITHDRAWN") ||
      c.trialHistory.some((h) => h.attendedCount > 0),
  );
}

// ── Khối hiển thị trên danh sách + chi tiết lead ─────────────────────────────

export type CotGocGiaDinh = {
  familyGifts: readonly string[] | null;
  familyConsentStage: string | null;
  familyConsultConsentAt: Date | null;
  /** Ba cột chỉ để dựng dòng ở trang chi tiết; nơi gọi không đọc thì dòng đó không hiện. */
  phone?: string;
  eventId?: string | null;
  createdAt?: Date;
};

export type ThongTinGocGiaDinh = {
  /** Nguồn = bộ quà đã cấp. */
  nguon: NguonQua[];
  /** Bộ quà được cộng vào hồ sơ đầu tiên (`familyGifts` cộng dồn theo thứ tự nhận). */
  quaDauTien: NguonQua | null;
  /** Hồ sơ gắn với TÀI KHOẢN phụ huynh nhận quà lúc chưa có số (`TIEN_TO_LEAD_TAI_KHOAN`). */
  tuTaiKhoan: boolean;
  /** Chỉ cờ có / chưa có — không bao giờ mang chính số. */
  coSo: boolean | null;
  taoLuc: string | null;
  /** `null` ⇒ lead thường (cột NULL): KHÔNG gắn nhãn đồng ý. */
  dongY: { ma: GiaiDoanLead | null; nhan: string } | null;
  /** ISO; `null` khi chưa có thời điểm đồng ý tư vấn. */
  tuVanLuc: string | null;
  /** Phải cảnh báo «không gọi mời học». Giá trị lạ cũng cảnh báo (cùng chiều đóng với `duocVaoTuyenSinh`). */
  canhBaoKhongMoiHoc: boolean;
  trialLead: boolean;
};

export function coDauVetGocGiaDinh(l: CotGocGiaDinh): boolean {
  return l.familyConsentStage !== null || docNguonDaCap(l.familyGifts).length > 0;
}

/** `null` ⇒ phiếu không dính gì tới Góc gia đình — màn hình không vẽ thêm gì. */
export function thongTinGocGiaDinh(l: CotGocGiaDinh, trialLead: boolean): ThongTinGocGiaDinh | null {
  if (!coDauVetGocGiaDinh(l)) return null;
  const ma = docGiaiDoan(l.familyConsentStage);
  return {
    nguon: docNguonDaCap(l.familyGifts),
    quaDauTien: NGUON_QUA.find((n) => n === l.familyGifts?.find((g) => NGUON_QUA.some((x) => x === g))) ?? null,
    tuTaiKhoan: l.eventId?.startsWith(TIEN_TO_LEAD_TAI_KHOAN) ?? false,
    coSo: l.phone === undefined ? null : l.phone !== "",
    taoLuc: l.createdAt?.toISOString() ?? null,
    dongY: l.familyConsentStage === null ? null : { ma, nhan: ma ? NHAN_GIAI_DOAN[ma] : "Trạng thái đồng ý không rõ" },
    tuVanLuc: l.familyConsultConsentAt?.toISOString() ?? null,
    canhBaoKhongMoiHoc: !duocVaoTuyenSinh(l.familyConsentStage),
    trialLead,
  };
}

// ── Bộ lọc danh sách lead ────────────────────────────────────────────────────

export type LocGocGiaDinh = { dongY?: GiaiDoanLead; boQua?: NguonQua };

/** Giá trị lạ trên URL ⇒ bỏ qua (không lọc), như các bộ lọc khác của danh sách lead. */
export function docThamSoLoc(p: { dongY?: string; boQua?: string }): LocGocGiaDinh {
  const dongY = docGiaiDoan(p.dongY?.trim());
  const boQua = NGUON_QUA.find((n) => n === p.boQua?.trim());
  return { ...(dongY ? { dongY } : {}), ...(boQua ? { boQua } : {}) };
}

/**
 * Mảnh `where` để nối vào mảng `AND` của danh sách lead. Không chọn gì ⇒ MẢNG RỖNG (lead thường NULL vẫn hiện).
 * ⚠️ CHỈ lọc DƯƠNG (bằng / có chứa). Đừng thêm `notIn` / `not` trên `familyConsentStage`: SQL loại luôn dòng NULL.
 */
export function dieuKienLocGocGiaDinh(loc: LocGocGiaDinh): Prisma.LeadWhereInput[] {
  return [
    ...(loc.dongY ? [{ familyConsentStage: loc.dongY }] : []),
    ...(loc.boQua ? [{ familyGifts: { has: loc.boQua } }] : []),
  ];
}
