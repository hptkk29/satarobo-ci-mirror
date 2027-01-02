/**
 * ĐỐI TÁC NHƯỢNG QUYỀN — luật THUẦN (Owner 10/12/2026 «Hoàn thiện Public Site V3» mục C). Không DB, không React, không env ⇒ client + server + test dùng chung.
 *
 * Owner chốt (10/12): form /nhuong-quyen TÁCH khỏi /api/leads (không tạo Lead tuyển sinh, không chia Sale cơ sở, không cấp mã phụ huynh);
 * hồ sơ TOÀN CỤC Hội sở; xem / xử lý = SUPER_ADMIN + HO_SALE; số liệu trang chỉ lên khi SUPER_ADMIN duyệt; giấy tờ ở kho riêng tư.
 *
 * Quy trình: MOI → XAC_MINH → DANH_GIA → TRAO_DOI → DAM_PHAN → DA_KY, hoặc TU_CHOI (bắt buộc lý do) từ mọi giai đoạn còn mở.
 * Lùi đúng một bậc được (sửa nhầm). DA_KY là đích cuối. TU_CHOI mở lại được (về MOI).
 */
import { z } from "zod";
import { cuaSoNgayHen, KHUNG_GIO, laNgayHopLe } from "@/lib/dau-tu/thuan";

export const GIAI_DOAN = ["MOI", "XAC_MINH", "DANH_GIA", "TRAO_DOI", "DAM_PHAN", "DA_KY", "TU_CHOI"] as const;
export type GiaiDoan = (typeof GIAI_DOAN)[number];

export const NHAN_GIAI_DOAN: Record<GiaiDoan, string> = {
  MOI: "Mới",
  XAC_MINH: "Xác minh",
  DANH_GIA: "Đánh giá",
  TRAO_DOI: "Trao đổi",
  DAM_PHAN: "Đàm phán",
  DA_KY: "Đã ký",
  TU_CHOI: "Từ chối",
};

/** Các giai đoạn theo đường chính (không gồm TU_CHOI). */
const DUONG_CHINH: readonly GiaiDoan[] = ["MOI", "XAC_MINH", "DANH_GIA", "TRAO_DOI", "DAM_PHAN", "DA_KY"];

export const laGiaiDoanMo = (g: GiaiDoan): boolean => g !== "DA_KY" && g !== "TU_CHOI";

/** Đích hợp lệ từ một giai đoạn — nguồn luật DUY NHẤT (server action kiểm lại, màn admin chỉ vẽ nút theo đây). */
export function giaiDoanKeTiep(tu: GiaiDoan): GiaiDoan[] {
  if (tu === "DA_KY") return [];
  if (tu === "TU_CHOI") return ["MOI"];
  const i = DUONG_CHINH.indexOf(tu);
  const ra: GiaiDoan[] = [];
  const sau = DUONG_CHINH[i + 1];
  const truoc = DUONG_CHINH[i - 1];
  if (sau) ra.push(sau);
  if (truoc) ra.push(truoc);
  ra.push("TU_CHOI");
  return ra;
}

export const chuyenHopLe = (tu: GiaiDoan, den: GiaiDoan): boolean => giaiDoanKeTiep(tu).includes(den);

/** Phiên bản văn bản «đồng ý Chính sách bảo mật» chụp kèm hồ sơ. */
export const PHIEN_BAN_DONG_Y = "csbm-bct-2026";

const chuoiNgan = (max: number) => z.string().trim().max(max);

