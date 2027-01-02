/**
 * HỢP ĐỒNG «TIẾN TRÌNH DISC» (Progressive Lead Capture, Owner 01/12/2026) — THUẦN, trình duyệt và máy chủ cùng import.
 * Zod là NGUỒN TYPE. Đừng chép lại hình dạng này ở nơi khác.
 *
 * Các bước và API tương ứng. Owner 27/12/2026 đảo thứ tự: giao diện hỏi vai → lớp → khảo sát → KẾT QUẢ rồi mới tới SĐT (bước 1 dưới đây) và email;
 * số thứ tự giữ làm tên bước của API. Trước khi có SĐT, máy khách không gọi bước nào ghi dữ liệu:
 *   1. SĐT         → POST /api/disc/bat-dau     {@link buocBatDauSchema}   (tạo lead NGAY; server đặt cookie httpOnly `sr_disc_tt`)
 *   2. Vai trò     → POST /api/disc/tien-trinh  {@link buocVaiSchema}      (qua cookie; KHÔNG gửi SĐT)
 *   3. Lớp của con → POST /api/disc/tien-trinh  {@link buocLopSchema}      (qua cookie; KHÔNG năm sinh / tên)
 *   4. Khảo sát    → POST /api/disc/bo-de · /ket-qua · /luu — body KHÔNG có `namSinh` / `hoTen`
 *                    ({@link bacHocBoDeSchema}, {@link ketQuaMoiSchema}, {@link luuMoiSchema})
 *   5. Gửi hồ sơ   → POST /api/disc/gui-ho-so (W4) — đọc cookie `sr_disc_hs` do `/luu` đặt; KHÔNG qua `/api/disc/tien-trinh`.
 *                    Phía server, `gui-ho-so` gọi `danhDauDaYeuCauHoSo` (lib/disc/tien-trinh/server.ts) để ghi «đã yêu cầu hồ sơ» lên lead.
 *                    Email gõ vào KHÔNG được ghi thẳng `Lead.email` (CRM-03: chỉ sau khi mở liên kết xác minh, qua `crm-email.ts`).
 *
 * Luật cứng:
 *  - Định danh của lượt này là COOKIE do SERVER giữ — client KHÔNG BAO GIỜ gửi lại SĐT ở các bước sau, và server không tin SĐT/leadId
 *    từ body ở các bước sau. Cookie: httpOnly, SameSite=Lax, ký, hạn ngắn ({@link TUOI_COOKIE_TIEN_TRINH_GIAY}); client không đọc được,
 *    không cần làm gì (fetch cùng nguồn tự gửi kèm).
 *  - Các bước sau CHỈ BỔ SUNG trường còn trống của lead; KHÔNG ghi đè giá trị đã có; KHÔNG tạo lead thứ hai.
 *  - Không có trường nào cho câu trả lời DISC / điểm / tên con / năm sinh con trong tiến trình này (`z.object` gỡ khoá lạ — đừng thêm `.passthrough()`).
 *  - Vai trò là VAI TRÒ (Ba/Mẹ/Ông/Bà/Người thân khác), KHÔNG phải họ tên — không bao giờ vào `Lead.parentName`.
 *  - Lead vẫn ở giai đoạn `TAI_LIEU`: không giao Sale, không `familyConsultConsentAt`.
 *  - Không SĐT/email trong URL, analytics, log. Giao diện KHÔNG được ghi SĐT/email vào event hay query string.
 *  - Phản hồi KHÔNG phân biệt SĐT mới/cũ và KHÔNG nói «lead đã có giá trị khác» (chặn dò hỏi bằng SĐT người khác — bước 1 không có OTP).
 *    Việc «chỉ điền chỗ trống / không ghi đè» là chuyện phía server, không lộ ra phản hồi.
 */
import { z } from "zod";
import { BAC_HOC, type BacHoc } from "@/lib/disc/ho-so";

