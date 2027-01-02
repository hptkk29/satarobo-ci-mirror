/**
 * HỢP ĐỒNG «lưu bài DISC vừa làm ở trang công khai vào Sổ gia đình» (Owner 27/12/2026) — THUẦN, trình duyệt và máy chủ cùng import.
 *
 *   POST /api/disc/vao-so
 *     { viec: "doc" }        → thành viên trong Sổ của tài khoản đang đăng nhập (để ba mẹ CHỌN, không tự ghép theo tên)
 *     { viec: "luu", ... }   → máy chủ chấm lại câu trả lời rồi ghi vào Sổ
 *
 *  - Danh tính CHỈ từ phiên; thân không có userId, SĐT, email, điểm hay nhóm (khoá lạ ⇒ từ chối cả yêu cầu).
 *  - Bài «trả lời phẳng» lưu được dưới dạng «chưa xác định được xu hướng nổi trội» (Owner 31/12/2026): không điểm, không nhóm, và chỉ với bản đồng ý có nói tới nó.
 */
import { z } from "zod";
import { baiLamMoiSchema, bacHocSchema, duDu8Schema, type VaiNguoiLam } from "@/lib/disc/tien-trinh/hop-dong";
import { TEN_TOI_DA, taoSoSchema } from "@/lib/disc/so-gia-dinh/validators";
import { HOST_PORTAL } from "@/lib/disc/rieng-tu-duong-dan";
import { urlCongPhuHuynh } from "@/lib/email/mau-goc-gia-dinh/duong-dan-cong";

export const DUONG_DAN_API_VAO_SO = "/api/disc/vao-so";

/** Khoá trong sổ đồng ý `SitePolicyAcceptance`. Đổi bất kỳ chữ nào của {@link VAN_BAN_LUU_VAO_SO} ⇒ PHẢI đổi phiên bản. */
export const DISC_VAO_SO_KEY = "DISC_LUU_VAO_SO";
export const PHIEN_BAN_LUU_VAO_SO = "disc-luu-vao-so-2026-12-27";
/** In NGAY trên nút {@link NUT_LUU_VAO_SO}. */
export const VAN_BAN_LUU_VAO_SO =
  "Bấm nút dưới đây là ba mẹ đồng ý gửi câu trả lời của lượt vừa làm để Sata Robo chấm lại, rồi lưu vào Sổ gia đình của tài khoản đang đăng nhập: tên gọi ba mẹ nhập, vai trong nhà, lớp của con, kết quả bốn nhóm DISC, các câu hỏi đã gặp và ngày lưu. " +
  "Sata Robo không lưu từng câu trả lời, không tự nối kết quả này với hồ sơ học viên và không dùng nó để gọi tư vấn. " +
  "Thời điểm đồng ý được ghi lại kèm địa chỉ mạng và loại trình duyệt. Ba mẹ xoá được kết quả trong Sổ bất cứ lúc nào.";
/**
 * Bản đồng ý CÓ lưu câu trả lời (DISC V3, 30/12/2026): thêm tối đa 10 câu mỗi bài làm căn cứ cho phân tích từng cặp. Ba mẹ không muốn thì dùng nút phụ
 * {@link NUT_CHI_LUU_KET_QUA}, vẫn là bản {@link VAN_BAN_LUU_VAO_SO}: lưu kết quả, không lưu câu trả lời.
 */
export const PHIEN_BAN_LUU_CA_CAU = "disc-luu-vao-so-ca-cau-2026-12-31";
/** Bản trước: chưa nói tới bài chưa rõ xu hướng. Chỉ còn nhận từ tab mở sẵn lúc đổi bản, và chỉ lưu được bài đã có kết quả. */
export const PHIEN_BAN_LUU_CA_CAU_CU = "disc-luu-vao-so-ca-cau-2026-12-30";
export const VAN_BAN_LUU_CA_CAU =
  "Bấm nút dưới đây là ba mẹ đồng ý gửi câu trả lời của lượt vừa làm để Sata Robo chấm lại, rồi lưu vào Sổ gia đình của tài khoản đang đăng nhập: tên gọi, vai trong nhà, lớp của con, kết quả bốn nhóm DISC (hoặc ghi chú «chưa xác định được xu hướng nổi trội» nếu câu trả lời chưa nghiêng rõ), các câu hỏi đã gặp, ngày lưu, và tối đa 10 câu trả lời của mỗi bài để làm căn cứ cho phần phân tích từng cặp trong nhà. " +
  "Sata Robo không tự nối những thông tin này với hồ sơ học viên và không dùng chúng để gọi tư vấn. " +
  "Thời điểm đồng ý được ghi lại kèm địa chỉ mạng và loại trình duyệt. Ba mẹ xoá được câu trả lời và kết quả trong Sổ bất cứ lúc nào.";