/** Hồ sơ gửi từ form công khai. `website` = honeypot (người thật để trống). */
export const hoSoCongKhaiSchema = z.strictObject({
  hoTen: z.string().trim().min(2).max(100),
  sdt: z.string().trim().min(8).max(20),
  tinh: chuoiNgan(80).optional(),
  ghiChu: chuoiNgan(1000).optional(),
  // Lịch hẹn khách chọn: ngày yyyy-mm-dd trong 60 ngày tới (giờ VN), để trống được.
  ngayGap: z
    .string()
    .refine((v) => {
      const { tu, den } = cuaSoNgayHen();
      return laNgayHopLe(v) && v >= tu && v <= den;
    })
    .optional(),
  khungGio: z.enum(KHUNG_GIO).optional(),
  website: z.string().max(200).optional(),
  dongY: z.literal(true),
  /** Một lần bấm gửi = một eventId (trình duyệt sinh) ⇒ bấm hai lần / mạng gửi lại không tạo hai hồ sơ. */
  eventId: z.string().trim().min(8).max(100),
  timeOnPage: z.number().int().min(0).max(86_400).optional(),
  // Giá trị dài (URL trang có nhiều tham số) KHÔNG làm hỏng cả lần gửi: nhận tới 2000, `locNguonChiTiet` cắt còn 500.
  nguonChiTiet: z.record(z.string().max(40), z.string().max(2000)).optional(),
});
export type HoSoCongKhai = z.infer<typeof hoSoCongKhaiSchema>;

/** Chỉ giữ khoá nguồn biết trước (UTM / landingPage / referrer / mã click) — KHÔNG tạo LeadAttribution / referral / hoa hồng. */
export const KHOA_NGUON_CHI_TIET = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "landingPage", "referrer", "ref", "gclid", "fbclid"] as const;

export function locNguonChiTiet(x: Record<string, string> | undefined): Record<string, string> | null {
  if (!x) return null;
  const ra: Record<string, string> = {};
  for (const k of KHOA_NGUON_CHI_TIET) {
    const v = x[k]?.trim();
    if (v) ra[k] = v.slice(0, 500);
  }
  return Object.keys(ra).length ? ra : null;
}

export const doiGiaiDoanSchema = z
  .strictObject({ id: z.string().min(1).max(40), den: z.enum(GIAI_DOAN), lyDo: chuoiNgan(500).optional() })
  .superRefine((v, ctx) => {
    if (v.den === "TU_CHOI" && (v.lyDo ?? "").length < 5) ctx.addIssue({ code: "custom", path: ["lyDo"], message: "Từ chối phải ghi lý do (ít nhất 5 ký tự)" });
  });

export const giaoNguoiSchema = z.strictObject({ id: z.string().min(1).max(40), nguoiId: z.string().min(1).max(40).nullable() });
export const ghiChuSchema = z.strictObject({ id: z.string().min(1).max(40), noiDung: z.string().trim().min(1).max(2000) });

/** Che SĐT cho danh sách: 0905 *** 456 (nhận dạng chuẩn `84…` lưu trong DB hoặc dạng nội địa). */
export function cheSdt(sdt: string): string {
  const so = sdt.replace(/\D/g, "");
  const s = so.length === 11 && so.startsWith("84") ? `0${so.slice(2)}` : so;
  if (s.length < 7) return "***";
  return `${s.slice(0, 4)} *** ${s.slice(-3)}`;
}

export const LOAI_NHAT_KY = ["TAO", "GUI_LAI", "DOI_GIAI_DOAN", "GIAO", "GHI_CHU", "TAI_LEN_TEP", "TAI_XUONG_TEP", "XOA_TEP"] as const;
export type LoaiNhatKy = (typeof LOAI_NHAT_KY)[number];

export const NHAN_NHAT_KY: Record<LoaiNhatKy, string> = {
  TAO: "Tạo hồ sơ",
  GUI_LAI: "Gửi lại form",
  DOI_GIAI_DOAN: "Đổi giai đoạn",
  GIAO: "Giao người phụ trách",
  GHI_CHU: "Ghi chú",
  TAI_LEN_TEP: "Tải lên giấy tờ",
  TAI_XUONG_TEP: "Tải xuống giấy tờ",
  XOA_TEP: "Xoá giấy tờ",
};