// ── Đường dẫn & cookie ───────────────────────────────────────────────────────

export const DUONG_DAN_API_BAT_DAU = "/api/disc/bat-dau";
export const DUONG_DAN_API_TIEN_TRINH = "/api/disc/tien-trinh";

/** Tên cookie tiến trình do server đặt/đọc. Client không đọc (httpOnly) — hằng này chỉ để test/server dùng. */
export const COOKIE_TIEN_TRINH = "sr_disc_tt";
/** Hạn cookie tiến trình: 6 giờ — đủ cho một lượt làm khảo sát + gửi hồ sơ, không giữ lâu hơn. */
export const TUOI_COOKIE_TIEN_TRINH_GIAY = 6 * 60 * 60;

/**
 * Cookie ký «phiên NHẬN QUYỀN LỢI» dùng chung của Góc gia đình (P0-04, Coordinator 02/12/2026): mang leadId, đặt bởi phiếu nhận quà MỌI nguồn.
 * CHỈ `/api/goc-gia-dinh/phien` đọc. Tiến trình DISC (`/api/disc/tien-trinh`, `/luu`, `/gui-ho-so`) KHÔNG nhận loại này: bài DISC chỉ nối vào lead
 * đã qua bước SĐT hoặc phiếu quà của DISC (`sr_disc_tt`). Miền ký riêng (`disc-ql.v1.`), hạn 6 giờ như `sr_disc_tt` (không nới).
 */
export const COOKIE_QUYEN_LOI = "sr_ggd_ql";
export const TUOI_COOKIE_QUYEN_LOI_GIAY = 6 * 60 * 60;

/** Cookie ký mang `submissionId` sau `/luu` (httpOnly, SameSite=Lax, 24 giờ). Miền ký riêng, KHÔNG dùng chung với `sr_qua`. */
export const COOKIE_HO_SO = "sr_disc_hs";
export const TUOI_COOKIE_HO_SO_GIAY = 24 * 60 * 60;

// ── Đồng ý ở bước 1 ──────────────────────────────────────────────────────────

/**
 * Văn bản đồng ý của bước SĐT (`BuocSdt`, sau kết quả) — MỘT nguồn cho nút ở giao diện (W1) và dòng ghi vết đồng ý ở máy chủ.
 * Đổi bất kỳ chữ nào ⇒ PHẢI đổi `PHIEN_BAN_DONG_Y_BAT_DAU` (và bản `_KHONG_QUA`). Máy chủ tự ghi phiên bản này, không tin giá trị từ trình duyệt.
 * Không tích tư vấn, không nhận tin: lead ở giai đoạn `TAI_LIEU`.
 */
export const PHIEN_BAN_DONG_Y_BAT_DAU = "disc-bat-dau-2026-12-27";
/** Lượt không kèm bộ quà (quản trị tắt lời mời quà DISC) ⇒ chữ khác ⇒ phiên bản khác. */
export const PHIEN_BAN_DONG_Y_BAT_DAU_KHONG_QUA = "disc-bat-dau-2026-12-27-khong-qua";
export const VAN_BAN_DONG_Y_BAT_DAU = {
  /** Chữ trên nút chính. */
  nut: "Đồng ý và nhận hồ sơ",
  /** Dòng ngắn in NGAY cạnh nút, nói rõ mục đích. */
  thongBao: "Sata Robo lưu số điện thoại này để cấp hồ sơ và bộ quà cho gia đình.",
  thongBaoKhongQua: "Sata Robo lưu số điện thoại này để cấp hồ sơ cho gia đình.",
  /** Lối thoát không cần SĐT. */
  nutChiLamKhaoSat: "Chỉ làm khảo sát",
} as const;