export const NUT_LUU_CA_CAU = "Đồng ý và mở bản đồ cả nhà";
export const NUT_CHI_LUU_KET_QUA = "Chỉ lưu kết quả bốn nhóm, không lưu câu trả lời";
/** Độ dài tối đa của tên gọi — đúng luật của Sổ. */
export const TEN_GOI_TOI_DA = TEN_TOI_DA;
export const NUT_LUU_VAO_SO = "Đồng ý và lưu vào Sổ gia đình";

const idSchema = z.string().trim().min(1).max(64);
const tenSchema = z.string().trim().min(1).max(TEN_TOI_DA);
const vaiNguoiLonSchema = taoSoSchema.shape.vaiTroChuSo;
export type VaiNguoiLonSo = z.infer<typeof vaiNguoiLonSchema>;

const chonSchema = z.object({ cach: z.literal("chon"), id: idSchema }).strict();
const nguoiLonSchema = z.discriminatedUnion("cach", [chonSchema, z.object({ cach: z.literal("moi"), ten: tenSchema, vai: vaiNguoiLonSchema }).strict()]);
const beSchema = z.discriminatedUnion("cach", [chonSchema, z.object({ cach: z.literal("moi"), ten: tenSchema }).strict()]);

export const luuVaoSoSchema = z
  .object({
    viec: z.literal("luu"),
    /** Khoá của ĐÚNG lượt làm bài (cùng khoá với `/api/disc/luu`): gửi lại ⇒ không ghi thêm. */
    idempotencyKey: z.string().min(22).max(128).regex(/^[A-Za-z0-9_-]+$/),
    dongY: z.enum([PHIEN_BAN_LUU_VAO_SO, PHIEN_BAN_LUU_CA_CAU, PHIEN_BAN_LUU_CA_CAU_CU]),
    /** Bắt buộc khi có bài của ba/mẹ, hoặc khi tài khoản chưa có Sổ (người này thành chủ sổ). */
    nguoiLon: nguoiLonSchema.optional(),
    baiNguoiLon: baiLamMoiSchema.strict().optional(),
    con: z.object({ ai: beSchema, bacHoc: bacHocSchema, duDu8: duDu8Schema, bai: baiLamMoiSchema.strict() }).strict().optional(),
  })
  .strict()
  .refine((d) => d.baiNguoiLon !== undefined || d.con !== undefined, "Không có bài nào để lưu.")
  .refine((d) => d.baiNguoiLon === undefined || d.nguoiLon !== undefined, "Thiếu người làm bài.");
export type LuuVaoSo = z.infer<typeof luuVaoSoSchema>;

export const yeuCauVaoSoSchema = z.union([z.object({ viec: z.literal("doc") }).strict(), luuVaoSoSchema]);
export type YeuCauVaoSo = z.input<typeof yeuCauVaoSoSchema>;

export type NguoiTrongSo = { id: string; ten: string; laTre: boolean; lop: string | null };
export type SoDeChon = { coSo: boolean; nguoi: NguoiTrongSo[] };
export type DaLuuVaoSo = { nguoiLon: string | null; con: string | null };

export type MaLoiVaoSo =
  /** Chưa đăng nhập / phiên chết / không phải phụ huynh thuần / đang ở cổng học sinh — cùng MỘT mã, không nói lý do. */
  | "CHUA_DANG_NHAP"
  | "QUA_NHIEU_LAN"
  | "DU_LIEU_SAI"
  | "BAI_KHONG_HOP_LE"
  | "KHONG_TIM_THAY"
  | "LOP_KHONG_KHOP"
  | "CAN_NGUOI_LON"
  | "DAY_THANH_VIEN"
  | "QUA_NHIEU_BAI"
  | "CHUA_GHI_DUOC";
export type LoiVaoSo = { ok: false; ma: MaLoiVaoSo; thongBao: string };
export type PhanHoiDocSo = { ok: true; so: SoDeChon } | LoiVaoSo;
export type PhanHoiLuuVaoSo = { ok: true; daLuu: DaLuuVaoSo } | LoiVaoSo;

/** Cách xưng hô đã chọn ở đầu bài → vai gợi ý sẵn trong ô chọn (ba mẹ đổi được). */
export const VAI_SO_TU_XUNG_HO: Readonly<Record<VaiNguoiLam, VaiNguoiLonSo>> = { BO: "bo", ME: "me", ONG: "ong", BA: "ba", KHAC: "nguoi-than" };

/** Sổ gia đình trong Cổng: PROD có host cổng riêng (`/disc`), nơi khác cùng host (`/portal/disc`). */
export function duongSoGiaDinh(host: string | null | undefined): string {
  return urlCongPhuHuynh(host, "/qua-tang")?.startsWith(`https://${HOST_PORTAL}/`) ? `https://${HOST_PORTAL}/disc` : "/portal/disc";
}
