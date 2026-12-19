/**
 * HỢP ĐỒNG DÙNG CHUNG của «Góc gia đình» V2 (DISC · Sức khỏe · Tủ sách) — THUẦN, trình duyệt và máy chủ cùng import.
 * Ba chức năng dùng MỘT phiếu nhận quà, MỘT đường cấp quà, MỘT luật đồng ý. Đừng chép lại ở từng chức năng.
 *
 * Luật cứng:
 *  - phiếu CHỈ gồm liên hệ + lựa chọn đồng ý. KHÔNG có trường nào cho câu trả lời DISC, kết quả, BMI, số đo hay dữ liệu của trẻ
 *    (`z.object` gỡ khoá lạ; đừng thêm `.passthrough()`);
 *  - từ chối nhận tư vấn KHÔNG làm mất quà;
 *  - ô tư vấn và ô nhận tin KHÔNG tích sẵn;
 *  - chỉ lead `TU_VAN` (hoặc NULL = lead không đến từ phiếu quà) được tự chia Sale và chạy SLA.
 */
import { z } from "zod";

export const NGUON_QUA = ["disc", "suc-khoe", "tu-sach"] as const;
export type NguonQua = (typeof NGUON_QUA)[number];

// ── Đồng ý ────────────────────────────────────────────────────────────────────

/** Đổi bất kỳ chữ nào trong `VAN_BAN_DONG_Y` thì PHẢI đổi phiên bản. Máy chủ ghi phiên bản này (không tin giá trị do trình duyệt gửi). */
export const PHIEN_BAN_DONG_Y = "ggd-2026-12-02";

/**
 * Phiếu NHẬN QUÀ (Owner 02/12, mục 2): KHÔNG còn ô tích. Nút «Đồng ý và nhận quà» chính là hành động đồng ý; dòng mục đích in NGAY cạnh nút.
 * Dòng mục đích dùng nguyên câu đã duyệt của DISC («Đồng ý và bắt đầu», `VAN_BAN_DONG_Y_BAT_DAU.thongBao`). Đổi chữ ở đây ⇒ đổi `PHIEN_BAN_DONG_Y`.
 */
export const NUT_DONG_Y_NHAN_QUA = "Đồng ý và nhận quà";
export const THONG_BAO_MUC_DICH_NHAN_QUA = "Sata Robo lưu số điện thoại này để cấp hồ sơ và bộ quà cho gia đình.";

export const VAN_BAN_DONG_Y = {
  /** Văn bản NGƯỜI DÙNG THẤY lúc bấm: «<nút> — <dòng mục đích>». Máy chủ ghi nguyên chuỗi này kèm `PHIEN_BAN_DONG_Y`. */
  xuLy: "Đồng ý và nhận quà — Sata Robo lưu số điện thoại này để cấp hồ sơ và bộ quà cho gia đình.",
  nhanTin: "Gửi cho tôi bài viết, hoạt động hay cho bé qua điện thoại / Zalo.",
  tuVan: "Tôi muốn được Sata Robo liên hệ tư vấn khóa học cho con.",
} as const;

export const GIAI_DOAN_LEAD = ["TAI_LIEU", "NHAN_TIN", "TU_VAN"] as const;
export type GiaiDoanLead = (typeof GIAI_DOAN_LEAD)[number];

export function giaiDoanTuDongY(d: { nhanTin: boolean; tuVan: boolean }): GiaiDoanLead {
  if (d.tuVan) return "TU_VAN";
  return d.nhanTin ? "NHAN_TIN" : "TAI_LIEU";
}

/**
 * Gộp lượt gửi mới vào lead đã có. Một lượt KHÔNG tích không phải là rút lại đồng ý ⇒ chỉ NÂNG bậc, không hạ.
 * `cu = null` với lead đã tồn tại nghĩa là lead đang đi luồng tuyển sinh thường ⇒ giữ NULL (không biến thành "chỉ nhận tài liệu").
 */
export function gopGiaiDoan(cu: GiaiDoanLead | null, moi: GiaiDoanLead, laLeadMoi: boolean): GiaiDoanLead | null {
  if (laLeadMoi) return moi;
  if (cu === null) return null;
  return GIAI_DOAN_LEAD.indexOf(moi) > GIAI_DOAN_LEAD.indexOf(cu) ? moi : cu;
}