/**
 * U-01 (Owner 07/12/2026): KHÔNG hứa «bộ quà» khi lượt này không cấp quà. `coQua=false` khi cờ Góc gia đình V2 tắt HOẶC quản trị tắt lời mời quà
 * ⇒ văn bản đồng ý không nhắc quà và có PHIÊN BẢN RIÊNG — máy chủ ghi đúng văn bản người dùng thấy (không tin trình duyệt).
 * Từ 27/12 chữ trên nút đổi nên phiên bản `…-2026-12-07-ho-so` cũ không còn phát; bản ghi cũ giữ nguyên.
 */
export function vanBanDongYBatDau(coQua: boolean): { phienBan: string; thongBao: string; nut: string } {
  return coQua
    ? { phienBan: PHIEN_BAN_DONG_Y_BAT_DAU, thongBao: VAN_BAN_DONG_Y_BAT_DAU.thongBao, nut: VAN_BAN_DONG_Y_BAT_DAU.nut }
    : { phienBan: PHIEN_BAN_DONG_Y_BAT_DAU_KHONG_QUA, thongBao: VAN_BAN_DONG_Y_BAT_DAU.thongBaoKhongQua, nut: VAN_BAN_DONG_Y_BAT_DAU.nut };
}

/** Câu điều kiện in TRƯỚC ô SĐT ở bước 1 và đầu trang giới thiệu. V2 tắt: câu Owner chốt 07/12/2026. */
export function dieuKienNhanHoSo(coQua: boolean): string {
  return coQua
    ? "Để nhận hồ sơ Robot tính cách và bộ quà cho gia đình, ba mẹ đăng ký bằng số điện thoại."
    : "Để nhận hồ sơ Robot tính cách của gia đình, vui lòng nhập số điện thoại của bạn.";
}

// ── Vai trò người làm khảo sát ───────────────────────────────────────────────

/** Ba=BO · Mẹ=ME · Ông=ONG · Bà=BA · Người thân khác=KHAC. `BO|ME` trùng giá trị của `DiscSubmission.consentSubjectRole`. */
export const VAI_NGUOI_LAM = ["BO", "ME", "ONG", "BA", "KHAC"] as const;
export type VaiNguoiLam = (typeof VAI_NGUOI_LAM)[number];

/** Nhãn hiển thị cho thẻ chọn vai (một nguồn cho UI và email). */
export const NHAN_VAI_NGUOI_LAM: Readonly<Record<VaiNguoiLam, string>> = Object.freeze({
  BO: "Ba",
  ME: "Mẹ",
  ONG: "Ông",
  BA: "Bà",
  KHAC: "Người thân khác",
});

// ── Bước 1 · SĐT ─────────────────────────────────────────────────────────────

/**
 * `dongY` PHẢI là `true`: nút đồng ý chính là hành vi đồng ý (không còn checkbox). Người chỉ làm bài và xem kết quả
 * KHÔNG gọi API này. Văn bản + phiên bản đồng ý do SERVER ghi ({@link PHIEN_BAN_DONG_Y_BAT_DAU}).
 */
export const buocBatDauSchema = z.object({
  /** Phương thức liên hệ DUY NHẤT của bước này. Không họ tên, không email, không địa chỉ. */
  soDienThoai: z.string().max(30),
  dongY: z.literal(true),
  /** Ô bẫy chống máy (giữ ẩn, luôn rỗng với người thật). */
  bay: z.string().max(200).nullish(),
});
export type BuocBatDau = z.input<typeof buocBatDauSchema>;

// ── Bước 2 · Vai trò ─────────────────────────────────────────────────────────

export const buocVaiSchema = z.object({
  buoc: z.literal("VAI"),
  vai: z.enum(VAI_NGUOI_LAM),
});
export type BuocVai = z.input<typeof buocVaiSchema>;

// ── Bước 3 · Lớp của con ─────────────────────────────────────────────────────

/** "MN" hoặc "1".."12" — đúng `BAC_HOC` của `lib/disc/ho-so.ts`. KHÔNG năm sinh, KHÔNG tên con. */
export const bacHocSchema = z.enum(BAC_HOC);
export type { BacHoc };

export const buocLopSchema = z.object({
  buoc: z.literal("LOP"),
  bacHoc: bacHocSchema,
});
export type BuocLop = z.input<typeof buocLopSchema>;

/** Một endpoint `/api/disc/tien-trinh` nhận MỘT trong hai bước, phân biệt bằng `buoc`. */
export const buocTienTrinhSchema = z.discriminatedUnion("buoc", [buocVaiSchema, buocLopSchema]);
export type BuocTienTrinh = z.input<typeof buocTienTrinhSchema>;

// ── Bước 4 · Khảo sát (đổi hợp đồng cũ) ──────────────────────────────────────
// Hồ sơ rút gọn: con chỉ có `bacHoc`. KHÔNG `namSinh`, KHÔNG `hoTen` của con; ba/mẹ chỉ có `vai` (không họ tên, không năm sinh).
// Máy chủ vẫn ĐỌC được body cũ (còn `namSinh`/`hoTen`) cho client cũ; client MỚI không gửi, và máy chủ không bao giờ điền năm sinh giả.

/** `POST /api/disc/bo-de` — phát bộ đề. `HS` bắt buộc `bacHoc`; `PH` không cần. */
export const bacHocBoDeSchema = z.object({
  vai: z.enum(["PH", "HS"]),
  bacHoc: bacHocSchema.optional(),
  /** CHỈ có nghĩa ở lớp 3 — xem {@link duDu8Schema}. */
  duDu8: z.boolean().optional(),
});
export type BacHocBoDe = z.input<typeof bacHocBoDeSchema>;

/**
 * LỚP 3 — «con đã đủ 8 tuổi chưa?» (Owner 02/12). Chỉ MỘT câu có/không, KHÔNG năm sinh, KHÔNG ngày sinh. Đi thẳng vào nhánh ADR-002 hiện có:
 *  - `false` ⇒ bộ quan sát MN (người lớn trả lời hộ) — đúng như hôm nay với năm sinh = năm nay − 7;
 *  - `true` hoặc KHÔNG CÓ ⇒ bộ TH tự làm (mặc định khi không khai).
 * Client chỉ hỏi và gửi khi `bacHoc === "3"`; gửi cho lớp khác thì máy chủ BỎ QUA (không đổi bộ đề). Phải gửi CÙNG giá trị ở `bo-de`, `ket-qua`, `luu`
 * (máy chủ chọn lại bộ đề ở mỗi nơi và đối chiếu `maBoDe`).
 */
export const duDu8Schema = z.boolean().optional();

/** Một bài làm: mã bộ đề do `bo-de` phát + câu trả lời thô (id câu → giá trị). */
export const baiLamMoiSchema = z.object({
  maBoDe: z.string().min(1).max(40),
  traLoi: z.record(z.string().min(1).max(40), z.number().finite().min(-1000).max(1000)),
});

/** `POST /api/disc/ket-qua` (kết quả NGAY, không lưu DB, không SĐT). `strict`: khoá lạ ⇒ 400. */
export const ketQuaMoiSchema = z
  .object({
    con: z.object({ bacHoc: bacHocSchema, duDu8: duDu8Schema }).strict(),
    bai: z.object({ phuHuynh: baiLamMoiSchema.strict(), hocSinh: baiLamMoiSchema.strict() }).strict(),
  })
  .strict();
export type KetQuaMoi = z.input<typeof ketQuaMoiSchema>;