/** Lead được đi vào quy trình tuyển sinh tự động (chia Sale, nhắc gọi, SLA)? `null` = lead không đến từ phiếu quà. */
export function duocVaoTuyenSinh(giaiDoan: string | null | undefined): boolean {
  return giaiDoan === null || giaiDoan === undefined || giaiDoan === "TU_VAN";
}

/**
 * Mảnh `where` Prisma tương đương `duocVaoTuyenSinh`. ⚠️ Đừng viết `{ familyConsentStage: { notIn: [...] } }`:
 * SQL `NOT IN` loại luôn dòng NULL, tức loại TOÀN BỘ lead thường.
 */
export const LOC_LEAD_VAO_TUYEN_SINH = {
  OR: [{ familyConsentStage: null }, { familyConsentStage: "TU_VAN" }],
};

// ── Phiếu nhận quà ───────────────────────────────────────────────────────────

export const phieuNhanQuaSchema = z.object({
  nguon: z.enum(NGUON_QUA),
  /** Tên phụ huynh — KHÔNG bắt buộc. */
  hoTen: z.string().max(100).nullish(),
  /** Phương thức liên hệ DUY NHẤT bắt buộc. */
  soDienThoai: z.string().max(30),
  dongY: z.object({ xuLy: z.boolean(), nhanTin: z.boolean(), tuVan: z.boolean() }),
  /** Phường/xã — chỉ hỏi khi tích tư vấn, KHÔNG bắt buộc (để chia lead về cơ sở gần nhà). */
  thanhPho: z.string().max(100).nullish(),
  phuong: z.string().max(120).nullish(),
  /** Ngữ cảnh ngắn, vd `ket-qua` — chỉ chữ/số/`:` `-` `_`. */
  nguCanh: z.string().max(40).nullish(),
  /** Ô bẫy chống máy. */
  bay: z.string().max(200).nullish(),
});
export type PhieuNhanQua = z.input<typeof phieuNhanQuaSchema>;

export const DUONG_DAN_API_NHAN_QUA = "/api/goc-gia-dinh/nhan-qua";

export type TruongLoiNhanQua = "hoTen" | "soDienThoai" | "dongY" | "thanhPho" | "phuong" | "khac";
export type PhanHoiNhanQua =
  | { ok: true; /** Trang mở quà, vd `/goc-gia-dinh/qua/disc`. */ duongDanQua: string }
  | { ok: false; loi: { truong: TruongLoiNhanQua; thongBao: string }[] };

// ── Bộ quà ───────────────────────────────────────────────────────────────────

/** `xem` đọc trên web · `in` trang in A4 / lưu PDF · `anh` tải ảnh · `choi` trò chơi trên web. */
export type LoaiMonQua = "xem" | "in" | "anh" | "choi";

export type MonQua = {
  /** Duy nhất trong bộ, dạng slug; thành một phần URL. */
  id: string;
  ten: string;
  /** Một câu, nói đúng thứ phụ huynh sẽ nhận (đừng hứa thứ chưa có). */
  moTa: string;
  loai: LoaiMonQua;
  /** Số trang/thẻ/màn THẬT đang có, vd "30 thử thách" — test của bộ quà đếm lại từ dữ liệu. */
  quyMo: string;
  /**
   * `false` ⇒ món KHÔNG hiện ở lời mời, trang mở quà, và đường dẫn của nó trả 404. Chưa hoàn chỉnh thì để `false`.
   */
  bat: boolean;
};

export type BoQua = {
  nguon: NguonQua;
  ten: string;
  moTa: string;
  phienBan: string;
  mon: readonly MonQua[];
  /**
   * Chữ lời mời / chữ nút quản trị đã sửa. CHỈ `boQuaDeMoiVaCapMoi` gắn (khi có ít nhất một ô được sửa); `null` ở một ô = dùng chữ mặc định.
   * Đi cùng bộ quà để chỗ nào hiện được lời mời thì không thể quên chữ của quản trị.
   */
  loiMoi?: { tieuDe: string | null; moTa: string | null; nutNhan: string | null };
};

export const DUONG_DAN_QUA = (nguon: NguonQua) => `/goc-gia-dinh/qua/${nguon}`;
export const DUONG_DAN_MON_QUA = (nguon: NguonQua, id: string) => `/goc-gia-dinh/qua/${nguon}/${id}`;