/**
 * `POST /api/disc/luu` — LƯU bài (tạo hồ sơ DISC). Gọi khi làm xong (đã có SĐT từ bước 1) hoặc, ở đường «Chỉ làm khảo sát», đúng lúc người
 * dùng bấm «Gửi hồ sơ cho tôi» (mặc định nghiêm: KHÔNG ghi DB trước đó — chờ Owner xác nhận).
 *  - KHÔNG có `soDienThoai`: có cookie `sr_disc_tt` ⇒ máy chủ lấy SĐT/lead từ lead của cookie (chỉ NỐI `leadId`, KHÔNG tạo/ghi đè lead);
 *    không có cookie ⇒ bài không SĐT (không lead, không nhận về tài khoản).
 *  - `vai` = vai của người làm khảo sát (năm giá trị) — chỉ để ghi vết đồng ý, KHÔNG phải họ tên.
 *  - Thành công ⇒ máy chủ đặt cookie httpOnly {@link COOKIE_HO_SO} mang `submissionId` cho `/api/disc/gui-ho-so`.
 *  - `idempotencyKey`: 22–128 ký tự `[A-Za-z0-9_-]` do client sinh MỘT lần cho lượt này (bấm lại = cùng bản ghi).
 *  - Phản hồi: `{ ok:true, submissionId, maNhan, thongBao, baoCao: BaoCaoSauLuu }` | `{ ok:false, loi, chiTiet? }` (HF5 F4: đã gỡ `tokenTai`).
 *    (Luồng mới `maNhan = null`.) Từ 02/12: bài mà một phía «trả lời phẳng» (HL-1) KHÔNG còn bị từ chối — `/luu` LƯU được, phía đó mang
 *    `baoCao.<người>.loai = "GIOI_HAN"` (không điểm). Chỉ lỗi thật (câu thiếu / giá trị sai / bộ đề không khớp / hạ tầng) mới ra `ok:false`.
 *    ⇒ Bước 5 của giao diện CHỈ chặn khi `ok:false`; một phía GIOI_HAN vẫn «hoàn thành» và vẫn gửi được hồ sơ.
 */
export const luuMoiSchema = z.object({
  idempotencyKey: z.string().min(22).max(128).regex(/^[A-Za-z0-9_-]+$/),
  vai: z.enum(VAI_NGUOI_LAM),
  bacHoc: bacHocSchema,
  /** Chỉ ở lớp 3: xem {@link duDu8Schema}. */
  duDu8: duDu8Schema,
  bai: z.object({ phuHuynh: baiLamMoiSchema, hocSinh: baiLamMoiSchema }),
  dongY: z.object({ xuLyHoSo: z.literal(true) }),
  chienDich: z.string().max(40).optional(),
});
export type LuuMoi = z.input<typeof luuMoiSchema>;

// ── LOẠI BÁO CÁO · TẦNG · BÁO CÁO GIỚI HẠN (Owner 02/12: MỌI bài đầy đủ đều có báo cáo) ───────────────────────────────────────────────────────────
// Một lớp PHÂN LOẠI THUẦN đặt trên kết quả chấm; engine, cách chấm, ngưỡng KHÔNG đổi. Cùng một hàm (`lib/disc/phan-loai-bao-cao.ts`) cho màn web, `/luu`,
// `/disc/xem`, cổng phụ huynh và PDF: nơi nào cũng đọc `loai` + `tang`, KHÔNG tự suy lại từ điểm.

/**
 * Tầng của MỘT người (ba/mẹ hoặc con). Thứ tự mảng = thứ tự hiển thị. ƯU TIÊN khi phân loại (`lib/disc/phan-loai-bao-cao.ts`, khớp `docTheoDiem`):
 * không có điểm hợp lệ vì «trả lời phẳng» ⇒ PHAN_HOA_THAP; điểm cao nhất < 50 ⇒ DIEM_THAP (thắng cả phổ đều); rồi CAN_BANG (đều) · KET_HOP (pha) · NOI_BAT (đơn).
 */
export const TANG_BAO_CAO = ["NOI_BAT", "KET_HOP", "CAN_BANG", "DIEM_THAP", "PHAN_HOA_THAP"] as const;
export type TangBaoCao = (typeof TANG_BAO_CAO)[number];

/** `DAY_DU`: có điểm hợp lệ (bốn tầng đầu). `GIOI_HAN`: chỉ tầng PHAN_HOA_THAP — KHÔNG điểm, KHÔNG Robot, KHÔNG nhận định, KHÔNG bắt làm lại. */
export const LOAI_BAO_CAO = ["DAY_DU", "GIOI_HAN"] as const;
export type LoaiBaoCao = (typeof LOAI_BAO_CAO)[number];

/** Vì sao báo cáo bị GIỚI HẠN. Hiện chỉ một: hầu hết câu chọn mức giữa (hàng rào HL-1 của engine). GIA_TRI_KHONG_HOP_LE / THIEU_CAU_TRA_LOI vẫn là TỪ CHỐI. */
export const LY_DO_GIOI_HAN = ["TRA_LOI_PHANG"] as const;
export type LyDoGioiHan = (typeof LY_DO_GIOI_HAN)[number];

/**
 * Id gợi ý CHUNG (không khoá theo nhóm trội, mọi độ tuổi) — chữ lấy NGUYÊN VĂN từ văn bản đã duyệt trong repo
 * (`DIEN_GIAI.DEU.cauHoiToiNay`, `lib/disc/engine-goc/config/disc-dien-giai.ts`, đại từ thay bằng `thayChuThe` của engine). Chỉ tầng DIEM_THAP và GIOI_HAN
 * mang `goiY`; CAN_BANG đã có đúng ba câu này trong khối «3 câu để hỏi con tối nay» của engine (không bày hai lần); NOI_BAT / KET_HOP giữ phần theo nhóm
 * của engine nên `goiY` rỗng.
 */
export const ID_GOI_Y_CHUNG = ["TRO_CHUYEN_1", "TRO_CHUYEN_2", "TRO_CHUYEN_3"] as const;
export type IdGoiYChung = (typeof ID_GOI_Y_CHUNG)[number];

/** Phân loại báo cáo của MỘT người — thứ DUY NHẤT được lưu để biết bài này ra báo cáo loại nào. */
export const phanLoaiBaoCaoSchema = z.discriminatedUnion("loai", [
  z.object({
    loai: z.literal("DAY_DU"),
    tang: z.enum(["NOI_BAT", "KET_HOP", "CAN_BANG", "DIEM_THAP"]),
    goiY: z.array(z.enum(ID_GOI_Y_CHUNG)).max(3),
  }),
  z.object({
    loai: z.literal("GIOI_HAN"),
    tang: z.literal("PHAN_HOA_THAP"),
    lyDo: z.enum(LY_DO_GIOI_HAN),
    goiY: z.array(z.enum(ID_GOI_Y_CHUNG)).max(3),
  }),
]);
export type PhanLoaiBaoCao = z.infer<typeof phanLoaiBaoCaoSchema>;

/** Gợi ý đã có chữ (máy chủ gắn khi trả cho trình duyệt; chữ từ văn bản đã duyệt, đại từ đã thay theo người đọc). */
export type GoiYChungCoChu = { id: IdGoiYChung; noiDung: string };

/**
 * Nội dung báo cáo GIỚI HẠN do máy chủ dựng (trình duyệt vẽ nguyên văn, KHÔNG tự thêm lời):
 *  - nói thẳng độ tin cậy thấp và lý do (`lyDo`), không gán Robot, không điểm như hồ sơ, không kết luận về người;
 *  - `luuY`: câu trung thực «chưa đủ để chọn ra nhóm nổi», KHÔNG bắt làm lại;
 *  - phần so sánh ba/mẹ–con BỊ BỎ khi một phía giới hạn.
 */
export type NoiDungGioiHan = { tieuDe: string; lyDo: string; luuY: string; goiY: GoiYChungCoChu[] };

/** Phân loại của hai người sau khi lưu — `/api/disc/luu` trả kèm để màn 5 và email biết loại báo cáo mà KHÔNG chấm lại. */
export type BaoCaoSauLuu = { phuHuynh: PhanLoaiBaoCao; hocSinh: PhanLoaiBaoCao };

/** Email dùng chung (W4 `gui-ho-so`): cắt khoảng trắng, chữ thường, tối đa 254. */
export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

// ── Phản hồi ─────────────────────────────────────────────────────────────────

/**
 * Kiểu lỗi NÓI THẬT — giao diện chọn lời theo `kieu`, KHÔNG được báo thành công khi `ok:false`:
 *  - `DU_LIEU_KHONG_HOP_LE` (400): kèm `truong` — sửa rồi gửi lại.
 *  - `PHIEN_KHONG_CO` (401): thiếu/hết hạn/sai chữ ký cookie ⇒ bước này CHƯA được lưu. UI vẫn cho làm khảo sát tiếp (không mất bài),
 *    nhưng KHÔNG nói «đã lưu»; muốn lưu thì quay lại bước 1.
 *  - `QUA_NHIEU_YEU_CAU` (429): thử lại sau.
 *  - `YEU_CAU_KHONG_HOP_LE` (403/400): gọi từ ngoài trang của mình.
 *  - `BODY_QUA_LON` (413).
 *  - `CHUA_LUU_DUOC` (503): máy chủ bận/lỗi — CHƯA lưu; cho thử lại, không nói đã lưu.
 *  - 404 rỗng (không phải JSON): tính năng đang tắt — coi như không có API (UI rơi về «Chỉ làm khảo sát»).
 */
export type KieuLoiTienTrinh =
  | "DU_LIEU_KHONG_HOP_LE"
  | "PHIEN_KHONG_CO"
  | "QUA_NHIEU_YEU_CAU"
  | "YEU_CAU_KHONG_HOP_LE"
  | "BODY_QUA_LON"
  | "CHUA_LUU_DUOC";

export type TruongLoiTienTrinh = "soDienThoai" | "dongY" | "vai" | "bacHoc" | "khac";

export type LoiTienTrinh = {
  ok: false;
  kieu: KieuLoiTienTrinh;
  truong?: TruongLoiTienTrinh;
  /** Lời tiếng Việt hiển thị thẳng cho người dùng. KHÔNG chứa SĐT/email. */
  thongBao: string;
};

/** Bước 1 xong: lead đã tồn tại (mới hoặc cũ — KHÔNG phân biệt) và cookie `sr_disc_tt` đã được đặt. */
export type PhanHoiBatDau = { ok: true; buocTiep: "VAI" } | LoiTienTrinh;

/**
 * Bước 2/3 xong. `ok:true` KHÔNG nói đã ghi hay giữ nguyên giá trị cũ của lead: UI cứ đi tiếp.
 * Lớp (bước 3) không lưu vào CRM — chỉ dùng để chọn bộ đề; đi vào bài khi `/luu`.
 */
export type PhanHoiTienTrinh = { ok: true; buoc: BuocTienTrinh["buoc"] } | LoiTienTrinh;

export const NHAN_HIEN_THI_LOI: Readonly<Record<KieuLoiTienTrinh, string>> = Object.freeze({
  DU_LIEU_KHONG_HOP_LE: "Thông tin chưa đúng. Anh chị kiểm tra lại giúp Sata Robo nhé.",
  PHIEN_KHONG_CO: "Chưa lưu được bước này. Anh chị vẫn làm khảo sát được; muốn nhận hồ sơ thì nhập số điện thoại sau khi xem kết quả.",
  QUA_NHIEU_YEU_CAU: "Anh chị thử lại sau ít phút nhé.",
  YEU_CAU_KHONG_HOP_LE: "Yêu cầu không hợp lệ. Anh chị mở lại trang và gửi lại giúp Sata Robo nhé.",
  BODY_QUA_LON: "Dữ liệu gửi lên quá lớn.",
  CHUA_LUU_DUOC: "Hệ thống đang bận, chưa lưu được. Anh chị thử lại giúp Sata Robo nhé.",
});
