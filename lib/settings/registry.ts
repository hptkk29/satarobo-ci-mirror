/**
 * R6-A — Registry tham số vận hành (SystemSetting / CenterSetting).
 *
 * Mỗi key có: schema (Zod, source-of-truth validate), default (giá trị hardcode
 * hiện tại — fallback an toàn), centerOverridable (cho phép override theo cơ sở?).
 * KEY KHÔNG CÓ TRONG REGISTRY → không được ghi (US-R6A-1 AC4).
 *
 * Default lấy đúng giá trị đang hardcode trong code (additive, không đổi hành vi
 * khi DB trống): student.nearEndThreshold=2 (nhắc sale + quản lý; chủ dự án chốt 03/12/2026),
 * class 5–20 (lib/validators/class.ts), shift.toleranceMinutes=5 /
 * emergencyMonthlyLimit=3 (lib/shifts.ts), contact (lib/locations.ts),
 * finance.debtReminderDaysBefore=14 (QĐ-O7), enrollment.suspendMaxMonths=6 (TBD-4).
 */
import { z } from "zod";

// Bộ chính sách hoa hồng chép từ SR.QD.208 — dùng làm GIÁ TRỊ MẶC ĐỊNH khi DB chưa có gì.
// `chinh-sach-hoa-hong.ts` là file THUẦN (không Prisma, không DB) nên import được vào đây
// mà không kéo theo gì.
import { CHINH_SACH_MAC_DINH } from "@/lib/crm/chinh-sach-hoa-hong";
// Danh sách loại thông báo được đẩy Web Push. THUẦN (không DB, không `server-only`).
// Đây là NGUỒN DUY NHẤT của `push.tienToDuocDay.default` — xem chú thích tại key đó.
import { TIEN_TO_MAC_DINH } from "@/lib/push/allowlist";
// Hai TRẦN KỸ THUẬT — neo `max` của schema vào chính chúng, đừng gõ lại số. Cả hai tệp đều
// THUẦN (không `server-only`, không Prisma) nên nhập vào đây không kéo theo gì.
import { TRAN_SO_DOT } from "@/lib/payments/ke-hoach-dot";
// Bảng VAT theo ngày của engine hoa hồng — THUẦN (zod), schema DUY NHẤT dùng cho cả cấu hình lẫn engine.
import { vatTheoNgaySchema } from "@/lib/hoa-hong/tien";
import { TRAN_HOA_HONG_TOI_DA, TRAN_HOA_HONG_TOI_THIEU } from "@/lib/settings/gioi-han-tran-hoa-hong";
import { TRAN_KHOAN_GIAM_MOI_DONG } from "@/lib/orders/giam-gia-dong";
import {
  docKhungGio,
  KHUNG_MAC_DINH,
  TEN_THU,
  THU_KHOA,
  type ThuKhoa,
} from "@/lib/trial/khung-gio-mo-lop";
import {
  CACH_HAP_THU,
  CHINH_SACH_MAC_DINH as UU_DAI_MAC_DINH,
  DOI_TUONG_UU_DAI,
} from "@/lib/orders/chinh-sach-uu-dai";
// AI Lead Gateway (07/11/2026): mặc định + biên của các tham số `ai.*`. THUẦN (không DB, không `server-only`).
import {
  AN_TOAN_CUNG,
  BIEN_CATALOG_MAX_AGE_GIAY,
  BIEN_HEARTBEAT_GIAY,
  MAC_DINH_CAI_DAT,
  TRANG_THAI_CHINH_SACH_DONG_Y,
  kiemMauLinkHoiThoai,
} from "@/lib/ai-lead/hop-dong";
// Góc gia đình V2: hình dạng cấu hình bộ quà (chỉ chứa thứ bị TẮT + chữ lời mời). THUẦN (zod).
import { CAU_HINH_QUA_MAC_DINH, cauHinhQuaSchema } from "@/lib/goc-gia-dinh/cau-hinh/hinh";
import { internalAwards } from "@/components/legacy-laptrinhrobot/_data/awards";
import { gifts } from "@/components/legacy-laptrinhrobot/_data/gifts";
import { commitments } from "@/components/legacy-laptrinhrobot/_data/commitments";

export type SettingGroup =
  | "student"
  | "risk"
  | "class"
  | "shift"
  | "contact"
  | "finance"
  | "enrollment"
  | "crm"
  | "otp"
  | "teacher"
  | "lms"
  | "media"
  | "storage"
  | "public"
  | "content"
  | "cron"
  | "dashboard"
  | "makeup"
  | "chat"
  // Hộp thư đa kênh (site Sale) — công tắc GỬI THẬT của từng kênh ngoài.
  | "inbox"
  // Trục ZaloCRM (máy chủ fork): ánh xạ tổ chức + ngưỡng cảnh báo. TÁCH khỏi
  // "inbox" vì đây là cấu hình của một hệ ngoài, không phải của hộp thư.
  | "zalocrm"
  // Phân quyền xuất dữ liệu — vai nào tải được tệp của màn nào (chốt 27/09/2026).
  | "export"
  // AI Lead Gateway (07/11/2026): ngưỡng vận hành của cổng nhận lead từ AI Messenger (OD-04).
  | "ai-lead"
  | "system";

export interface SettingDef<T = unknown> {
  key: string;
  group: SettingGroup;
  label: string;
  schema: z.ZodType<T>;
  default: T;
  /** true = CenterSetting được override key này; false = chỉ GLOBAL. */
  centerOverridable: boolean;
  /**
   * QUẢN LÝ CƠ SỞ tự sửa được khoá này cho cơ sở mình [25/09/2026].
   *
   * ─────────────────────────────────────────────────────────────────────────────
   * ⚠️ KHÁC `centerOverridable`, VÀ KHÁC CÓ CHỦ ĐÍCH — đừng gộp hai cờ.
   *
   *   · `centerOverridable` trả lời: *"cơ chế có cho cài riêng theo cơ sở không?"*
   *   · `qlcsSuaDuoc`      trả lời: *"AI được bấm vào nó?"*
   *
   * Đo 25/09: tab "Thanh toán" có 13 khoá `centerOverridable`, và bản đầu của quyền
   * `settings:view-center` mở HẾT 13 khoá cho Quản lý cơ sở. Nhưng chốt của chủ dự án
   * (22/09) chỉ nói đúng hai thứ: *"trần số đợt / số ưu đãi thì QLCS chỉnh được"*.
   * Mười một khoá còn lại là chính sách tiền của CÔNG TY — mức ưu đãi anh chị em, dung
   * sai làm tròn khi đối soát, hạn mã QR, số ngày nhắc nợ. Chúng cài riêng được theo cơ
   * sở, nhưng người quyết định là quản trị, không phải giám đốc cơ sở.
   *
   * Chủ dự án mở màn bằng tài khoản QLCS và hỏi ngay: *"setting của admin sao nằm ở
   * QLCS?"* — cấp thừa quyền trên màn tiền không cần ai khai thác mới thành vấn đề.
   *
   * Bỏ trống = `false`: một khoá MỚI không tự chảy về tay QLCS. Mặc định của quyền phải
   * fail-closed.
   */
  qlcsSuaDuoc?: boolean;
  /**
   * TRẦN GIÁ TRỊ mà QUẢN LÝ CƠ SỞ đặt được cho khoá `qlcsSuaDuoc` [chủ dự án chốt 20/10/2026: *"qlcs được nâng tới tối đa 30%, chỉ admin mới nâng hạ bao nhiêu tuỳ chọn"*].
   * Quản trị tối cao KHÔNG bị chặn bởi số này (biên của `schema` mới là biên của họ). Chỉ áp cho khoá số; bỏ trống = QLCS đặt tới hết biên `schema`.
   * Kiểm ở `vuotTranQlcs` (`quyen-co-so.ts`), gọi ở CẢ `setCenterSetting` lẫn `clearCenterSetting`.
   */
  tranQlcs?: number;
  /**
   * Khoá này CHỈ ghi qua MỘT action riêng có cổng DB [PR5c · 05 §2.2c] — `setGlobalSetting`/`setCenterSetting`/`clearCenterSetting` TỪ CHỐI
   * (lỗi `VALIDATION`, trước mọi phép ghi) và màn Cấu hình vận hành chỉ HIỆN giá trị, không vẽ ô sửa (luật 12: ô sửa mà mọi lần bấm đều báo lỗi là lời hứa suông).
   *
   * Lỗ nếu để khoá thường: `saveGlobalSettingAction` nhận BẤT KỲ key nào, `setGlobalSetting` chỉ kiểm `isSuperAdmin` + zod ⇒ đặt "cổng" ở action
   * riêng là vô nghĩa khi đường chung ghi được cùng khoá. Hiện chỉ `hoaHong.kyCutover` (đường ghi: `datMocCutover`, `lib/hoa-hong/cutover.ts`).
   * Bỏ trống = `false`.
   */
  ghiQuaActionRieng?: boolean;
}

function def<T>(d: SettingDef<T>): SettingDef<T> {
  return d;
}

/**
 * Bảy khoá `trial.khungGio.<thu>` — khung giờ mở lớp trải nghiệm của từng thứ.
 *
 * Sinh bằng vòng lặp chứ không gõ tay bảy khối: bảy khối gần giống nhau là bảy chỗ để
 * lệch, và `TEN_THU`/`KHUNG_MAC_DINH` đã là nguồn duy nhất của tên thứ lẫn giá trị mặc
 * định. Khoá khai TƯỜNG MINH ở kiểu trả về để `tsc` vẫn biết đủ bảy khoá.
 */
function khungGioTheoThu(): {
  [K in ThuKhoa as `trial.khungGio.${K}`]: SettingDef<string>;
} {
  const ra = {} as Record<string, SettingDef<string>>;
  for (const thu of THU_KHOA) {
    ra[`trial.khungGio.${thu}`] = def<string>({
      key: `trial.khungGio.${thu}`,
      group: "teacher",
      label:
        `Khung giờ mở lớp trải nghiệm — ${TEN_THU[thu]} ` +
        `(dạng "17:30-21:00", nhiều khung ngăn bằng dấu phẩy; để TRỐNG là ngày đó không mở)`,
      schema: z
        .string()
        .trim()
        .max(120)
        .superRefine((chuoi, ctx) => {
          const doc = docKhungGio(chuoi);
          if (!doc.ok) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: doc.loi });
          }
        }),
      default: KHUNG_MAC_DINH[thu],
      // KHÔNG cho ghi đè theo cơ sở — cùng lý do đã ghi ở `trial.locGvTheoCaLamViec`:
      // đây là LUẬT mở lớp, một cơ sở tự đặt khung riêng thì cùng một thao tác ra hai kết
      // quả tuỳ người đang đứng ở đâu.
      //
      // Còn một lý do KỸ THUẬT quan trọng không kém: form tạo lớp dựng ô chọn khung ở
      // CLIENT từ chính bảy khoá này. Cho ghi đè theo cơ sở là client bày một khung mà
      // server sẽ từ chối ngay sau đó — ô chọn hứa một việc không làm được (luật 12).
      centerOverridable: false,
    });
  }
  return ra as { [K in ThuKhoa as `trial.khungGio.${K}`]: SettingDef<string> };
}

/**
 * Chính sách hoa hồng do người vận hành khai (SR.QD.208).
 *
 * ⚠️ `vaiNhan` là CHUỖI TỰ DO, cố ý: chủ dự án 14/09/2026 yêu cầu "thêm bớt các role
 * nhận hoa hồng riêng chứ không khoá cứng". Ràng vào enum là mỗi vai mới lại phải sửa mã.
 *
 * ⚠️ Zod ở đây chỉ kiểm HÌNH DẠNG. Luật nghiệp vụ — trần tổng theo từng rổ, tỉ lệ 0..1,
 * kiểu "thưởng theo bậc" phải có bậc — nằm ở `kiemChinhSach` trong
 * `lib/crm/chinh-sach-hoa-hong.ts`, và đường ghi phải gọi nó. Nhét luật đó vào đây thì
 * `registry.ts` phải biết trần, mà trần lại chính là một key khác trong cùng registry.
 */
const chinhSachHoaHongSchema = z.array(
  z.object({
    ma: z.string().min(1).max(60),
    ten: z.string().min(1).max(200),
    suKien: z.enum(["HOC_VIEN_MOI", "TAI_TUC", "CHUYEN_TRUNG_TAM", "BAN_THIET_BI"]),
    loaiDon: z.enum(["TAT_CA", "COURSE", "PRODUCT"]),
    kieuTinh: z.enum(["PHAN_TRAM", "SO_TIEN_CO_DINH", "THUONG_THEO_BAC"]),
    // MỘT chính sách mang NHIỀU khoản (vai × giá trị) — gom "học viên mới" từ 5 dòng
    // rời thành 1 quyết định. Tỉ lệ nằm trên TỪNG khoản vì công văn cho mỗi vai một mức.
    khoan: z
      .array(z.object({ vaiNhan: z.string().min(1).max(60), giaTri: z.number().min(0) }))
      .max(30),
    bac: z
      .array(
        z.object({
          nguong: z.number().min(0),
          thuong: z.number().min(0),
          danhHieu: z.string().max(40).optional(),
        }),
      )
      .optional(),
    nguon: z.string().max(300).optional(),
    ghiChu: z.string().max(2000).optional(),
    bat: z.boolean(),
  }),
);

const proposalWindowSchema = z
  .object({
    fromDay: z.number().int().min(1).max(28),
    toDay: z.number().int().min(1).max(28),
  })
  .refine((v) => v.fromDay <= v.toDay, {
    message: "fromDay phải ≤ toDay",
    path: ["fromDay"],
  });

// ── Nội dung chính sách marketing (group "content") — shape khớp _data/* ──
const internalAwardsSchema = z.object({
  totalValue: z.string(),
  perYear: z.number(),
  perEvent: z.string(),
  description: z.string(),
  prizes: z.array(
    z.object({
      rank: z.union([z.number(), z.string()]),
      icon: z.string(),
      name: z.string(),
      reward: z.string(),
      note: z.string(),
    }),
  ),
});

const giftsSchema = z.array(
  z.object({
    id: z.number(),
    icon: z.string(),
    title: z.string(),
    value: z.string(),
    description: z.string(),
  }),
);

const commitmentsSchema = z.array(
  z.object({
    id: z.number(),
    icon: z.string(),
    title: z.string(),
    description: z.string(),
  }),
);

/**
 * Bảng key cấu hình. Thêm key mới = thêm 1 entry ở đây (schema + default).
 */
export const SETTINGS = {
  "student.nearEndThreshold": def({
    key: "student.nearEndThreshold",
    group: "student",
    label: "Ngưỡng 'sắp hết khóa' (số buổi còn lại)",
    schema: z.number().int().min(1).max(50),
    default: 2,
    centerOverridable: true,
  }),
  "shift.toleranceMinutes": def({
    key: "shift.toleranceMinutes",
    group: "shift",
    label: "Dung sai chấm công (phút)",
    schema: z.number().int().min(0).max(120),
    default: 5,
    centerOverridable: true,
  }),
  "shift.emergencyMonthlyLimit": def({
    key: "shift.emergencyMonthlyLimit",
    group: "shift",
    label: "Quota đăng ký ca khẩn cấp / tháng",
    schema: z.number().int().min(0).max(31),
    default: 3,
    centerOverridable: true,
  }),
  "shift.proposalWindow": def({
    key: "shift.proposalWindow",
    group: "shift",
    label: "Cửa sổ đăng ký ca tháng sau (ngày trong tháng)",
    schema: proposalWindowSchema,
    default: { fromDay: 25, toDay: 28 },
    centerOverridable: true,
  }),
  // 15/09/2026 — TRẦN % GIẢM GIÁ cho MỘT khoản trên một dòng đơn. Chủ dự án:
  // "quy định lại mức giảm % tối đa là 50% và phần này cũng nên set ở trong cấu hình
  // vận hành luôn."
  //
  // ⚠️ Đây là CẤU HÌNH, không phải hằng số — cùng bài học với
  // `crm.commissionMaxTotalRate` (27/08): hằng `TRAN_PHAN_TRAM_MAC_DINH` trong
  // `lib/orders/giam-gia-dong.ts` chỉ còn là mặc định cho code THUẦN. Mọi đường chạm
  // DB được PHẢI `getSetting` rồi TRUYỀN VÀO `tienDon`/`gopGiamGia` — không thì người
  // vận hành nới trần ở màn này mà đường ghi vẫn chặn theo số cũ, và không lỗi nào báo.
  // Tham số ấy cố ý KHÔNG có mặc định để `tsc` liệt kê hết chỗ gọi (luật 7).
  //
  // ⚠️ KHÔNG `centerOverridable`: đây là mức TRẦN quản trị, không phải một chương trình
  // khuyến mãi. Cho mỗi cơ sở tự nới trần là mỗi cơ sở một mức bớt tối đa, và kế toán
  // không còn MỘT con số để đối. Ưu đãi khác nhau theo cơ sở thì khai ở từng khoản
  // giảm trên dòng đơn — chỗ đó vốn đã tự do.
  //
  // Chặn dưới 1%: trần 0 nghĩa là MỌI khoản % âm thầm thành 0đ, người bán gõ 10% mà
  // khách không được bớt gì. Muốn cấm hẳn giảm theo % thì đó là một quyết định khác,
  // cần một cái công tắc nói đúng tên nó, không phải hạ trần về 0.
  // ═══════════════════════════════════════════════════════════════════════════
  // TRẦN SỐ ĐỢT + TRẦN SỐ ƯU ĐÃI — chủ dự án chốt 22/09/2026.
  //
  // Vượt trần thì đơn VẪN LƯU ĐƯỢC nhưng vào hàng chờ Quản lý cơ sở duyệt, và KHÔNG xuất
  // được mã QR cho tới khi duyệt. Đó là lý do hai số này là THAM SỐ chứ không phải hằng:
  // ngưỡng ở đây là CHÍNH SÁCH (người vận hành đổi), còn `TRAN_SO_DOT` /
  // `TRAN_KHOAN_GIAM_MOI_DONG` là TRẦN KỸ THUẬT (mã không chịu nổi quá số đó).
  //
  // ⚠️ `max` của schema NEO VÀO CHÍNH HẰNG KỸ THUẬT, không gõ lại số. Ngưỡng chính sách
  // phải nằm BÊN TRONG trần kỹ thuật; khai `max: 12` bằng tay là hai con số sống song song
  // và sẽ lệch lần đầu ai đó đổi hằng.
  //
  // ⚠️ `centerOverridable: true` — KHÁC `orders.maxDiscountPercent` ngay dưới, và khác có
  // lý do. Trần % là mức BỚT TIỀN tối đa, kế toán cần MỘT con số để đối. Hai số này không
  // nói về mức bớt, chúng nói về ĐỘ PHỨC TẠP của một đơn mà cơ sở tự gánh hậu quả (đợt
  // càng nhiều thì càng nhiều lần đối soát). Chủ dự án chốt 22/09 cho QLCS tự chỉnh.
  //
  // ⚠️ ÁP CHO MỌI ĐƠN, không chia "đơn cũ / đơn mới". Đề xuất ban đầu của tôi là chỉ áp đơn
  // mới để khỏi làm kẹt đơn đang chạy — phép đo prod 23/09 bác nó: phân bố số đợt là
  // 1×1 · 2×3 · 4×2, **0 đơn vượt trần 4**, và 1 đơn duy nhất vượt trần ưu đãi thì vẫn
  // đang `PENDING_PAYMENT`. Không có đơn cũ nào để bảo vệ ⇒ giữ hai chế độ là giữ một
  // nhánh mã không ai đi qua.
  "orders.maxInstallments": def({
    // ⚠️ MỘT TRONG ĐÚNG HAI KHOÁ mà Quản lý cơ sở tự sửa được (chốt 22/09/2026).
    // Xem chú thích của `qlcsSuaDuoc` để biết vì sao nó khác `centerOverridable`.
    qlcsSuaDuoc: true,
    key: "orders.maxInstallments",
    group: "finance",
    label: "Số đợt tối đa mỗi con (không tính cọc)",
    schema: z.number().int().min(1).max(TRAN_SO_DOT),
    default: 4,
    centerOverridable: true,
  }),
  "orders.maxDiscountItems": def({
    // ⚠️ Khoá thứ HAI và là khoá CUỐI mà QLCS sửa được. Thêm khoá thứ ba vào đây là mở
    // thêm một quyết định tiền cho cấp cơ sở — phải có chốt, không "tiện tay".
    qlcsSuaDuoc: true,
    key: "orders.maxDiscountItems",
    group: "finance",
    label: "Số ưu đãi tối đa trên một dòng đơn",
    schema: z.number().int().min(1).max(TRAN_KHOAN_GIAM_MOI_DONG),
    default: 1,
    centerOverridable: true,
  }),
  "orders.maxDiscountPercent": def({
    key: "orders.maxDiscountPercent",
    group: "finance",
    label: "Trần % giảm giá mỗi khoản trên dòng đơn",
    schema: z.number().int().min(1).max(100),
    default: 50,
    centerOverridable: false,
  }),
  // ── TRẦN TỔNG % GIẢM CỦA DÒNG THEO PHẠM VI HỌC [chủ dự án chốt 20/10/2026, trong chat] ─────────────────────────────
  //
  // *"trần mức giảm thì để max 25% mà cho qlcs tự chỉnh cho từng cơ sở được"*. Áp CHỈ cho dòng mua theo phạm vi học (SCOPE): TỔNG % giảm
  // (chính sách hệ thống + mọi khoản Sale thêm) tính trên NIÊM YẾT ≤ trần này, vượt ⇒ đơn KHÔNG lưu. `orders.maxDiscountPercent` (trần từng
  // khoản, mặc định 50, `centerOverridable: false`) GIỮ NGUYÊN cho đơn thường và vẫn áp thêm cho từng khoản trên dòng SCOPE.
  //
  // ⚠️ KHOÁ THỨ TƯ có `qlcsSuaDuoc` — dòng ghi chú ở `orders.maxDiscountItems` dặn "thêm khoá thứ ba phải có chốt": đây là chốt (chủ dự án
  // nói thẳng cho QLCS tự chỉnh). `[QCoSo-07]` ghim tập khoá và đỏ nếu ai thêm khoá thứ năm mà không nói.
  //
  // ⚠️ BIÊN `min(1).max(100)` là biên của QUẢN TRỊ TỐI CAO (lấy khuôn `orders.maxDiscountPercent`). Quản lý cơ sở bị `tranQlcs: 30` chặn riêng:
  // chủ dự án chốt 20/10/2026 (vòng 2): *"qlcs được nâng tới tối đa 30%, chỉ admin mới nâng hạ bao nhiêu tuỳ chọn"*. 25% là mức SR.QD.233.
  // Đọc bằng `getSetting(khoá, { orgUnitId })` — bỏ trống `orgUnitId` thì chỉ đọc mức toàn cục và QLCS chỉnh mà đường ghi vẫn xét số chung.
  "billing.scopeMaxDiscountPercent": def({
    qlcsSuaDuoc: true,
    key: "billing.scopeMaxDiscountPercent",
    group: "finance",
    label: "Trần tổng % giảm của một dòng mua theo phạm vi học (tính trên giá niêm yết)",
    schema: z.number().int().min(1).max(100),
    default: 25,
    centerOverridable: true,
    // Chủ dự án chốt 20/10/2026 (vòng 2): QLCS nâng tối đa 30%; chỉ quản trị tối cao nâng/hạ tuỳ ý (biên `schema` 1–100).
    tranQlcs: 30,
  }),
  "finance.debtReminderDaysBefore": def({
    key: "finance.debtReminderDaysBefore",
    group: "finance",
    label: "Nhắc công nợ trước đợt 2 (ngày)",
    schema: z.number().int().min(1).max(60),
    default: 14,
    centerOverridable: true,
  }),
  // 03/08 — dung sai LÀM TRÒN khi đối khớp tiền về (lib/payments/allocation.ts).
  // Khách chuyển thiếu ≤ ngưỡng này thì phiếu thu vẫn coi là ĐÃ ĐÓNG ĐỦ (ghi lại
  // phần tha để kế toán thấy) — tránh treo phiếu vì lệch vài nghìn do phí/làm tròn.
  // KHÔNG phải ngưỡng chấp nhận giao dịch: tiền về luôn được ghi nhận và phân bổ.
  "payment.roundingToleranceVnd": def({
    key: "payment.roundingToleranceVnd",
    group: "finance",
    label: "Dung sai làm tròn khi đối khớp thanh toán (VNĐ)",
    schema: z.number().int().min(0).max(100_000),
    default: 5_000,
    centerOverridable: true,
  }),
  // 03/08 — TTL của một phiên QR (QrSession.expiresAt). CHỈ dùng để hiển thị đồng hồ
  // đếm ngược + chặn 2 QR sống song song trên cùng phiếu thu. KHÔNG phải điều kiện
  // đối khớp: QR hết hạn mà phụ huynh vẫn chuyển thì tiền VẪN về đúng phiếu (matchKey
  // bền theo đời phiếu). Đừng biến key này thành cửa sổ nhận tiền.
  "payment.qrTtlMinutes": def({
    key: "payment.qrTtlMinutes",
    group: "finance",
    label: "Thời gian sống của mã QR (phút)",
    schema: z.number().int().min(1).max(1440),
    default: 10,
    centerOverridable: false,
  }),
  // 08/11 — TỰ XÁC NHẬN khoản tiền đã về ngân hàng (webhook SePay / máy POS / giao dịch kế toán đã gắn tay). TẮT mặc định; bật được từng cơ sở. Hoá đơn tự động
  // (lô 23h, tự xuất sau n giờ) chỉ nhận khoản đã CONFIRMED nên cần công tắc này thì mới chạy không cần người bấm. Luật ở `lib/finance/tu-xac-nhan-ngan-hang.ts`.
  "payment.tuXacNhanNganHang": def({
    key: "payment.tuXacNhanNganHang",
    group: "finance",
    label: "Tự xác nhận khoản thu đã về ngân hàng (chuyển khoản QR / máy POS / giao dịch đã gắn) — sinh phiếu thu, không chờ kế toán bấm",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  // V8.40 (Owner 22/11/2026, PAY-06) — phụ huynh có được GỬI yêu cầu hoàn tiền khoá Online từ app không. TẮT mặc định cho tới khi Owner mở. Toàn cục (Online không thuộc cơ sở nào). Chỉ chặn VIỆC GỬI từ app:
  // xem yêu cầu cũ vẫn được; nhân viên vẫn tạo/duyệt được. Chính sách hoàn cụ thể (cửa sổ ngày, ngưỡng tiến độ) CHƯA có — v1 xét tay hoàn toàn.
  // V8.42 (Commerce v2 · P0-B) — phút GIỮ KHO cho một đơn Online có hàng vật lý chờ thanh toán. Mặc định đề xuất 15 (Owner chưa duyệt làm chính sách bán hàng thật). Giỏ KHÔNG hết hạn — chỉ phần giữ kho của ĐƠN có hạn.
  "inventory.onlineReservationMinutes": def({
    key: "inventory.onlineReservationMinutes",
    group: "finance",
    label: "Số phút giữ kho cho đơn Online chờ thanh toán",
    schema: z.number().int().min(1).max(1440),
    default: 15,
    centerOverridable: false,
  }),
  "onlineRefund.parentRequestEnabled": def({
    key: "onlineRefund.parentRequestEnabled",
    group: "finance",
    label: "Cho phép phụ huynh gửi yêu cầu hoàn tiền khoá học Online từ ứng dụng",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // KC-1 mục 4 (Owner 29/11/2026) — THỜI HẠN GIỮ đơn khoá Online chờ thanh toán (giờ, từ lúc đặt). 0 = TẮT (mặc định): không tự huỷ đơn nào; phụ huynh vẫn tự huỷ được đơn chưa trả tiền.
  // 72 giờ là giá trị ĐỀ XUẤT (`DE_XUAT_GIO_GIU_DON_CHO`), KHÔNG phải mặc định: Owner 30/11/2026 — chưa bật tự huỷ khi chưa có quy trình đối soát tiền đến muộn an toàn
  // (thiết kế + điều kiện bật: `docs/mobile-integration/DOI-SOAT-TIEN-MUON-MOB26.md`). Chỉ huỷ đơn sạch tiền (`lib/online-checkout/don-cho-qua-han.ts`). Toàn cục (Online không thuộc cơ sở nào).
  "onlineOrder.pendingHoldHours": def({
    key: "onlineOrder.pendingHoldHours",
    group: "finance",
    label: "Số giờ giữ đơn khoá Online chờ thanh toán trước khi được tự huỷ (0 = không tự huỷ)",
    schema: z.number().int().min(0).max(720),
    default: 0,
    centerOverridable: false,
  }),
  // FREE MODE (Owner OD06=A + F2/F3, 25/11/2026) — CHÍNH SÁCH ADMIN cho phép học viên TỰ NHẬN khoá Online miễn phí (FREE_GRANT) từ ứng dụng. TẮT mặc định (fail-closed): vắng cấu hình = không ai tự nhận được.
  // Đây là MỘT trong các điều kiện F2 (khoá phải công bố đăng ký miễn phí ở cài đặt khoá · chính sách này BẬT · học viên đủ điều kiện · backend xác nhận). Giá 0 KHÔNG tự đồng nghĩa được tự nhận. Toàn cục (Online không thuộc cơ sở nào).
  "freemode.selfClaim.enabled": def({
    key: "freemode.selfClaim.enabled",
    group: "lms",
    label: "Cho phép học viên tự nhận khoá Online miễn phí từ ứng dụng",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // 0 = không giới hạn. Số khoá MIỄN PHÍ tự nhận tối đa cho MỘT học viên (đếm cả khoá đã hết hạn/thu hồi: tự nhận không phải đường mở lại). Do người có quyền cấu hình, không gõ cứng trong mã (F3).
  "freemode.selfClaim.maxFreeCoursesPerStudent": def({
    key: "freemode.selfClaim.maxFreeCoursesPerStudent",
    group: "lms",
    label: "Số khoá Online miễn phí tối đa một học viên được tự nhận (0 = không giới hạn)",
    schema: z.number().int().min(0).max(100),
    default: 0,
    centerOverridable: false,
  }),
  // M8 (Owner 28/11/2026, màn PL-Onl-Con) — «sắp hết hạn» của khoá Online: đề xuất cảnh báo trước 7 ngày, cấu hình được. Toàn cục (Online không thuộc cơ sở nào).
  // CHỈ đổi cờ hiển thị `sapHetHan` mà app đọc — không đổi hạn, không gửi thông báo, không khoá gì.
  "onlineCourse.expiringSoonDays": def({
    key: "onlineCourse.expiringSoonDays",
    group: "lms",
    label: "Số ngày trước khi khoá Online hết hạn thì ứng dụng cảnh báo «sắp hết hạn»",
    schema: z.number().int().min(1).max(90),
    default: 7,
    centerOverridable: false,
  }),
  // ── CÔNG TẮC thu học phí linh hoạt (module đơn nhiều con) ───────────────────────────
  //
  // Chủ dự án chốt 16/09/2026: *"nên để bật cho toàn hệ thống đồng loạt, nhưng sẽ có công tắc
  // riêng cho từng cs."* Đó đúng là hình dạng `SystemSetting` + `CenterSetting` đang có: giá
  // trị GLOBAL là công tắc chính, `centerOverridable` cho phép một cơ sở lệch.
  //
  // ⚠️ Vì sao KHÔNG dùng biến môi trường (dù đã có `PAYMENT_PER_CHILD_ENABLED`): cờ env
  // `PAYMENT_LEDGER_V2` là tiền lệ đã đo — nó có trong mã, **không có trong 40 biến env của
  // prod**, và 0 đường gọi thật. Bật nó không đổi hành vi gì. Cờ trong DB thì người vận hành
  // bật được, thấy được, và có `AuditLog` ghi ai bật lúc nào.
  //
  // ⚠️ BẬT RỒI TẮT LẠI KHÔNG VÔ HẠI: phiếu thu đã sinh theo con vẫn nằm đó khi cờ tắt. Đường
  // lùi là tắt cho đơn MỚI rồi xử lý tay số đơn đã lỡ sinh, không phải "tắt là như chưa có gì".
  "billing.flexV1Enabled": def({
    key: "billing.flexV1Enabled",
    group: "finance",
    label: "Thu học phí linh hoạt: công nợ theo từng con, phiếu gộp một QR cho cả nhà",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  // ── THU HỌC PHÍ THEO PHẠM VI HỌC (08/10/2026 — BA Phần 4(b) §C, `lib/entitlements/*`, `lib/pricing/*`) ──
  //
  // 🔴 CHƯA CÓ TÍNH NĂNG NÀO ĐỌC CÁC KHOÁ NÀY NGOÀI `lib/study-scope/feature.ts`. Cờ TẮT là mặc định và là
  // trạng thái duy nhất đã được kiểm: tờ trình chưa ký, 62 điểm BLĐ chưa trả lời, Pha 0 chưa đo prod.
  //
  // Mọi khoá bên dưới là THAM SỐ của một điểm CHƯA CHỐT (MT-02/03/07/11, MM-07): giá trị mặc định chỉ để
  // mã chạy được, KHÔNG phải quyết định chính sách. Đừng đổi mặc định để "cho đúng" — hỏi BLĐ.
  //
  // KHÔNG đưa vào đây (cố ý): Bảng A/B, % anh em, trần 25%, giá 48 buổi từng khoá — chúng cần phiên bản
  // theo ngày (`PricingPolicyVersion`), mà registry không có.
  "billing.scopePurchaseEnabled": def({
    key: "billing.scopePurchaseEnabled",
    group: "finance",
    label: "Thu học phí theo phạm vi học (mua 12/24/36/48 buổi mỗi lần đóng)",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  "pricing.policyDateBasis": def({
    key: "pricing.policyDateBasis",
    group: "finance",
    label: "Mốc ngày để chọn chính sách giá",
    schema: z.enum(["ORDER_CREATED", "PAYMENT_RECEIVED"]),
    default: "ORDER_CREATED",
    centerOverridable: false,
  }),
  "pricing.oddSessionsRule": def({
    key: "pricing.oddSessionsRule",
    group: "finance",
    label: "Cách tính giá khi mua số buổi lẻ",
    schema: z.enum(["MANUAL", "NO_DISCOUNT", "LOWER_TIER"]),
    default: "MANUAL",
    centerOverridable: false,
  }),
  "enrollment.lateEntryMaxLessons": def({
    key: "enrollment.lateEntryMaxLessons",
    group: "enrollment",
    label: "[Không còn dùng] Vào lớp trễ tối đa bao nhiêu bài thì được học bù miễn phí",
    schema: z.number().int().min(0).max(12),
    default: 4,
    centerOverridable: true,
  }),
  "enrollment.catchUpMaxSessions": def({
    key: "enrollment.catchUpMaxSessions",
    group: "enrollment",
    label: "Vào lớp trễ tối đa bao nhiêu bài thì được tạo case học bù miễn phí (gói trọn)",
    schema: z.number().int().min(0).max(48),
    default: 6,
    centerOverridable: true,
    // [chủ dự án chốt 21/10/2026] QLCS đặt n theo cơ sở, tối đa 12; chỉ quản trị hệ thống đặt cao hơn (biên 48 của schema là biên của họ).
    qlcsSuaDuoc: true,
    tranQlcs: 12,
  }),
  "enrollment.catchUpOverCapPolicy": def({
    key: "enrollment.catchUpOverCapPolicy",
    group: "enrollment",
    label: "[Không còn dùng] Khi số bài đã qua vượt trần học vượt",
    schema: z.enum(["KEEP_LATEST", "DROP_ALL"]),
    default: "KEEP_LATEST",
    centerOverridable: false,
  }),
  "enrollment.catchUpMaxLessonsPerSession": def({
    key: "enrollment.catchUpMaxLessonsPerSession",
    group: "enrollment",
    label: "Số bài tối đa trong một buổi học vượt",
    schema: z.number().int().min(1).max(6),
    default: 3,
    centerOverridable: true,
  }),
  "enrollment.renewalGraceSessions": def({
    key: "enrollment.renewalGraceSessions",
    group: "enrollment",
    label: "Số buổi ân hạn sau khi hết quyền học",
    schema: z.number().int().min(0).max(12),
    default: 2,
    centerOverridable: true,
  }),
  "enrollment.graceCountsTowardNextPurchase": def({
    key: "enrollment.graceCountsTowardNextPurchase",
    group: "enrollment",
    label: "Buổi ân hạn có trừ vào gói mua tiếp không",
    schema: z.boolean(),
    default: true,
    centerOverridable: false,
  }),
  "enrollment.seatHoldDays": def({
    key: "enrollment.seatHoldDays",
    group: "enrollment",
    label: "Số ngày giữ chỗ sau khi hết ân hạn",
    schema: z.number().int().min(1).max(60),
    default: 14,
    centerOverridable: true,
  }),
  "enrollment.entitlementTrigger": def({
    key: "enrollment.entitlementTrigger",
    group: "enrollment",
    label: "Lúc nào cấp quyền học",
    schema: z.enum(["PAYMENT_PAID", "ACCOUNTANT_CONFIRMED"]),
    default: "PAYMENT_PAID",
    centerOverridable: false,
  }),
  // ── SÁU KHOÁ BỔ SUNG (BA §C.2: S5 · S9 · S10 · S12 · S15 · S20) — CHƯA AI ĐỌC ──────────────────────────
  //
  // Thêm ở PR khung (X0) để các khu vực nối song song KHÔNG phải cùng sửa tệp nóng này. Chưa có tính năng nào
  // đọc chúng: thêm khoá không đổi hành vi nào. Mặc định chỉ để mã chạy được, không phải quyết định chính sách.
  // Không khoá nào khai `qlcsSuaDuoc` (Quản lý cơ sở không tự sửa) — đó là một quyết định, đừng thêm "tiện tay".
  //
  // ⚠️ S17 · S18 · S19 (VAT, cơ sở tính hoa hồng, hoa hồng tái tục) CỐ Ý KHÔNG có ở đây: chúng thuộc vùng hoa
  // hồng đang do một PR khác sửa — thêm vào đây là tranh đúng chỗ đang tranh.
  "enrollment.catchUpMaxStudentsPerGroup": def({
    key: "enrollment.catchUpMaxStudentsPerGroup",
    group: "enrollment",
    label: "Sĩ số tối đa một nhóm học bù/học vượt (0 = không giới hạn)",
    schema: z.number().int().min(0).max(30),
    default: 0,
    centerOverridable: true,
  }),
  "enrollment.minClassSessionsToAdmit": def({
    key: "enrollment.minClassSessionsToAdmit",
    group: "enrollment",
    label: "Lớp còn dưới bao nhiêu buổi thì không nhận học viên mới",
    // Trần = tổng số buổi của khoá áp luật (4 học phần × 12 buổi): lớp không thể còn nhiều buổi hơn cả khoá.
    schema: z.number().int().min(0).max(48),
    default: 12,
    centerOverridable: true,
  }),
  "enrollment.transferMaxLessonGap": def({
    key: "enrollment.transferMaxLessonGap",
    group: "enrollment",
    label: "Chuyển lớp lệch tối đa bao nhiêu bài thì không cần duyệt",
    schema: z.number().int().min(0).max(12),
    default: 4,
    centerOverridable: true,
  }),
  "enrollment.entitlementGateMode": def({
    key: "enrollment.entitlementGateMode",
    group: "enrollment",
    label: "Cách xử lý khi học viên đã hết quyền học",
    schema: z.enum(["OFF", "WARN", "ENFORCE"]),
    default: "WARN",
    centerOverridable: true,
  }),
  // ── SÁU KHOÁ BỔ SUNG (BA §C.2: S5 · S9 · S10 · S12 · S15 · S20) — CHƯA AI ĐỌC ──────────────────────────
  //
  // Thêm ở PR khung (X0) để các khu vực nối song song KHÔNG phải cùng sửa tệp nóng này. Chưa có tính năng nào
  // đọc chúng: thêm khoá không đổi hành vi nào. Mặc định chỉ để mã chạy được, không phải quyết định chính sách.
  // Không khoá nào khai `qlcsSuaDuoc` (Quản lý cơ sở không tự sửa) — đó là một quyết định, đừng thêm "tiện tay".
  //
  // ⚠️ S17 · S18 · S19 (VAT, cơ sở tính hoa hồng, hoa hồng tái tục) CỐ Ý KHÔNG có ở đây: chúng thuộc vùng hoa
  // hồng đang do một PR khác sửa — thêm vào đây là tranh đúng chỗ đang tranh.
  "pricing.sameTimeChildOrder": def({
    key: "pricing.sameTimeChildOrder",
    group: "finance",
    label: "Ô chọn sẵn thứ tự các con khi mua cùng lúc",
    schema: z.enum(["LOWER_VALUE_FIRST", "HIGHER_VALUE_FIRST"]),
    default: "LOWER_VALUE_FIRST",
    centerOverridable: false,
  }),
  "orders.paymentDueDays": def({
    key: "orders.paymentDueDays",
    group: "finance",
    label: "Hạn thanh toán đơn mua theo phạm vi học (ngày)",
    schema: z.number().int().min(1).max(60),
    default: 7,
    centerOverridable: true,
  }),
  // ── CÔNG TẮC màn kế toán Hoá đơn điện tử [26/09/2026] ──────────────────────────────────
  //
  // Đọc ở MỘT chỗ: `lib/finance/hoa-don/feature.ts` (lưới `[HDF-02]`). Trong DB chứ không env —
  // cùng lý do `billing.flexV1Enabled` ngay trên.
  //
  // ⚠️ `centerOverridable: false`, KHÁC công tắc trên, có chủ đích: đo prod 25/09 chỉ có MỘT
  // người giữ `payments:confirm` (Kế toán Hội sở), không có ca "pilot một cơ sở". Công tắc theo
  // cơ sở còn buộc mục sidebar phải biết cơ sở nào bật — thêm một lời hứa phải canh.
  //
  // ⚠️ TẮT KHÔNG gỡ các cổng chặn trong sổ tiền (PLAN §5): khoản đã có hoá đơn vẫn không bị từ
  // chối / tách được khi cờ tắt. Cờ chỉ gác màn hình, route tải tệp và việc gửi email.
  "billing.hoaDonEnabled": def({
    key: "billing.hoaDonEnabled",
    group: "finance",
    label: "Màn kế toán Hoá đơn điện tử: tải hoá đơn lên, xác nhận, tự gửi email cho khách",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // ── PHÁT HÀNH HOÁ ĐƠN QUA NHÀ CUNG CẤP (MISA meInvoice / VIN-HOADON) — bước 1 bán tự động [30/09/2026; đổi nhãn 08/11/2026] ──
  // ⚠️ Tên khoá `misaPhatHanh` là di sản của bước 1 (chỉ có MISA). Từ 02/11/2026 nó là công tắc tổng của CẢ HAI nhà cung cấp (VIN-HOADON dùng chung `laMisaPhatHanhBat`); nhãn đã đổi, KHOÁ giữ nguyên vì đã nằm trong DB.
  //
  // Đọc ở MỘT chỗ: `lib/finance/hoa-don/feature.ts` (`laMisaPhatHanhBat`, lưới `[HDF-02]`). Mặc định TẮT:
  // bật là kế toán thấy nút "Phát hành qua MISA" — hệ thống ký HSM và phát hành hoá đơn THẬT (chứng từ
  // thuế, không xoá được). Chỉ có tác dụng khi màn Hoá đơn điện tử bật VÀ cổng MISA đã cấu hình (env).
  // `centerOverridable: false` — cùng lý do công tắc màn ngay trên (một kế toán Hội sở, không pilot cơ sở).
  "hoaDon.misaPhatHanh": def({
    key: "hoaDon.misaPhatHanh",
    group: "finance",
    label: "Hoá đơn điện tử: công tắc tổng phát hành qua nhà cung cấp (MISA / VIN-HOADON — hệ thống tự phát hành, ký HSM)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // ── NGƯỜI MUA TRÊN HOÁ ĐƠN: BA/MẸ HAY CON (kế toán yêu cầu 17/11/2026) ──
  // Ngày bắt đầu áp dụng luật «bên nào đủ họ tên + CCCD hơn thì làm người mua, bằng nhau ⇒ con» (xem `lib/finance/hoa-don/nguoi-mua-theo-con.ts`). RỖNG = TẮT (mặc định): mọi đơn
  // vẫn ghi ba/mẹ như cũ. Đặt ngày (YYYY-MM-DD, giờ Việt Nam) = ngày bật: đơn đã có phiếu thu / hoá đơn phát hành TRƯỚC 00:00 ngày đó GIỮ ba/mẹ mãi, đơn còn lại áp luật mới.
  // Đọc ở MỘT chỗ: `lib/finance/hoa-don/feature.ts` (`docMocNguoiMuaTheoCon`, lưới `[HDF-02]`). Toàn hệ thống, không lệch theo cơ sở — người mua trên tờ hoá đơn không thể mỗi cơ sở một kiểu.
  "hoaDon.nguoiMuaTheoConTuNgay": def({
    key: "hoaDon.nguoiMuaTheoConTuNgay",
    group: "finance",
    label: "Hoá đơn: ngày bắt đầu áp dụng «người mua là con khi con đủ thông tin hơn hoặc bằng ba/mẹ» (YYYY-MM-DD; để trống = tắt)",
    schema: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Nhập ngày dạng YYYY-MM-DD hoặc để trống"),
    default: "",
    centerOverridable: false,
  }),
  // ── LÔ XUẤT ĐÊM 23H — hoá đơn «người tiêu dùng» cho khoản thu phụ huynh KHÔNG khai thông tin (BGĐ yêu cầu 03/11/2026) ──
  //
  // Hai công tắc TỔNG, cùng khuôn `hubQuet`: mặc định TẮT. `loDemChayThu` = lúc 23h chỉ LẬP BÁO CÁO «sẽ xuất những khoản nào» (không gọi nhà cung cấp, không ghi hoá đơn).
  // `loDemTuDong` = lúc 23h PHÁT HÀNH THẬT (qua cổng MISA / VIN của pháp nhân, cùng máy trạng thái với nút «Phát hành»). Chỉ chạy cho cơ sở đã bật thí điểm Invoice Hub
  // (`hoaDon.hubThiDiem`). Tự động thắng chạy thử khi cả hai bật. Đọc ở MỘT chỗ: `lib/finance/hoa-don/feature.ts` (`cheDoLoDem`, `coSoLoDem`).
  "hoaDon.loDemChayThu": def({
    key: "hoaDon.loDemChayThu",
    group: "finance",
    label: "Hoá đơn điện tử: lô cuối ngày 23h30 CHẠY THỬ (chỉ lập báo cáo khoản sẽ xuất, không phát hành)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "hoaDon.loDemTuDong": def({
    key: "hoaDon.loDemTuDong",
    group: "finance",
    label: "Hoá đơn điện tử: lô cuối ngày 23h30 TỰ ĐỘNG phát hành hoá đơn cho khoản thu của ngày (chứng từ thuế, không xoá được)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // ── INVOICE HUB — CHÍNH SÁCH HOÁ ĐƠN CÓ PHIÊN BẢN (lát S7, 01/11/2026) ───────────────────
  //
  // Đọc ở MỘT chỗ: `lib/finance/hoa-don/feature.ts` (`laHubChinhSachBat`, lưới `[HDF-02]`). Mặc định TẮT (TD-11): bật thì trang
  // Cấu hình hoá đơn có thêm khu "Chính sách hoá đơn" (nhập → chờ duyệt → hiệu lực, mô phỏng, duyệt hai người) và khu chỉ-đọc
  // "Nhà cung cấp & ký". Chưa luồng phát hành nào đọc chính sách này — bật chỉ cho phép KHAI và DUYỆT, chưa đổi cách phát hành.
  // `centerOverridable: false` — kế toán Hội sở quản, không pilot theo cơ sở.
  "hoaDon.hubChinhSach": def({
    key: "hoaDon.hubChinhSach",
    group: "finance",
    label: "Hoá đơn điện tử: khu Chính sách hoá đơn có phiên bản (Invoice Hub)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // ── INVOICE HUB — SCANNER BÓNG NGHĨA VỤ HOÁ ĐƠN (lát S8, 01/11/2026) ───────────────────
  //
  // Đọc ở MỘT chỗ: `lib/finance/hoa-don/feature.ts` (`laHubQuetBat`, lưới `[QNF-03]`). Mặc định TẮT (TD-11): bật thì cron
  // `hoa-don-misa-doi-soat` có thêm pha quét — dựng "nghĩa vụ hoá đơn" từ tiền đã thu, đối chiếu với hàng chờ hiện có và ghi bảng CHIẾU
  // + ngoại lệ cho kế toán. Nó KHÔNG phát hành, KHÔNG gọi nhà cung cấp, KHÔNG sửa Payment/Order/hoá đơn. Tắt thì pha quét không chạm gì.
  // `centerOverridable: false` — kế toán Hội sở quản, không pilot theo cơ sở.
  "hoaDon.hubQuet": def({
    key: "hoaDon.hubQuet",
    group: "finance",
    label: "Hoá đơn điện tử: scanner bóng nghĩa vụ hoá đơn (Invoice Hub, chỉ ghi nhận — không phát hành)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // ── INVOICE HUB — THÍ ĐIỂM THEO CƠ SỞ (01/11/2026) ──────────────────────────────────────
  //
  // Chủ dự án: "HO có thể thí điểm theo cơ sở / pháp nhân, không bật toàn bộ cơ sở cùng lúc". `hoaDon.hubQuet` là công tắc TỔNG (toàn hệ, kế toán Hội sở bật); khoá NÀY quyết CƠ SỞ NÀO
  // tham gia: scanner chỉ quét đơn của cơ sở đã bật, báo ngoại lệ tức thời chỉ khi cơ sở của hoá đơn đã bật. Mặc định TẮT ở mọi cơ sở (TD-11). Đặt riêng từng cơ sở ở Cấu hình vận hành →
  // «Cài riêng theo cơ sở». KHÔNG `qlcsSuaDuoc`: quản lý cơ sở không tự đưa cơ sở mình vào thí điểm — đó là quyết định của Hội sở. Cơ sở không có đơn vị tổ chức (không đặt được riêng) coi như TẮT.
  // Đọc ở MỘT chỗ: `lib/finance/hoa-don/feature.ts` (`laHubQuetBatChoCoSo`, `coSoQuetDuoc`).
  "hoaDon.hubThiDiem": def({
    key: "hoaDon.hubThiDiem",
    group: "finance",
    label: "Hoá đơn điện tử: cơ sở tham gia thí điểm Invoice Hub (scanner + báo ngoại lệ tức thời)",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  // ── INVOICE HUB — KÝ USB TOKEN (04/11/2026) ─────────────────────────────────────────────
  // Công tắc TỔNG của đường lệnh ký USB (lưu nháp → ký ở máy kế toán → gửi XML đã ký). Đọc ở MỘT chỗ: `lib/finance/hoa-don/feature.ts` (`laKyUsbBat`).
  // Mặc định TẮT. Kế toán Hội sở khai kết nối/cách ký ở «Kết nối & ký»; cờ này chỉ mở việc THỰC SỰ gọi nhà cung cấp bằng lệnh ký.
  "hoaDon.kyUsb": def({
    key: "hoaDon.kyUsb",
    group: "finance",
    label: "Hoá đơn điện tử: ký bằng USB token qua lệnh ký (Invoice Hub)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // ── INVOICE HUB — THÔNG TIN NGƯỜI MUA (QR) (01/11/2026) ─────────────────────────────────
  //
  // Công tắc `hoaDon.hubNguoiMua` + sáu tham số kỹ thuật. Mặc định là MẶC ĐỊNH KỸ THUẬT AN TOÀN cho thử nghiệm (TTL 4 giờ do owner chốt 01/11; các số còn lại do agent đặt, KẾ TOÁN/PHÁP CHẾ
  // chưa duyệt — đặc biệt thời hạn giữ dữ liệu, OD-11). Đọc ở MỘT chỗ: `lib/finance/hoa-don/feature.ts`. Chỉ chạy cho cơ sở đã bật thí điểm (`hoaDon.hubThiDiem`).
  "hoaDon.hubNguoiMua": def({
    key: "hoaDon.hubNguoiMua",
    group: "finance",
    label: "Hoá đơn điện tử: thu thập thông tin người mua qua mã QR / nhân viên nhập thay (Invoice Hub, không phát hành)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "hoaDon.nguoiMuaTtlPhut": def({
    key: "hoaDon.nguoiMuaTtlPhut",
    group: "finance",
    label: "Hoá đơn điện tử: thời hạn của mã QR thông tin người mua (phút)",
    schema: z.number().int().min(15).max(1440),
    default: 240,
    centerOverridable: false,
  }),
  "hoaDon.nguoiMuaToiDaSai": def({
    key: "hoaDon.nguoiMuaToiDaSai",
    group: "finance",
    label: "Hoá đơn điện tử: số lần nhập sai mã QR tối đa trước khi khoá",
    schema: z.number().int().min(3).max(10),
    default: 5,
    centerOverridable: false,
  }),
  "hoaDon.nguoiMuaToiDaMo": def({
    key: "hoaDon.nguoiMuaToiDaMo",
    group: "finance",
    label: "Hoá đơn điện tử: số lần mở một mã QR tối đa",
    schema: z.number().int().min(5).max(200),
    default: 30,
    centerOverridable: false,
  }),
  "hoaDon.nguoiMuaKhoaPhut": def({
    key: "hoaDon.nguoiMuaKhoaPhut",
    group: "finance",
    label: "Hoá đơn điện tử: thời gian khoá mã QR sau khi nhập sai quá số lần (phút)",
    schema: z.number().int().min(5).max(1440),
    default: 15,
    centerOverridable: false,
  }),
  "hoaDon.nguoiMuaGiuDuLieuNgay": def({
    key: "hoaDon.nguoiMuaGiuDuLieuNgay",
    group: "finance",
    label: "Hoá đơn điện tử: số ngày giữ dữ liệu phụ huynh đã gửi trên yêu cầu đã đóng",
    schema: z.number().int().min(1).max(365),
    default: 30,
    centerOverridable: false,
  }),
  "hoaDon.nguoiMuaChoXuLyNgay": def({
    key: "hoaDon.nguoiMuaChoXuLyNgay",
    group: "finance",
    label: "Hoá đơn điện tử: số ngày tối đa chờ nhân viên xử lý yêu cầu phụ huynh đã gửi",
    schema: z.number().int().min(1).max(90),
    default: 14,
    centerOverridable: false,
  }),
  // ── INVOICE HUB — PHÂN PHỐI HOÁ ĐƠN CHO SALE / PHỤ HUYNH (S10, 02/11/2026) ──────────────
  //
  // Công tắc `hoaDon.hubPhanPhoi`: Sale xem / tải hoá đơn ĐÃ PHÁT HÀNH trong chi tiết đơn; phụ huynh xem / tải ở mục Học phí của cổng học viên. Mặc định TẮT; chỉ chạy cho cơ sở đã bật thí điểm
  // (`hoaDon.hubThiDiem`). Đọc ở MỘT chỗ: `lib/finance/hoa-don/feature.ts`. KHÔNG phát hành, KHÔNG sửa hoá đơn — chỉ đọc bản đã phát hành.
  "hoaDon.hubPhanPhoi": def({
    key: "hoaDon.hubPhanPhoi",
    group: "finance",
    label: "Hoá đơn điện tử: Sale và phụ huynh xem / tải hoá đơn đã phát hành (Invoice Hub, chỉ đọc)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // ── INVOICE HUB — NGƯỠNG «QUÁ HẠN» ĐỂ BÁO TỨC THỜI (02/11/2026) ─────────────────────────
  //
  // Bản hoá đơn ở trạng thái ĐANG PHÁT HÀNH quá số phút này (kể từ lúc gửi) mà vẫn chưa xong ⇒ báo ngoại lệ ngay cho kế toán của cơ sở. 60 phút là MẶC ĐỊNH KỸ THUẬT cho môi trường thử nghiệm;
  // ngưỡng chính thức (và việc leo thang) do kế toán / chủ dự án duyệt trước khi bật PROD (OD-14). Đọc ở MỘT chỗ: `lib/finance/hoa-don/feature.ts`.
  "hoaDon.slaKhongRoPhut": def({
    key: "hoaDon.slaKhongRoPhut",
    group: "finance",
    label: "Hoá đơn điện tử: số phút chờ nhà cung cấp trước khi báo «quá hạn»",
    schema: z.number().int().min(15).max(1440),
    default: 60,
    centerOverridable: false,
  }),
  // ── ƯU ĐÃI ANH EM — QUẢN LÝ TỰ CÀI [PHIÊN F3 · 22/09/2026] ─────────────────────────
  //
  // Chủ dự án chốt khi tôi hỏi "phần giảm muộn trừ vào đợt nào": *"làm cho quản lý tự cài
  // đặt cho phần này trên hệ thống"*. Nên sáu khoá dưới đây là TOÀN BỘ chính sách ưu đãi
  // anh em — không còn con số nào nằm trong mã.
  //
  // Hình dạng + phép tính ở `lib/orders/chinh-sach-uu-dai.ts` (thuần). `default` ở đây lấy
  // đúng hằng của tệp đó, nên DB trống KHÔNG đổi hành vi (additive).
  //
  // ⚠️ `centerOverridable: true` cho CẢ SÁU. Hai cơ sở có thể chạy hai chính sách ưu đãi
  // khác nhau (CS1 khuyến mãi mùa hè, CS2 không), và đó là ca vận hành thật — không phải
  // sự tuỳ tiện. Ánh xạ khoá là `OrgUnit.id`, KHÔNG phải `Center.id`.
  "billing.siblingAutoEnabled": def({
    key: "billing.siblingAutoEnabled",
    group: "finance",
    label: "Tự tính ưu đãi anh chị em học cùng",
    schema: z.boolean(),
    default: UU_DAI_MAC_DINH.tuDong,
    centerOverridable: true,
  }),
  "billing.siblingPercentSecond": def({
    key: "billing.siblingPercentSecond",
    group: "finance",
    label: "Mức giảm cho con thứ hai (%)",
    schema: z.number().int().min(0).max(100),
    default: UU_DAI_MAC_DINH.phanTramConThu2,
    centerOverridable: true,
  }),
  "billing.siblingPercentThird": def({
    key: "billing.siblingPercentThird",
    group: "finance",
    label: "Mức giảm cho con thứ ba trở lên (%)",
    schema: z.number().int().min(0).max(100),
    default: UU_DAI_MAC_DINH.phanTramConThu3,
    centerOverridable: true,
  }),
  // Chuỗi ⇒ màn cấu hình vẽ DANH SÁCH CHỌN (`chon` trong nhãn vận hành), không phải ô chữ
  // trắng. Ô chữ trắng cho một giá trị chỉ nhận 2 khả năng là mời người ta gõ sai rồi đọc
  // một câu lỗi kỹ thuật.
  "billing.siblingTarget": def({
    key: "billing.siblingTarget",
    group: "finance",
    label: "Ưu đãi anh chị em áp cho con nào",
    schema: z.enum([DOI_TUONG_UU_DAI.HOC_PHI_THAP_HON, DOI_TUONG_UU_DAI.GHI_DANH_SAU]),
    default: UU_DAI_MAC_DINH.doiTuong,
    centerOverridable: true,
  }),
  "billing.siblingStacksFullPay": def({
    key: "billing.siblingStacksFullPay",
    group: "finance",
    label: "Cho cộng dồn ưu đãi anh chị em với ưu đãi đóng trọn khoá",
    schema: z.boolean(),
    default: UU_DAI_MAC_DINH.congDonDongFull,
    centerOverridable: true,
  }),
  // ⚠️ Khoá NGUY HIỂM NHẤT của cụm, và nguy hiểm theo cách không nhìn thấy: nó quyết định
  // đợt thu nào bị SỬA SỐ sau khi phụ huynh đã nhận mã QR và tin nhắn cho đợt ấy.
  "billing.lateDiscountAbsorb": def({
    key: "billing.lateDiscountAbsorb",
    group: "finance",
    label: "Giảm giá phát sinh muộn thì trừ vào đợt thu nào",
    schema: z.enum([
      CACH_HAP_THU.DOT_XA_NHAT,
      CACH_HAP_THU.CHIA_DEU,
      CACH_HAP_THU.DOT_GAN_NHAT,
    ]),
    default: UU_DAI_MAC_DINH.hapThu,
    centerOverridable: true,
  }),
  "enrollment.suspendMaxMonths": def({
    key: "enrollment.suspendMaxMonths",
    group: "enrollment",
    label: "Trần thời hạn bảo lưu (tháng)",
    schema: z.number().int().min(1).max(24),
    default: 6,
    centerOverridable: false,
  }),
  // ── BẢO LƯU HỌC VIÊN (08/10/2026, docs/bao-luu/spec.md §D) ───────────────────────────────
  // Trần thời hạn dùng lại `enrollment.suspendMaxMonths` (chốt 07/10: không đẻ khoá trùng `pause.maxMonths`).
  // `pause.enabled` đọc ở MỘT chỗ: `lib/bao-luu/feature.ts`. Mặc định TẮT — bật/tắt riêng từng cơ sở.
  // `pause.minDays` là khoá bảo lưu DUY NHẤT QLCS tự sửa cho cơ sở mình (`qlcsSuaDuoc`, spec §D, mở ở Phiên 7) — nó chỉ siết
  // thời gian nghỉ tối thiểu của cơ sở, không mở thêm quyết định tiền. Lưới [QCoSo-07] ghim đúng BA khoá; mọi `pause.*` khác vẫn chỉ Quản trị tối cao.
  "pause.enabled": def({
    key: "pause.enabled",
    group: "enrollment",
    label: "Bảo lưu học viên (công tắc cơ sở)",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  "pause.minDays": def({
    // ⚠️ Khoá thứ BA mà Quản lý cơ sở sửa được (chốt spec §D, mở Phiên 7). Xem chú thích của `qlcsSuaDuoc`.
    qlcsSuaDuoc: true,
    key: "pause.minDays",
    group: "enrollment",
    label: "Thời gian bảo lưu tối thiểu (ngày, 0 = không quy định)",
    schema: z.number().int().min(0).max(365),
    default: 0,
    centerOverridable: true,
  }),
  "pause.extendTimes": def({
    key: "pause.extendTimes",
    group: "enrollment",
    label: "Số lần gia hạn tối đa",
    schema: z.number().int().min(0).max(5),
    default: 1,
    centerOverridable: true,
  }),
  "pause.extendMaxMonths": def({
    key: "pause.extendMaxMonths",
    group: "enrollment",
    label: "Mỗi lần gia hạn tối đa (tháng)",
    schema: z.number().int().min(1).max(12),
    default: 1,
    centerOverridable: true,
  }),
  "pause.maxPerEnrollment": def({
    key: "pause.maxPerEnrollment",
    group: "enrollment",
    label: "Số lần bảo lưu do phụ huynh tối đa mỗi ghi danh",
    schema: z.number().int().min(1).max(5),
    default: 1,
    centerOverridable: true,
  }),
  "pause.backdateMaxSessions": def({
    key: "pause.backdateMaxSessions",
    group: "enrollment",
    label: "Lùi ngày bắt đầu tối đa (số buổi học của lớp)",
    schema: z.number().int().min(0).max(10),
    default: 2,
    centerOverridable: true,
  }),
  "pause.remindBeforeDays": def({
    key: "pause.remindBeforeDays",
    group: "enrollment",
    label: "Nhắc Sale trước hạn bảo lưu (ngày)",
    schema: z.number().int().min(1).max(60),
    default: 14,
    centerOverridable: true,
  }),
  "pause.escalateAfterDays": def({
    key: "pause.escalateAfterDays",
    group: "enrollment",
    label: "Leo thang quản lý sau khi quá hạn mà chưa liên hệ (ngày)",
    schema: z.number().int().min(1).max(30),
    default: 3,
    centerOverridable: true,
  }),
  "pause.noticeResponseDays": def({
    key: "pause.noticeResponseDays",
    group: "enrollment",
    label: "Hạn phản hồi sau thông báo chính thức (ngày)",
    schema: z.number().int().min(1).max(60),
    default: 7,
    centerOverridable: true,
  }),
  "pause.maxOverdueDebtDays": def({
    key: "pause.maxOverdueDebtDays",
    group: "enrollment",
    label: "Chặn duyệt khi có khoản quá hạn quá (ngày)",
    schema: z.number().int().min(0).max(60),
    default: 7,
    centerOverridable: true,
  }),
  "pause.medicalProofDays": def({
    key: "pause.medicalProofDays",
    group: "enrollment",
    label: "Ốm đau dài hơn bao nhiêu ngày thì bắt buộc minh chứng",
    schema: z.number().int().min(1).max(365),
    default: 30,
    centerOverridable: true,
  }),
  "pause.resumeLessonTolerance": def({
    key: "pause.resumeLessonTolerance",
    group: "enrollment",
    label: "Độ lệch buổi học tối đa khi xếp lớp phục học",
    schema: z.number().int().min(0).max(10),
    default: 2,
    centerOverridable: true,
  }),
  // Ngày hiệu lực của quyết định bảo lưu (BR-28): hạn của ca LEGACY tính từ đây + maxMonths. "" = chưa khai.
  "pause.effectiveDate": def({
    key: "pause.effectiveDate",
    group: "enrollment",
    label: "Ngày hiệu lực quy chế bảo lưu (YYYY-MM-DD)",
    schema: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
    default: "",
    centerOverridable: false,
  }),
  // ── Bổ sung (hardcode remediation Đợt 3): wire hằng số call-site về registry ──
  "student.absenceUrgentThresholdDays": def({
    key: "student.absenceUrgentThresholdDays",
    group: "student",
    label: "Số ngày báo vắng coi là khẩn",
    schema: z.number().int().min(1).max(30),
    default: 3, // lib/students/absence.ts URGENT_THRESHOLD_DAYS
    centerOverridable: true,
  }),
  "student.renewalWindowDays": def({
    key: "student.renewalWindowDays",
    group: "student",
    label: "Cửa sổ tái tục sau hoàn thành khoá (ngày)",
    schema: z.number().int().min(1).max(365),
    default: 90, // lib/students/lifecycle.ts RENEWAL_WINDOW_DAYS
    centerOverridable: true,
  }),
  "student.frequentAbsentThreshold": def({
    key: "student.frequentAbsentThreshold",
    group: "student",
    label: "Số buổi vắng coi là 'hay vắng'",
    schema: z.number().int().min(1).max(20),
    default: 3, // lib/students/lifecycle.ts FREQUENT_ABSENT_THRESHOLD
    centerOverridable: true,
  }),
  "student.frequentAbsentWindow": def({
    key: "student.frequentAbsentWindow",
    group: "student",
    label: "Số buổi gần nhất xét 'hay vắng'",
    schema: z.number().int().min(1).max(50),
    default: 5, // lib/students/lifecycle.ts FREQUENT_ABSENT_WINDOW
    centerOverridable: true,
  }),
  // ── Sinh nhật học viên (06/08/2026) ────────────────────────────────────────
  // Buổi TỔ CHỨC có thể rơi TRƯỚC ngày sinh nhật (hôm sinh nhật HV không có lớp),
  // nên mốc nhắc bám `celebrationDate`, KHÔNG bám ngày sinh nhật. Chủ dự án chốt
  // cho QLCS tự chỉnh số ngày báo trước tại /admin/cau-hinh-van-hanh.
  "student.birthdayAlertDaysBefore": def({
    key: "student.birthdayAlertDaysBefore",
    group: "student",
    label: "Báo trước buổi tổ chức sinh nhật (ngày)",
    schema: z.number().int().min(0).max(30),
    default: 3,
    centerOverridable: true,
  }),
  "student.birthdayLookaheadDays": def({
    key: "student.birthdayLookaheadDays",
    group: "student",
    label: "Cửa sổ quét sinh nhật sắp tới (ngày)",
    // Phải ≥ birthdayAlertDaysBefore, nếu không cron chưa kịp lập kế hoạch đã tới hạn báo.
    schema: z.number().int().min(1).max(60),
    default: 10,
    centerOverridable: false,
  }),
  "student.birthdayLookbackDays": def({
    key: "student.birthdayLookbackDays",
    group: "student",
    label: "Buổi tổ chức được lùi tối đa trước sinh nhật (ngày)",
    schema: z.number().int().min(0).max(30),
    default: 7,
    centerOverridable: true,
  }),
  // ── Nền Hệ thống P4 · US-13 · AC2 ──────────────────────────────────────────
  // Cutover đơn vị đo của phạm vi dữ liệu: `centerId` → `orgUnitId`.
  //
  // Ở ĐÂY chứ không ở env vì AC2 đòi rollback MỘT thao tác, KHÔNG cần deploy: đổi env
  // trên Vercel là phải redeploy, và suốt lúc chờ thì quyền vẫn sai. Sửa ở màn Cấu hình
  // là có audit + lý do bắt buộc sẵn.
  //
  // ⚠️ CHỈ BẬT khi `scripts/nen-p4-kiem-cong.ts` báo ĐẠT. Bật sớm = người dùng mất
  // quyền ở đúng những chỗ mà pha shadow chưa kịp đo (target chưa mang `orgUnitId` thì
  // resolver mới TỪ CHỐI — cố ý fail-closed, không rơi ngược về centerId).
  //
  // Rollback: đặt lại `false` — có hiệu lực trong ≤5 phút (TTL cache cấu hình), không deploy.
  "orgScope.cutoverEnabled": def({
    key: "orgScope.cutoverEnabled",
    group: "system",
    label: "Cutover phạm vi dữ liệu sang cây đơn vị (orgUnitId)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false, // quyền không được lệch nhau giữa các cơ sở
  }),
  // Web Push (08/09/2026) — CÔNG TẮC của kênh thông báo đẩy cho NHÂN VIÊN.
  //
  // Ở SystemSetting chứ không phải env, đúng nếp của MỌI kênh gửi ra ngoài trong repo này
  // (`chat.znsNotifyEnabled`, `zalo.znsLive`): tắt kênh phải có hiệu lực trong ≤5 phút mà
  // không cần deploy. Env chỉ giữ khoá bí mật (`VAPID_PRIVATE_KEY`).
  //
  // ✅ ĐÃ CÓ ĐƯỜNG ĐỌC TỪ ĐỢT 4: `chayLuotGuiPush` (lib/push/engine.ts) đọc key này ở dòng đầu
  // mỗi lượt cron và THOÁT SẠCH khi tắt — không đọc bảng nào, không đánh dấu dòng nào. Vì thế
  // hậu tố "CHƯA HOẠT ĐỘNG" trong `label` đã được gỡ.
  //
  // ⚠️ "≤5 phút" là con số ĐÚNG, đừng viết thành "ngay": `getSetting` cache `revalidate: 300`
  // (lib/settings/service.ts — docstring ở đầu file đó ghi "60s" là SAI so với code), còn nhánh
  // xoá cache theo tag chỉ chạy được trong Server Action. Màn /admin/cau-hinh-van-hanh sửa qua
  // Server Action nên thường ăn ngay, nhưng một lượt cron đang giữ bản cache vẫn có thể gửi
  // thêm trong tối đa 5 phút sau khi người vận hành gạt tắt.
  //
  // ⚠️ Bật công tắc KHÔNG đủ để kênh chạy: engine còn một cổng thứ hai là ba biến môi trường
  // `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT`. Thiếu hoặc sai hình
  // dạng thì mỗi lượt trả `reason: "NO_VAPID"` và không dòng nào bị đụng.
  //
  // TẮT mặc định. DB trống ở mọi môi trường sẽ rơi về `default` (lib/settings/resolve.ts) nên
  // `true` ở đây nghĩa là tự bật ở cả những nơi chưa ai cấu hình gì.
  //
  // Đặt tạm ở nhóm `system` chứ không mở nhóm `push` riêng: hiện chỉ có MỘT key, và thêm
  // nhóm phải sửa union `SettingGroup` + nhãn ở `settings-editor.tsx`. Khoá cấu hình lưu
  // theo `key` chứ không theo nhóm, nên chuyển sang nhóm riêng về sau là đổi code thuần,
  // không migration. Chuyển khi có ≥3 key push (allowlist tiền tố, trần/ngày…).
  "push.webPushEnabled": def({
    key: "push.webPushEnabled",
    group: "system",
    label: "Bật thông báo đẩy (Web Push) cho nhân viên — cần khai khoá VAPID trước",
    schema: z.boolean(),
    default: false,
    // Kênh bật/tắt toàn hệ: một cơ sở tự tắt thì nhân viên cơ sở đó im lặng mà không ai
    // ở Hội sở biết — đúng loại lỗi câm mà module này sinh ra để tránh.
    centerOverridable: false,
  }),
  // ── Loại thông báo nào được đẩy ───────────────────────────────────────────────────────
  //
  // Trước 13/09/2026 danh sách này là HẰNG SỐ trong `lib/push/allowlist.ts`, nên "đổi loại
  // nào được rung máy" là một lần sửa mã + deploy. Nay nó là tham số vận hành: sửa ở
  // `/admin/cau-hinh-van-hanh`, có lý do, có nhật ký kiểm toán, không cần deploy.
  //
  // ⚠️ VẪN LÀ DANH SÁCH TRẮNG — rỗng nghĩa là KHÔNG đẩy gì, không phải "đẩy tất". Toàn bộ lập
  // luận vì sao trắng-chứ-không-đen nằm ở đầu `lib/push/allowlist.ts`; đừng đảo ở đây.
  //
  // Giá trị phải là TIỀN TỐ ĐÃ KHAI trong `lib/notifications/catalog.ts`. Cổng này quan trọng
  // hơn vẻ ngoài: gõ sai một ký tự (`lead.moi` thiếu dấu hai chấm) thì `startsWith` vẫn khớp
  // đúng loại đó nhưng có thể khớp LẤN sang loại khác sinh sau; còn gõ hẳn một khoá không tồn
  // tại thì danh sách trông như đã bật mà thực tế không bao giờ khớp gì — màn hình nói dối,
  // và không có lỗi nào được ném ra. Chặn ngay ở tầng validate là chỗ rẻ nhất.
  "push.tienToDuocDay": def({
    key: "push.tienToDuocDay",
    group: "system",
    label:
      "Loại thông báo được đẩy Web Push — chọn ở màn Cấu hình thông báo đẩy, để trống = không đẩy loại nào",
    // ⚠️ CỐ Ý không import `catalogPrefixes` để đối chiếu danh mục ở đây, dù đó mới là phép
    // kiểm mạnh nhất. `lint:boundaries` (dependency-cruiser) bắt được 11 vòng import khi thử:
    //     registry → notifications/catalog → notifications/pending-sync → pending-tasks
    //     → settings/service · auth/actor · auth/permission-eval → … → registry
    // `pending-sync` chỉ `import type` từ `pending-tasks` nên vòng đó không tồn tại lúc chạy,
    // nhưng luật `no-circular` của repo không loại trừ import kiểu, và nới luật chung để hợp
    // thức hoá một tính năng là đổi rào cho cả repo — không phải việc của đợt này.
    //
    // Nên chia đôi trách nhiệm: tầng này gác HÌNH DẠNG (thứ không cần biết catalog), còn phép
    // đối chiếu "có thật trong danh mục không" nằm ở `luuLoaiDuocDayAction` — đường ghi DUY
    // NHẤT mà giao diện dùng, và ở đó import catalog không tạo vòng nào.
    schema: z
      .array(z.string())
      .max(200)
      .superRefine((ds, ctx) => {
        const daGap = new Set<string>();
        ds.forEach((d, i) => {
          // Chuỗi rỗng là ca CHẾT NGƯỜI: `"x".startsWith("")` luôn đúng ⇒ một phần tử rỗng
          // biến danh sách trắng thành "đẩy tất cả 51 loại".
          if (d.length === 0) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: [i],
              message: "Chuỗi rỗng khớp MỌI loại thông báo — không được phép",
            });
          } else if (!d.endsWith(":")) {
            // Dấu hai chấm là luật khớp dùng chung với `lib/notifications/catalog.ts`. Thiếu
            // nó thì `lead.moi` khớp lấn sang `lead.moi_gi_do` sinh sau.
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: [i],
              message: `"${d}" phải kết thúc bằng dấu hai chấm`,
            });
          }
          if (daGap.has(d)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: [i],
              message: `"${d}" bị khai hai lần`,
            });
          }
          daGap.add(d);
        });
      }),
    // ⚠️ NEO VÀO HẰNG, KHÔNG GÕ LẠI DANH SÁCH [28/09/2026].
    //
    // Trước đây chỗ này là bản chép tay thứ HAI của `TIEN_TO_MAC_DINH`, và không lưới nào
    // canh chúng bằng nhau: `allowlist.test.ts` ghim cái hằng, còn `default` này thì không
    // ai ghim. Sửa một bên quên bên kia là lệch CÂM — `docTienToDuocDay()` đọc
    // `getGlobalSetting()`, tức đọc `default` NÀY khi DB trống, nên cái hằng mà mọi người
    // đọc để trả lời "mặc định đang đẩy loại nào" sẽ nói một đằng còn hệ chạy một nẻo.
    // Một `import` thì không lệch được.
    default: TIEN_TO_MAC_DINH,
    // Cùng lý do với công tắc tổng: một cơ sở tự tắt một loại thì nhân viên cơ sở đó im lặng
    // mà Hội sở không biết.
    centerOverridable: false,
  }),
  "student.birthdayZnsEnabled": def({
    key: "student.birthdayZnsEnabled",
    group: "student",
    label: "Gửi ZNS chúc mừng sinh nhật cho phụ huynh",
    schema: z.boolean(),
    // Tắt cờ này thì phần nhắc việc Sale/QLCS/GV VẪN chạy — chỉ ngưng tốn tiền tin nhắn.
    default: true,
    centerOverridable: false,
  }),
  // Template ZNS đọc từ DB để đổi mẫu không cần deploy (cùng mẫu zalo.znsTemplateOtp).
  // ⚠️ RỖNG = KHÔNG GỬI (skip an toàn). Mẫu "Chúc mừng sinh nhật" phải được Zalo DUYỆT
  // trước; đặt ID mẫu chưa duyệt vào đây thì mọi cú gửi hỏng — đúng vết mẫu 616899.
  // Duyệt xong PHẢI mở bảng tham số trên ZBS đối chiếu ZNS_BIRTHDAY_PARAM_SPEC rồi mới đặt.
  "zalo.znsTemplateBirthday": def({
    key: "zalo.znsTemplateBirthday",
    group: "student",
    // Ô sửa ở /admin/cau-hinh-van-hanh nhận JSON ⇒ giá trị chuỗi phải có nháy kép.
    // Nhắc ngay trong nhãn, nếu không người nhập gõ 616999 trần → JSON.parse ra SỐ → Zod chặn.
    label: 'Template ID ZNS chúc mừng sinh nhật — nhập dạng "616999", rỗng "" = không gửi',
    schema: z.string().regex(/^[0-9]*$/, "Template ID chỉ gồm chữ số"),
    default: "",
    centerOverridable: false,
  }),
  "crm.dedupWindowDays": def({
    key: "crm.dedupWindowDays",
    group: "crm",
    label: "Cửa sổ chống trùng lead (ngày)",
    schema: z.number().int().min(1).max(365),
    default: 90, // lib/crm/lead-qualify.ts & lib/lead/dedup.ts
    centerOverridable: false,
  }),
  // GĐ3 (chủ dự án chốt câu 5, 25/08/2026) — TRẦN số buổi học thử: siết về 4, nhưng
  // admin đổi được ở /admin/cau-hinh-van-hanh mà không cần deploy.
  //
  // ⚠️ KHÁC `TrialProgramConfig.sessionCount`: cái kia là SỐ BUỔI MẶC ĐỊNH của chương
  // trình (được snapshot vào từng lớp lúc tạo, nên lớp cũ giữ số cũ). Cái này là TRẦN
  // — chặn không cho nhập quá. Hai thứ khác nhau, đừng gộp.
  //
  // Dữ liệu cũ vượt trần KHÔNG bị đụng: trần chỉ kiểm lúc GHI MỚI. Siết rồi mà đi sửa
  // ngược dữ liệu đang chạy là đổi nghiệp vụ sau lưng người dùng.
  // ── Trần tổng hoa hồng ──────────────────────────────────────────────────────
  //
  // 27/08/2026 — chủ dự án chốt NỚI 8% → 9% **và** thôi hardcode: quản trị hệ thống tự
  // sửa ở màn Cấu hình vận hành, không phải sửa code rồi chờ deploy.
  //
  // Trần này phủ Σ 4 tầng Sale (QC · Sale Admin · Sale · QL TT) — đang đúng 8,00% — CỘNG
  // tầng `TRIAL_TEACHER` (+1% GV dạy Trial). Trước 27/08 tầng GV chạy NGOÀI mọi ràng
  // buộc vì trần cũ đã bão hoà; nay cả hai nằm dưới một con số đo được.
  //
  // ⚠️ KHÔNG `centerOverridable`: đây là chính sách tiền của toàn hệ thống. Cho cơ sở tự
  // nới trần là mỗi cơ sở một mức chi hoa hồng, và kế toán không còn một con số để đối.
  //
  // ⚠️ Hạ trần xuống DƯỚI tổng tỉ lệ đang hiệu lực KHÔNG xoá dòng hoa hồng đã sinh. Với engine CŨ
  // (SR.QD.208) nó chỉ chặn lần lưu cấu hình tỉ lệ tiếp theo; với engine MỚI (`lib/hoa-hong`) nó
  // chặn MỌI khoản thu mới của chính sách vượt trần (hold `VUOT_TRAN`, không sinh dòng nào) —
  // nên `saveGlobalSettingAction` TỪ CHỐI hạ dưới tổng của chính sách đang ACTIVE (W2,
  // `lib/hoa-hong/kiem-tran-moi.ts`). Muốn giảm chi thật thì phải hạ tỉ lệ từng tầng, không phải hạ trần.
  "crm.commissionMaxTotalRate": def({
    key: "crm.commissionMaxTotalRate",
    group: "crm",
    label: "Trần tổng tỉ lệ hoa hồng (gồm cả tầng GV dạy Trial)",
    // Chặn dưới 8% = tổng 4 tầng Sale hiện hành: đặt thấp hơn là mọi lần lưu cấu hình
    // tỉ lệ đều ném RATE_EXCEEDS_CAP, tức khoá luôn màn cấu hình hoa hồng.
    schema: z.number().min(TRAN_HOA_HONG_TOI_THIEU).max(TRAN_HOA_HONG_TOI_DA),
    default: 0.09,
    centerOverridable: false,
  }),
  /**
   * TOÀN BỘ chính sách hoa hồng — người vận hành tự thêm/bớt, dev không phải code.
   *
   * Mặc định là bộ chép nguyên văn SR.QD.208 (`CHINH_SACH_MAC_DINH`). Từ lần lưu đầu
   * tiên trở đi, bản trong DB thắng — file mã nguồn chỉ còn là giá trị khởi đầu.
   *
   * ⚠️ `centerOverridable: true`: PL08 Điều 4 nói "doanh thu ghi nhận tại Trung tâm nào
   * thì chi phí hoa hồng hạch toán tại Trung tâm đó", nên từng cơ sở phải đè được. Mở cơ
   * sở mới = khai dữ liệu, không sửa mã — đúng nguyên tắc của PRODUCT.md.
   */
  "crm.commissionPolicies": def({
    key: "crm.commissionPolicies",
    group: "crm",
    label: "Chính sách hoa hồng (theo SR.QD.208)",
    schema: chinhSachHoaHongSchema,
    default: CHINH_SACH_MAC_DINH,
    centerOverridable: true,
  }),
  // ── NGUỒN LEAD & ENGINE HOA HỒNG MỚI [08/10/2026, docs/source-commission/05 §2] ────────────
  //
  // Đọc ở HAI chỗ duy nhất: `lib/nguon/feature.ts` (mọi khoá `nguon.*`) và `lib/hoa-hong/feature.ts`
  // (`hoaHong.engineBat`) — lưới `[NHH-FLG-05]` / `[NHH-FLG-11b]` đếm số chỗ nhắc chuỗi khoá ngoài hai
  // tệp đó = 0. Trong DB chứ không env, cùng lý do `billing.hoaDonEnabled`: người vận hành bật được,
  // thấy được, và AuditLog ghi ai bật lúc nào. Tên master là `nguon.enabled` (chốt 08/10/2026),
  // THAY `nguon.quanLyNguonBat` trong bản đặc tả đầu.
  //
  // ⚠️ MẶC ĐỊNH TẮT cả năm cờ bật/tắt: `true` lọt vào đây là bật ghi attribution / sổ hoa hồng cho
  // TOÀN prod ngay lần deploy kế tiếp. Cờ con (autoAttribution, pageMapping, referral, manualReview)
  // chỉ có nghĩa khi `nguon.enabled` BẬT — phép giải ở `hopCoNguon` (hàm thuần).
  // ⚠️ `centerOverridable: false` cho cờ master + cờ con: dữ liệu attribution phải đủ 100% — một cơ sở
  // tắt riêng là lead của cơ sở đó rơi khỏi mọi báo cáo nguồn. Chỉ cờ ÉP CHỌN (ô nhập) mới theo cơ sở.
  "nguon.enabled": def({
    key: "nguon.enabled",
    group: "crm",
    label: "Quản lý nguồn lead: ghi nguồn gốc ở mọi đường tạo lead (công tắc tổng)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "nguon.autoAttribution": def({
    key: "nguon.autoAttribution",
    group: "crm",
    label: "Nguồn lead: tự quy nguồn theo tín hiệu (chỉ có nghĩa khi công tắc tổng bật)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "nguon.pageMapping": def({
    key: "nguon.pageMapping",
    group: "crm",
    label: "Nguồn lead: quy nguồn theo Page Facebook (chỉ có nghĩa khi công tắc tổng bật)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "nguon.referral": def({
    key: "nguon.referral",
    group: "crm",
    label: "Nguồn lead: ghi người giới thiệu / mã giới thiệu (chỉ có nghĩa khi công tắc tổng bật)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "nguon.manualReview": def({
    key: "nguon.manualReview",
    group: "crm",
    label: "Nguồn lead: đưa ca không tự quy được vào hàng chờ xem tay (chỉ có nghĩa khi công tắc tổng bật)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // ÉP CHỌN NGUỒN — ĐÚNG MỘT khoá theo cơ sở, để pilot từng cơ sở (05 §2.2b).
  //
  // ⚠️ `qlcsSuaDuoc: false` TƯỜNG MINH (không phải "vắng mặt"): quản lý cơ sở KHÔNG tự bật/gỡ cổng
  // của chính mình. Gỡ cổng ép chọn của cơ sở mình là tự nới luật nhập nguồn cho chính người bị đo;
  // chỉ Quản trị tối cao ghi được override. Ca `[NHH-SEC-11]` canh.
  "nguon.epChonNguon": def({
    key: "nguon.epChonNguon",
    group: "crm",
    label: "Ép chọn nguồn khi nhập lead (bỏ ô gõ tự do, bắt chọn nguồn + người giới thiệu)",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
    qlcsSuaDuoc: false,
  }),
  // Cửa sổ ghi công theo ngày: sau ngần ấy ngày kể từ lúc lead vào, khoản thu mới KHÔNG sinh hoa hồng
  // thu hút (acquisition). Quá hạn thì GIỮ NGUỒN, không đổi sang UNKNOWN (chủ dự án chốt 08/10/2026).
  "nguon.cuaSoGhiCongNgay": def({
    key: "nguon.cuaSoGhiCongNgay",
    group: "crm",
    label: "Cửa sổ ghi công nguồn (số ngày kể từ lúc lead vào)",
    schema: z.number().int().min(1).max(3650),
    default: 90,
    centerOverridable: false,
  }),
  // Nguồn của Page TẠM THỜI nằm ở đây (pageId → nhóm nguồn [+ chiến dịch]) vì cột
  // `FacebookPageMapping.sourceId` đã dời sang PR7. `.strict()`: trường lạ (vd `sourceId`) bị TỪ CHỐI
  // thay vì lặng lẽ bị bỏ — gõ nhầm tên trường là mapping không có tác dụng mà không lỗi nào báo.
  // Nhóm đích khi chỉ biết "nhân sự giới thiệu" (không ai chọn rõ nhóm). Mã nhóm là DỮ LIỆU CẤU HÌNH: admin tạo nguồn nhân sự mới rồi trỏ vào đây,
  // không sửa mã. Nhóm đích phải ACTIVE và là nhóm kiểu nhân sự (referrerRequirement = EMPLOYEE) — luật quy nguồn kiểm theo thuộc tính, trỏ sai thì
  // luật bỏ qua chứ không ghi người giới thiệu vào nhóm không cần người.
  "nguon.nhomNhanSuMacDinh": def({
    key: "nguon.nhomNhanSuMacDinh",
    group: "crm",
    label: "Nguồn mặc định của nhân sự giới thiệu (mã nhóm nguồn)",
    schema: z.string().trim().min(1).max(64),
    default: "EMPLOYEE_REFERRAL",
    centerOverridable: false,
  }),
  "nguon.bangNguonTheoPage": def({
    key: "nguon.bangNguonTheoPage",
    group: "crm",
    label: "Bảng nguồn theo Page Facebook (mã Page → mã nhóm nguồn, mã chiến dịch tuỳ chọn)",
    schema: z.record(
      z.string().trim().min(1),
      z
        .object({
          groupCode: z.string().trim().min(1),
          campaignCode: z.string().trim().min(1).optional(),
        })
        .strict(),
    ),
    default: {} as Record<string, { groupCode: string; campaignCode?: string }>,
    centerOverridable: false,
  }),
  // Công tắc ENGINE hoa hồng mới (sổ + kỳ mới). Độc lập với `nguon.enabled` (05 §2.2). Mốc kỳ cutover
  // (`hoaHong.kyCutover`, ngay dưới) CÓ trong registry nhưng `ghiQuaActionRieng`: chỉ `datMocCutover` ghi được (PR5c, 05 §2.2c).
  "hoaHong.engineBat": def({
    key: "hoaHong.engineBat",
    group: "crm",
    label: "Engine hoa hồng mới: tính và ghi sổ hoa hồng theo kỳ mới (công tắc tổng của tiền)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // AFFILIATE (AFF-P0b, 12/10/2026): công tắc các tab Affiliate / Campaign / Website của module Nguồn Lead & Hoa hồng. Đọc ở MỘT chỗ duy nhất
  // (`laAffiliateBat`, lib/affiliate/feature.ts). MẶC ĐỊNH TẮT; chỉ có nghĩa khi `nguon.enabled` BẬT (campaign trỏ vào danh mục nguồn) — phép giải ở
  // `hopCoAffiliate` (thuần). Cờ này gác MÀN, phần quản trị và việc NHẬN/GHI NHẬN referral + attribution Affiliate MỚI (doc 12 §11.9); nó không bật cũng không TẮT việc tính tiền (engine hoa hồng có cờ riêng:
  // `hoaHong.engineBat` là công tắc tổng của tài chính).
  "affiliate.enabled": def({
    key: "affiliate.enabled",
    group: "crm",
    label: "Affiliate / người giới thiệu: nhận và ghi nhận khách giới thiệu mới, hiện các tab Affiliate, Campaign, Website",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // XUẤT BẢNG CHI (05 §2.2, PR9): bật thì màn Kỳ cho Xuất bảng chi (xlsx) và Đánh dấu đã chi — kỳ đi tiếp LOCKED → EXPORTED → PAID. Tắt thì kỳ DỪNG ở LOCKED.
  // Mặc định TẮT: chưa bật thì không ai xuất được số tiền thật ra khỏi hệ thống. Đọc ở MỘT hàm (`laXuatLuongBat`, lib/hoa-hong/feature.ts) — lưới `[NHH-KY-FLG-02]`.
  "hoaHong.xuatLuongBat": def({
    key: "hoaHong.xuatLuongBat",
    group: "crm",
    label: "Cho xuất bảng chi và đánh dấu đã chi hoa hồng (kỳ đã khoá)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // Thuế VAT của học phí theo NGÀY GỐC của khoản thu (04 §4.2, D15). Rỗng = 0% — mặc định cho tới khi kế toán chốt
  // `Payment.amount` đang nhập trước hay sau VAT (04 Q2). Schema dùng CHUNG với engine (`vatTheoNgaySchema`, lib/hoa-hong/tien.ts):
  // bảng sai hình dạng bị TỪ CHỐI lúc lưu thay vì làm engine ném giữa chừng. Dòng sổ CHỤP vatRate lúc tính; đổi bảng này KHÔNG
  // tính lại dòng cũ và khoản hoàn dùng VAT của dòng gốc.
  // MỐC CUTOVER: kỳ "YYYY-MM" mà từ đó sổ hoa hồng thuộc engine MỚI; kỳ cũ CHỈ ĐỌC. `null` = chưa chuyển. KHÔNG sửa được ở màn này — `datMocCutover` (cổng DB:
  // manifest kỳ đã duyệt, không dời mốc khi đã có dòng sổ mới…) là đường ghi duy nhất. Engine đọc THẲNG `SystemSetting` (không qua `getSetting` — cache 300 giây).
  "hoaHong.kyCutover": def({
    key: "hoaHong.kyCutover",
    group: "crm",
    label: "Mốc chuyển sang hoa hồng mới (kỳ YYYY-MM; chỉ đặt bằng thao tác chuyển đổi có kiểm soát)",
    schema: z
      .string()
      .regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/)
      .nullable(),
    default: null as string | null,
    centerOverridable: false,
    ghiQuaActionRieng: true,
  }),
  "hoaHong.vatTheoNgay": def({
    key: "hoaHong.vatTheoNgay",
    group: "crm",
    label: "VAT học phí theo ngày (bảng mốc: từ ngày → tỉ lệ)",
    schema: vatTheoNgaySchema,
    default: [] as z.infer<typeof vatTheoNgaySchema>,
    centerOverridable: false,
  }),
  // Số tháng gần nhất mà cron đối soát tuần quét lại để phát hiện đầu vào TRÔI (04 §12.1 Q5). 0 = tắt đối soát nền.
  "hoaHong.soThangDoiSoat": def({
    key: "hoaHong.soThangDoiSoat",
    group: "crm",
    label: "Đối soát hoa hồng: số tháng gần nhất quét lại mỗi tuần",
    schema: z.number().int().min(0).max(24),
    default: 3,
    centerOverridable: false,
  }),
  // NGƯỠNG DUYỆT HAI CẤP của điều chỉnh hoa hồng (khiếu nại tiền · đổi nguồn sau thu) — hướng B+C, 16/10/2026. Điều chỉnh có giá trị tuyệt đối TỪ mức này trở lên
  // (hoặc vượt cận tiền hợp lý của giao dịch) phải có HAI người duyệt khác nhau và khác người đề xuất. MẶC ĐỊNH 10.000.000 đ là con số khởi điểm, quản trị hệ thống chỉnh được.
  // Engine đọc THẲNG `SystemSetting` trong transaction (không qua `getSetting` — cache 300 giây) và CHỤP vào đề xuất; giá trị hỏng ⇒ fail-closed (cấp hai).
  "hoaHong.nguongDuyetHaiCap": def({
    key: "hoaHong.nguongDuyetHaiCap",
    group: "crm",
    label: "Hoa hồng: điều chỉnh từ mức này trở lên phải có hai người duyệt (đồng)",
    // Trần = số nguyên 32 bit (2.147.483.647 đ ≈ 2,1 tỷ): ngưỡng được CHỤP vào cột INTEGER `CommissionAdjustmentRequest.thresholdSnapshot`; trần cũ 100 tỷ cho phép nhập một giá trị mà chụp xong
    // thì Postgres ném "value out of range for type integer" — đề xuất không lập được thay vì được đẩy lên cấp hai (08 §17.v4.Q). Dòng đã lưu quá trần coi là HỎNG ⇒ fail-closed (cấp hai).
    schema: z.number().int().min(0).max(2_147_483_647),
    default: 10_000_000,
    centerOverridable: false,
  }),
  "crm.trialMaxSessions": def({
    key: "crm.trialMaxSessions",
    group: "crm",
    label: "Trần số buổi học thử mỗi ca",
    schema: z.number().int().min(1).max(60),
    default: 4,
    centerOverridable: true,
  }),
  // C-05 — CẢNH BÁO LEAD TREO. Quyết định 12(a) của chủ dự án (24/08/2026): vàng ≥ 2
  // ngày, đỏ ≥ 7 ngày, **cả hai `centerOverridable`** (nguyên văn: "không hardcode").
  //
  // ⚠️ Default ở đây phải BẰNG `STALE_LEAD_WARN_DAYS`/`STALE_LEAD_DANGER_DAYS` của
  // `lib/lead/stale-lead.ts` — file kia là hằng dùng khi CHƯA đọc được cấu hình (test
  // thuần, component client), file này là giá trị người vận hành sửa được. Hai chỗ lệch
  // nhau là bảng và cấu hình nói hai ngưỡng khác nhau; `registry.test.ts` ghim lại.
  //
  // ⚠️ KHÁC hẳn `crm.sla.*` ngay dưới: nhóm SLA đo phễu SR.QD.217 tính bằng PHÚT và
  // đếm từ mốc phễu; hai key này đếm NGÀY từ lần TIẾP CẬN gần nhất
  // (`lastLeadOutreachAt`, `lib/lead/activity-clock.ts`) — mốc khác, đơn vị khác.
  "crm.staleLeadWarnDays": def({
    key: "crm.staleLeadWarnDays",
    group: "crm",
    label: "Lead treo — cảnh báo VÀNG khi chưa tiếp cận (ngày)",
    // min 1: đặt 0 là mọi lead đỏ ngay lúc vừa vào hệ thống ⇒ cột cảnh báo thành nhiễu
    // trắng và người dùng tắt mắt với nó.
    schema: z.number().int().min(1).max(365),
    default: 2, // lib/lead/stale-lead.ts STALE_LEAD_WARN_DAYS
    centerOverridable: true,
  }),
  "crm.staleLeadDangerDays": def({
    key: "crm.staleLeadDangerDays",
    group: "crm",
    label: "Lead treo — cảnh báo ĐỎ khi chưa tiếp cận (ngày)",
    schema: z.number().int().min(1).max(365),
    default: 7, // lib/lead/stale-lead.ts STALE_LEAD_DANGER_DAYS
    centerOverridable: true,
  }),
  // SLA phễu SR.QD.217 (lib/crm/sla.ts SLA_THRESHOLDS) — ngưỡng tính bằng PHÚT.
  "crm.sla.respondMinutes": def({
    key: "crm.sla.respondMinutes",
    group: "crm",
    label: "SLA-0: chưa phản hồi tin nhắn (phút)",
    schema: z.number().int().min(1).max(1440),
    default: 5, // 5'
    centerOverridable: false,
  }),
  "crm.sla.handoverMinutes": def({
    key: "crm.sla.handoverMinutes",
    group: "crm",
    label: "SLA-1: chưa bàn giao lead sau L2 (phút)",
    schema: z.number().int().min(1).max(10080),
    default: 240, // 4h
    centerOverridable: false,
  }),
  "crm.sla.assignMinutes": def({
    key: "crm.sla.assignMinutes",
    group: "crm",
    label: "SLA-2: chưa phân công Sale (phút)",
    schema: z.number().int().min(1).max(10080),
    default: 30, // 30'
    centerOverridable: false,
  }),
  "crm.sla.contactMinutes": def({
    key: "crm.sla.contactMinutes",
    group: "crm",
    label: "SLA-3: chưa liên hệ khách sau phân công (phút)",
    schema: z.number().int().min(1).max(10080),
    default: 180, // 3h
    centerOverridable: false,
  }),
  "crm.sla.silentMinutes": def({
    key: "crm.sla.silentMinutes",
    group: "crm",
    label: "SLA-4: lead im lặng chưa xử lý (phút)",
    schema: z.number().int().min(1).max(43200),
    default: 2880, // 2 ngày
    centerOverridable: false,
  }),
  "sla.leadIdleHours": def({
    key: "sla.leadIdleHours",
    group: "crm",
    label: "R7-01: lead NEW/ASSIGNED im lặng coi là idle (giờ)",
    schema: z.number().int().min(1).max(720),
    default: 24, // QĐ-O: 24h không hoạt động
    centerOverridable: true,
  }),
  // ── Module chấm công v3 (L1 · 06/09/2026) — PHẦN 6b "tự vận hành": không tham số nào
  // của module sống trong code. Mọi key đè được theo cơ sở. Đọc qua getSetting(key,{orgUnitId}).
  "shift.weeklyOffDays": def({
    key: "shift.weeklyOffDays",
    group: "shift",
    label: "Ngày nghỉ tuần (0=CN … 6=T7)",
    schema: z.array(z.number().int().min(0).max(6)).max(7),
    default: [1], // Thứ Hai toàn Trung tâm nghỉ (Sheet 29/08) — công chuẩn = ngày trong kỳ − nghỉ tuần − lễ
    centerOverridable: true,
  }),
  // Đợt 4 đơn từ (08/10/2026): phút OT được trả làm tròn XUỐNG bội số này. Mặc định 0 = trả đúng
  // phút làm thật trong khung đã duyệt (chưa có chính sách làm tròn — Q-3 còn mở).
  "shift.otLamTronPhut": def({
    key: "shift.otLamTronPhut",
    group: "shift",
    label: "Làm tròn phút tăng ca được trả (phút) — 0 = không làm tròn",
    schema: z.number().int().min(0).max(60),
    default: 0,
    centerOverridable: true,
  }),
  // Đợt 6 đơn từ (08/10/2026): ngày ĐI CÔNG TÁC theo đơn đã duyệt tính công thế nào.
  //   DU_CONG      — mặc định đủ công theo ca, không đòi quét (chủ dự án chốt QĐ-3 07/10/2026).
  //   CO_CHAM_CONG — vẫn chấm công (không ràng buộc nơi), thiếu lượt thì gắn cờ như ngày thường.
  "shift.congTacCheDo": def({
    key: "shift.congTacCheDo",
    group: "shift",
    label: "Ngày đi công tác (đơn đã duyệt): DU_CONG = đủ công theo ca · CO_CHAM_CONG = vẫn phải chấm",
    schema: z.enum(["DU_CONG", "CO_CHAM_CONG"]),
    default: "DU_CONG",
    centerOverridable: true,
  }),
  // Đợt 5/10: khung giờ của đơn làm từ xa / chấm ngoài địa điểm được nới thêm bấy nhiêu phút hai đầu
  // để người xin 14:00–16:00 quét ra lúc 16:05 vẫn ghi được.
  "shift.chamNgoaiDungSaiPhut": def({
    key: "shift.chamNgoaiDungSaiPhut",
    group: "shift",
    label: "Dung sai hai đầu khung giờ chấm công ngoài địa điểm / làm từ xa (phút)",
    schema: z.number().int().min(0).max(120),
    default: 30,
    centerOverridable: true,
  }),
  // Đợt 8 đơn từ (08/10/2026): OT được trả quy đổi thế nào. TRA_TIEN (mặc định AN TOÀN — không vừa trả
  // tiền vừa cho nghỉ, BA 5.2) · NGHI_BU = cộng vào quỹ nghỉ bù theo `shift.nghiBuTyLe`.
  "shift.otQuyDoi": def({
    key: "shift.otQuyDoi",
    group: "shift",
    label: "Tăng ca được trả quy đổi: TRA_TIEN (không sinh nghỉ bù) · NGHI_BU (cộng quỹ nghỉ bù)",
    schema: z.enum(["TRA_TIEN", "NGHI_BU"]),
    default: "TRA_TIEN",
    centerOverridable: true,
  }),
  // Đợt 9: phút LÀM NGÀY NGHỈ / LỄ (theo đơn đã duyệt) có cộng quỹ nghỉ bù không. Chụp vào đơn LÚC
  // DUYỆT — đổi về sau không hồi tố.
  "shift.lamNgayNghiQuyDoi": def({
    key: "shift.lamNgayNghiQuyDoi",
    group: "shift",
    label: "Làm ngày nghỉ / lễ được quy đổi: TRA_TIEN (không sinh nghỉ bù) · NGHI_BU (cộng quỹ nghỉ bù)",
    schema: z.enum(["TRA_TIEN", "NGHI_BU"]),
    default: "TRA_TIEN",
    centerOverridable: true,
  }),
  "shift.nghiBuTyLe": def({
    key: "shift.nghiBuTyLe",
    group: "shift",
    label: "Mỗi phút làm thêm (OT / làm ngày nghỉ) được quy đổi thành bao nhiêu phút nghỉ bù",
    schema: z.number().min(0.1).max(5),
    default: 1,
    centerOverridable: true,
  }),
  // ── P2.1A SỔ PHÉP NĂM (11/10/2026) — HẠ TẦNG, CHÍNH SÁCH CHƯA CHỐT ─────────────────────────────
  // Chủ dự án hoãn quỹ phép năm 08/10 ("không hardcode 12 ngày"). Bốn khoá dưới chỉ điều khiển việc
  // ĐƠN NGHỈ có ghi vào sổ hay không; mức cấp quỹ (Q-1..Q-9) vẫn do người vận hành ghi tay (bút toán
  // OPENING / MANUAL_ADJUSTMENT) cho tới khi có quyết định. Mặc định TẮT ⇒ hành vi duyệt đơn như cũ.
  "shift.soPhepBat": def({
    key: "shift.soPhepBat",
    group: "shift",
    label: "Bật sổ phép năm: duyệt đơn nghỉ phép thì trừ quỹ, huỷ thì hoàn quỹ",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "shift.soPhepMaLoai": def({
    key: "shift.soPhepMaLoai",
    group: "shift",
    label: "Mã loại nghỉ trừ vào quỹ phép năm",
    schema: z.string().trim().min(1).max(32),
    default: "NGHI_PHEP",
    centerOverridable: false,
  }),
  "shift.soPhepPhutMotNgay": def({
    key: "shift.soPhepPhutMotNgay",
    group: "shift",
    label: "Một ngày phép quy ra bao nhiêu phút (nghỉ cả ngày trừ ngần này mỗi ngày làm việc)",
    schema: z.number().int().min(60).max(720),
    default: 480,
    centerOverridable: false,
  }),
  "shift.soPhepChoAm": def({
    key: "shift.soPhepChoAm",
    group: "shift",
    label: "Cho ứng phép (quỹ được âm khi duyệt đơn nghỉ)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "shift.lateGraceMinutes": def({
    key: "shift.lateGraceMinutes",
    group: "shift",
    label: "Dung sai đi muộn theo ca (phút) — quá mức này mới gắn cờ DI_MUON",
    schema: z.number().int().min(0).max(180),
    default: 30, // T-12
    centerOverridable: true,
  }),
  // ── Nội quy: đếm lần trễ và mức trừ (chốt 07/09/2026) ────────────────────────────────
  // Tách RIÊNG khỏi `shift.lateGraceMinutes` có chủ đích. Dung sai 30′ ở trên là để GẮN CỜ
  // cho quản lý rà; lấy luôn nó làm căn cứ phạt thì người vào muộn 25′ không bị tính lần
  // nào — tức nội quy có cũng như không.
  "shift.latePenaltyGraceMinutes": def({
    key: "shift.latePenaltyGraceMinutes",
    group: "shift",
    label: "Trễ quá bao nhiêu phút thì tính 1 lần trễ (dùng để trừ % nội quy)",
    schema: z.number().int().min(0).max(120),
    default: 15, // chủ dự án chốt 06/09
    centerOverridable: true,
  }),
  "shift.penaltyLatePercent": def({
    key: "shift.penaltyLatePercent",
    group: "shift",
    label: "Trừ bao nhiêu % nội quy cho MỖI lần đi trễ",
    schema: z.number().min(0).max(100),
    default: 0.5,
    centerOverridable: true,
  }),
  "shift.penaltyAbsentPercent": def({
    key: "shift.penaltyAbsentPercent",
    group: "shift",
    label: "Trừ bao nhiêu % nội quy cho MỖI ngày nghỉ không phép (quản lý đã xác nhận)",
    schema: z.number().min(0).max(100),
    default: 2,
    centerOverridable: true,
  }),
  "shift.earlyArrivalMinutes": def({
    key: "shift.earlyArrivalMinutes",
    group: "shift",
    label: "Có mặt trước ca (phút) — chỉ nhắc, không phạt",
    schema: z.number().int().min(0).max(60),
    default: 10, // quy định Sheet: có mặt trước ca 10 phút
    centerOverridable: true,
  }),
  "shift.maxLogsPerDay": def({
    key: "shift.maxLogsPerDay",
    group: "shift",
    label: "Trần lượt quét mỗi người mỗi ngày (vượt vẫn ghi + cờ VUOT_TRAN)",
    schema: z.number().int().min(2).max(50),
    default: 10,
    centerOverridable: true,
  }),
  "shift.pairingMaxGapMinutes": def({
    key: "shift.pairingMaxGapMinutes",
    group: "shift",
    label: "Cửa sổ nhận diện buổi khi ghép cặp vào/ra (± phút quanh mốc ca)",
    schema: z.number().int().min(15).max(240),
    default: 60,
    centerOverridable: true,
  }),
  "shift.duplicateTapMinutes": def({
    key: "shift.duplicateTapMinutes",
    group: "shift",
    label: "Hai lượt quét cách nhau dưới mức này (phút) coi là bấm trùng",
    schema: z.number().int().min(0).max(30),
    default: 2,
    centerOverridable: true,
  }),
  "shift.briefNoteHourVN": def({
    key: "shift.briefNoteHourVN",
    group: "shift",
    label: "Giờ gửi tin nhắc lịch ngày mai (giờ VN, 0–23)",
    schema: z.number().int().min(0).max(23),
    default: 19,
    centerOverridable: true,
  }),
  "shift.requestNoticeDays": def({
    key: "shift.requestNoticeDays",
    group: "shift",
    label: "Báo nghỉ / đổi ca trước ít nhất (ngày) — nộp sát hơn bị đánh dấu Nộp muộn",
    schema: z.number().int().min(0).max(30),
    default: 2, // quy định Sheet
    centerOverridable: true,
  }),
  // ── P2.2 XÁC NHẬN CÔNG + KHIẾU NẠI CÔNG [11/10/2026] ──────────────────────────────────────
  //
  // Mặc định TẮT: kỳ tháng 10 chốt đầu tháng 11, TRƯỚC cutover 01/12 — bật sẵn là cổng "còn khiếu
  // nại thì không chốt" có thể chặn chốt kỳ của mọi cơ sở giữa lúc chạy song song. Tắt ⇒ màn nhân sự
  // không hiện ô xác nhận / khiếu nại, action từ chối, và `lockPeriod` không hỏi khiếu nại.
  // ── P2.3 THIẾT BỊ CHẤM CÔNG [11/10/2026] ──────────────────────────────────────────────────
  // OFF (mặc định) ⇒ không cookie, không đọc/ghi `StaffDevice`. OBSERVE ⇒ ghi nhận + gắn cờ, KHÔNG chặn.
  // ENFORCE ⇒ chặn thiết bị đã thu hồi / báo mất; thiết bị chưa tin cậy thì tuỳ `thietBiChoPhepKhanCap`.
  // Không bật ENFORCE trên prod khi chưa chạy OBSERVE đủ lâu (không khoá cửa hàng loạt).
  // ── P2.4 DANH SÁCH IP [11/10/2026] ─ dùng `WorkLocation.ipAllowlist` có sẵn. OFF mặc định. ENFORCE chỉ
  // chặn điểm ĐÃ khai danh sách; không đọc được IP / ngữ cảnh miễn thì không chặn (không khoá cửa hàng loạt).
  "shift.ipCheDo": def({
    key: "shift.ipCheDo",
    group: "shift",
    label: "Chế độ kiểm mạng (IP) khi chấm công tại điểm (P2.4)",
    schema: z.enum(["OFF", "OBSERVE", "WARNING", "ENFORCE"]),
    default: "OFF",
    centerOverridable: false,
  }),
  "shift.thietBiCheDo": def({
    key: "shift.thietBiCheDo",
    group: "shift",
    label: "Chế độ kiểm thiết bị chấm công (P2.3)",
    schema: z.enum(["OFF", "OBSERVE", "ENFORCE"]),
    default: "OFF",
    centerOverridable: false,
  }),
  "shift.thietBiToiDa": def({
    key: "shift.thietBiToiDa",
    group: "shift",
    label: "Số thiết bị tin cậy tối đa mỗi người",
    schema: z.number().int().min(1).max(5),
    default: 2,
    centerOverridable: false,
  }),
  "shift.thietBiTuTinCayDauTien": def({
    key: "shift.thietBiTuTinCayDauTien",
    group: "shift",
    label: "Thiết bị đầu tiên của một người tự được tin cậy",
    schema: z.boolean(),
    default: true,
    centerOverridable: false,
  }),
  "shift.thietBiChoPhepKhanCap": def({
    key: "shift.thietBiChoPhepKhanCap",
    group: "shift",
    label: "ENFORCE: vẫn cho chấm từ thiết bị chưa tin cậy (gắn cờ để rà)",
    schema: z.boolean(),
    default: true,
    centerOverridable: false,
  }),
  "shift.xacNhanCongBat": def({
    key: "shift.xacNhanCongBat",
    group: "shift",
    label: "Bật xác nhận công + khiếu nại công (P2.2)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // ── Công Parttime SR.QD.238 — BỐN công tắc ĐỘC LẬP (thay `shift.phanCongNhanLopBat`, 18/10/2026). Mặc định TẮT toàn hệ thống,
  // ghi đè được theo cơ sở để thí điểm MỘT cơ sở. KHÔNG khai `qlcsSuaDuoc` ⇒ chỉ Quản trị tối cao bật / tắt (kể cả ghi đè cơ sở).
  // Luật đọc: lib/parttime/cong-tac.ts (+ RBAC v2 bắt buộc cho ba công tắc có ghi). Đợt bật: docs/cham-cong/parttime/16-PILOT-PLAN.md.
  "shift.parttimeStaffingEnabled": def({
    key: "shift.parttimeStaffingEnabled",
    group: "shift",
    label: "Parttime: phân công buổi + xác nhận nhận lớp (SR.QD.238)",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  // GĐ5 phân công gộp (27/10/2026): book học bù / Trial ⇒ TỰ XẾP người đang trực đúng ca (`lib/phan-cong/tu-xep-db.ts`). Chỉ có
  // hiệu lực khi công tắc phân công buổi (STAFFING) cũng bật ở cơ sở đó. Mặc định TẮT; không `qlcsSuaDuoc` ⇒ chỉ Quản trị tối cao.
  "shift.phanCongTuXepBuTrialBat": def({
    key: "shift.phanCongTuXepBuTrialBat",
    group: "shift",
    label: "Phân công: tự xếp học bù / Trial cho người đang trực",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  // GĐ6 phân công gộp (05/11/2026) — MỐC của luật công Parttime mới (công tính khi đọc theo ô, phản ánh, ghi cứng WorkUnit lúc chốt kỳ,
  // trần mốc = số cặp × 2). "YYYY-MM-DD" = NGÀY đầu đi luật mới ("YYYY-MM" cũ = ngày 01); rỗng = TẮT. Sàn cứng 01/11/2026 trong
  // `ngayBatDauLuatMoi` (chốt 8: kỳ ≤ 10 luôn luật cũ). Mốc giữa tháng ⇒ kỳ TRỘN (`luatKy` = "TRON", hỏi `luatNgay` từng ngày).
  // Toàn hệ thống, chỉ Quản trị tối cao. Tên KHÔNG kết thúc bằng `Enabled` (không phải công tắc bật/tắt).
  "shift.parttimeLuatCongMoiTuKy": def({
    key: "shift.parttimeLuatCongMoiTuKy",
    group: "shift",
    label: "Parttime: ngày bắt đầu luật công mới (YYYY-MM-DD, rỗng = tắt)",
    schema: z.string().regex(/^(\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/, "Ngày dạng YYYY-MM-DD (hoặc kỳ YYYY-MM), hoặc để trống"),
    // CHỦ DỰ ÁN CHỐT 08/11/2026 (trong chat): GV parttime chấm công HOÀN TOÀN theo phân công TỪ 01/11/2026, và dùng CHÍNH khoá này làm
    // mốc chuyển nguồn công (một mốc cho mọi màn — `chamTheoPhanCong`, lib/parttime/cham-theo-phan-cong.ts). Đảo mặc định 15/11 (chốt 29/10).
    // Trước 29/10 mặc định là RỖNG (fail-closed): kỳ áp dụng là chính sách, không tự bật vì code lên `main`. `[KY11-01]` `[KY11-02]` ghim.
    default: "2026-11-01",
    centerOverridable: false,
  }),
  "shift.parttimeAttendanceContextEnabled": def({
    key: "shift.parttimeAttendanceContextEnabled",
    group: "shift",
    label: "Parttime: nút Chấm công theo ngữ cảnh dạy / trực (SR.QD.238)",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  "shift.parttimeWorkUnitShadowEnabled": def({
    key: "shift.parttimeWorkUnitShadowEnabled",
    group: "shift",
    label: "Parttime: đối soát + đơn vị công việc (chạy bóng, KHÔNG phải căn cứ lương)",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  "shift.parttimeCompensationEnabled": def({
    key: "shift.parttimeCompensationEnabled",
    group: "shift",
    label: "Parttime: quyết khoản điều chỉnh tiền + số liệu tháng là căn cứ lương",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  // ── Công Parttime — chuyển đổi (cutover) Q5 / Q6 / Q8. Mặc định = KHÔNG grace · KHÔNG hạn nhận lớp (không leo thang) · xác
  // nhận tháng KHÔNG chặn chốt kỳ. Luật thuần: lib/parttime/cutover-luat.ts. Chỉ Quản trị tối cao sửa (không `qlcsSuaDuoc`).
  "shift.parttimeCutoverGraceDen": def({
    key: "shift.parttimeCutoverGraceDen",
    group: "shift",
    label: "Parttime chuyển đổi: phân công nhập từ lịch cũ được chấm công khi chưa xác nhận tới hết ngày (rỗng = không)",
    schema: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Ngày dạng YYYY-MM-DD hoặc để trống"),
    default: "",
    centerOverridable: true,
  }),
  "shift.parttimeXacNhanThangBatBuoc": def({
    key: "shift.parttimeXacNhanThangBatBuoc",
    group: "shift",
    label: "Parttime: bắt buộc nhân viên xác nhận bảng công tháng trước khi chốt kỳ",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  // ── Công Parttime P4 — dung sai PHÂN LOẠI bằng chứng (không trừ tiền, không đổi công). Mốc so là giờ PHẢI CÓ MẶT của
  //    buổi (bắt đầu − chuẩn bị theo chính sách), KHÁC `shift.lateGraceMinutes` (30' của bảng công ngày): dùng chung thì
  //    vào 17:56 cho buổi phải có mặt 17:50 không bao giờ là "đi muộn".
  "shift.parttimeTreVaoPhut": def({
    key: "shift.parttimeTreVaoPhut",
    group: "shift",
    label: "Phân công parttime: số phút vào muộn vẫn coi là đúng giờ (so với giờ phải có mặt)",
    schema: z.number().int().min(0).max(60),
    default: 0,
    centerOverridable: true,
  }),
  "shift.parttimeVeSomPhut": def({
    key: "shift.parttimeVeSomPhut",
    group: "shift",
    label: "Phân công parttime: số phút ra sớm vẫn coi là đủ buổi (so với giờ kết thúc buổi)",
    schema: z.number().int().min(0).max(60),
    default: 0,
    centerOverridable: true,
  }),
  // ── P2.6 ZNS cho nhân sự (chấm công) — D-03: chỉ bật SAU KHI Zalo duyệt mẫu. Trạng thái an toàn = không gửi.
  "shift.znsBat": def({
    key: "shift.znsBat",
    group: "shift",
    label: "Gửi ZNS cho nhân sự: mời xác nhận công + khiếu nại công đã xử lý (P2.6)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "shift.znsMauMoiXacNhan": def({
    key: "shift.znsMauMoiXacNhan",
    group: "shift",
    // Ô sửa ở /admin/cau-hinh-van-hanh nhận JSON ⇒ chuỗi phải có nháy kép.
    label: 'Template ID ZNS "mời xác nhận công" (tham số ten, ky) — dạng "616999", rỗng "" = không gửi',
    schema: z.string().regex(/^[0-9]*$/, "Template ID chỉ gồm chữ số"),
    default: "",
    centerOverridable: false,
  }),
  "shift.znsMauKhieuNai": def({
    key: "shift.znsMauKhieuNai",
    group: "shift",
    label: 'Template ID ZNS "khiếu nại công đã xử lý" (tham số ten, ky, ket_qua) — rỗng "" = không gửi',
    schema: z.string().regex(/^[0-9]*$/, "Template ID chỉ gồm chữ số"),
    default: "",
    centerOverridable: false,
  }),
  "otp.ttlMinutes": def({
    key: "otp.ttlMinutes",
    group: "otp",
    label: "Hiệu lực OTP (phút)",
    schema: z.number().int().min(1).max(60),
    default: 5, // lib/otp/service.ts
    centerOverridable: false,
  }),
  "otp.maxAttempts": def({
    key: "otp.maxAttempts",
    group: "otp",
    label: "Số lần nhập sai OTP tối đa",
    schema: z.number().int().min(1).max(20),
    default: 5,
    centerOverridable: false,
  }),
  "otp.resendCooldownSec": def({
    key: "otp.resendCooldownSec",
    group: "otp",
    label: "Chờ gửi lại OTP (giây)",
    schema: z.number().int().min(10).max(600),
    default: 60,
    centerOverridable: false,
  }),
  "otp.dailyLimit": def({
    key: "otp.dailyLimit",
    group: "otp",
    label: "Số OTP tối đa/ngày cho 1 số",
    schema: z.number().int().min(1).max(50),
    default: 8,
    centerOverridable: false,
  }),
  // AUTH-SĐT P0 §3.2 (chốt 29/07) — hạn mức CHI PHÍ, không phải hằng số kỹ thuật.
  // Mỗi tin ZNS = 300đ ⇒ trần 300 tin/ngày ≈ 90.000đ/ngày. Kill-switch là lưới
  // cuối: vượt ngưỡng này thì NGỪNG gửi hoàn toàn cho tới hết ngày.
  "otp.ipMaxPerHour": def({
    key: "otp.ipMaxPerHour",
    group: "otp",
    label: "Số lần xin mã tối đa / IP / giờ (đường công khai)",
    schema: z.number().int().min(1).max(100),
    default: 5,
    centerOverridable: false,
  }),
  "otp.globalDailyCap": def({
    key: "otp.globalDailyCap",
    group: "otp",
    label: "Trần số tin OTP gửi/ngày (toàn hệ thống)",
    schema: z.number().int().min(10).max(10000),
    default: 300,
    centerOverridable: false,
  }),
  "otp.globalKillSwitch": def({
    key: "otp.globalKillSwitch",
    group: "otp",
    label: "Ngưỡng tự ngắt gửi OTP (toàn hệ thống/ngày)",
    schema: z.number().int().min(10).max(20000),
    default: 500,
    centerOverridable: false,
  }),
  // AUTH-SĐT P4 — template ZNS đọc từ SystemSetting để ĐỔI MẪU KHÔNG CẦN DEPLOY
  // (Zalo bắt sửa mẫu là chuyện thường). Default = mẫu A "Xác thực" đã duyệt
  // 31/07 (QĐ-G). Tên tham số trong mẫu phải là `code` + `minutes` — lệch tên
  // là ZNS từ chối template_data (lộ ngay ở smoke dev-mode).
  // 07/08 — CHUYỂN 2 công tắc ZNS từ env sang DB để admin tự chỉnh, không cần deploy.
  // Cả hai VẪN đọc env làm dự phòng khi setting rỗng (không vỡ cấu hình đang chạy).
  //
  // ⚠️ Đây là 2 công tắc ĐỤNG TIỀN THẬT (400đ/tin) và ĐỤNG KHÁCH THẬT. Rỗng/false là
  // trạng thái AN TOÀN (không gửi), bật lên mới gửi — không bao giờ ngược lại.
  "zalo.znsTemplateAccount": def({
    key: "zalo.znsTemplateAccount",
    group: "otp",
    // Ô sửa nhận JSON ⇒ chuỗi phải có nháy kép: "616899", không phải 616899 trần.
    label: 'Template ID ZNS "Cấp tài khoản" (nhập dạng "616899")',
    schema: z.string().regex(/^[0-9]*$/, "Template ID chỉ gồm chữ số"),
    // Mẫu 616899 duyệt 01/08. GIỮ NGUYÊN giá trị kể cả khi tắt gửi — bật/tắt là việc
    // của `zalo.znsAccountEnabled`, không phải xoá trắng ô này rồi gõ lại (chốt 07/08).
    default: "616899",
    centerOverridable: false,
  }),
  "zalo.znsAccountEnabled": def({
    key: "zalo.znsAccountEnabled",
    group: "otp",
    label: 'Bật gửi ZNS "Cấp tài khoản" cho phụ huynh',
    schema: z.boolean(),
    // TẮT mặc định: chủ dự án chưa muốn cấp TK cho PH (chốt 07/08). Bật lên là tin
    // đi thật tới khách — 400đ/tin.
    default: false,
    centerOverridable: false,
  }),
  // S-2b (27/08/2026) — công tắc gửi tin Messenger ra khách. Ở registry chứ không ở
  // env để tắt gấp được mà không cần deploy (spec §2.3). TẮT mặc định: bật lên là mọi
  // lượt "Trả lời" đi THẬT tới phụ huynh. Tắt ⇒ tin vẫn ghi sổ nhưng mang trạng thái
  // `SIMULATED` và giao diện nói thẳng "khách KHÔNG nhận" — không bao giờ báo suông.
  "messenger.sendLive": def({
    key: "messenger.sendLive",
    group: "crm",
    label: "Gửi tin Messenger THẬT ra khách (tắt = mô phỏng, không gọi Meta)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "zalo.znsLive": def({
    key: "zalo.znsLive",
    group: "otp",
    label: "Gửi ZNS THẬT (tắt = mô phỏng, không gọi Zalo, không tốn tiền)",
    schema: z.boolean(),
    // Mặc định false. Bật lên là MỌI ZNS đi thật, gồm cả OTP đăng nhập —
    // tắt đi thì phụ huynh KHÔNG nhận được mã đăng nhập.
    default: false,
    centerOverridable: false,
  }),
  "zalo.znsTemplateOtp": def({
    key: "zalo.znsTemplateOtp",
    group: "otp",
    label: "Template ID ZNS cho mã OTP (mẫu Xác thực đã duyệt)",
    schema: z.string().regex(/^[0-9]*$/, "Template ID chỉ gồm chữ số"),
    default: "616128",
    centerOverridable: false,
  }),
  // ─── US-14: báo tin nhắn mới cho phụ huynh qua ZNS (cron chat-zns-notify) ───
  // 400đ/tin, gửi cho KHÁCH THẬT ⇒ mọi ngưỡng/trần nằm ở đây để hạ/nâng không cần
  // deploy, và trạng thái AN TOÀN luôn là "không gửi" (false / rỗng / trần thấp).
  // ⚠️ Chỉ áp dụng cho nhóm lớp. Nhắn riêng (DM) KHÔNG BAO GIỜ gửi — luật cứng nằm
  // trong code (`lib/chat/zns-notify.ts`), KHÔNG có công tắc nào mở được.
  "chat.znsNotifyEnabled": def({
    key: "chat.znsNotifyEnabled",
    group: "chat",
    label: "Gửi ZNS báo tin nhắn mới trong nhóm lớp cho phụ huynh",
    schema: z.boolean(),
    // TẮT mặc định: bật lên là tin đi thật + tính tiền. Bật sau khi mẫu đã được duyệt
    // và đã điền `chat.znsTemplateNewMessage`.
    default: false,
    centerOverridable: false,
  }),
  "chat.znsTemplateNewMessage": def({
    key: "chat.znsTemplateNewMessage",
    group: "chat",
    // Ô sửa ở /admin/cau-hinh-van-hanh nhận JSON ⇒ chuỗi phải có nháy kép.
    label: 'Template ID ZNS "có tin nhắn mới" — nhập dạng "616999", rỗng "" = không gửi',
    schema: z.string().regex(/^[0-9]*$/, "Template ID chỉ gồm chữ số"),
    // RỖNG = KHÔNG GỬI (skip an toàn). Mẫu phải được Zalo DUYỆT và có ĐÚNG 3 tham số
    // className/senderName/time (ZNS_CHAT_NEW_MESSAGE_PARAM_SPEC) trước khi điền.
    default: "",
    centerOverridable: false,
  }),
  "chat.znsUnreadMinutes": def({
    key: "chat.znsUnreadMinutes",
    group: "chat",
    label: "Tin thường: phụ huynh chưa đọc bao nhiêu phút thì nhắc qua ZNS",
    schema: z.number().int().min(5).max(1440),
    default: 360, // 6 tiếng — chốt 09/08/2026
    centerOverridable: false,
  }),
  "chat.znsAnnouncementUnreadMinutes": def({
    key: "chat.znsAnnouncementUnreadMinutes",
    group: "chat",
    label: "Thông báo chính thức: chưa đọc bao nhiêu phút thì nhắc qua ZNS",
    // Ô RIÊNG (không dùng chung với tin thường) để hạ xuống 30 phút cho thông báo gấp
    // mà không phải deploy — chốt 09/08/2026.
    schema: z.number().int().min(5).max(1440),
    default: 360,
    centerOverridable: false,
  }),
  "chat.znsCooldownMinutes": def({
    key: "chat.znsCooldownMinutes",
    group: "chat",
    label: "Trần chống bão: mỗi phụ huynh chỉ nhận 1 ZNS/hội thoại trong bao nhiêu phút",
    schema: z.number().int().min(30).max(2880),
    default: 360,
    centerOverridable: false,
  }),
  "chat.znsMaxPerRun": def({
    key: "chat.znsMaxPerRun",
    group: "chat",
    label: "Trần số ZNS gửi trong một lượt cron (chống hoá đơn bất ngờ)",
    schema: z.number().int().min(1).max(500),
    default: 100,
    centerOverridable: false,
  }),
  // ─── Hộp thư đa kênh: công tắc GỬI THẬT của từng kênh ───────────────────────
  // Vì sao ở đây chứ không ở env (spec §2.3): công tắc vận hành phải tắt được GẤP
  // mà không cần deploy. Env chỉ giữ SECRET (luật cứng #9) và cờ 2-phase bật/tắt
  // cả tính năng (`INBOX_ENABLED` — `isInboxEnabled()` trong lib/flags.ts; hàm đó
  // sinh ra 06/09/2026, trước đó dòng chú thích này nhắc tới một biến env KHÔNG
  // có dòng code nào đọc).
  //
  // TẮT mặc định, và "tắt" ở đây KHÔNG có nghĩa là hỏng: adapter chạy chế độ MÔ
  // PHỎNG — tin vẫn vào hội thoại, mang trạng thái SIMULATED, và giao diện nói
  // thẳng là khách chưa nhận được gì.
  //
  // ⚠️ Cache setting có TTL 300s và `safeUpdateTag` nuốt lỗi ngoài Server Action ⇒
  // đổi công tắc từ cron/route handler KHÔNG xoá cache. Đừng hứa "tắt trong 5 giây".
  "inbox.zaloOaLive": def({
    key: "inbox.zaloOaLive",
    group: "inbox",
    label: "Zalo OA: gửi tin THẬT (tắt = mô phỏng, khách không nhận gì)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "inbox.messengerLive": def({
    key: "inbox.messengerLive",
    group: "inbox",
    label: "Messenger: gửi tin THẬT (tắt = mô phỏng, khách không nhận gì)",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // Kênh ZALO_CA_NHAN đi qua máy chủ ZaloCRM (fork) chứ không qua API Zalo chính
  // thức — nghĩa là tin gửi ra mượn NICK CÁ NHÂN của nhân viên. Sai một nhịp ở đây
  // không chỉ là "khách không nhận được": nó là tin nhắn gửi nhầm từ tài khoản
  // riêng của một con người. Vì vậy công tắc này giữ nguyên khuôn 2 kênh trên —
  // mặc định TẮT, và TẮT = adapter chạy MÔ PHỎNG (ghi SIMULATED), không phải hỏng.
  "inbox.zaloCaNhanLive": def({
    key: "inbox.zaloCaNhanLive",
    group: "inbox",
    label: "Zalo cá nhân (ZaloCRM): gửi tin THẬT (tắt = mô phỏng, khách không nhận gì)",
    // z.boolean() CHẶT, không nhận chuỗi: `resolveSendMode` (lib/integrations/
    // fail-safe.ts) kiểm `typeof raw !== "boolean"` rồi trả SETTING_UNREADABLE.
    // Ghi chuỗi "true" vào đây ⇒ màn cấu hình trông như ĐANG BẬT mà adapter vẫn
    // mô phỏng, và không ai báo lỗi. Chặn tại schema là chặn đúng chỗ.
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  // ─── Trục ZaloCRM (đợt tích hợp 06/09/2026) ────────────────────────────────
  // Nhóm riêng `"zalocrm"` chứ không nhét vào `"inbox"`: hai key dưới đây không
  // nói về hộp thư mà nói về MÁY CHỦ ZaloCRM (fork) — ánh xạ tổ chức và ngưỡng
  // cảnh báo của nó. Công tắc kênh thì vẫn ở `inbox.*` ngay trên, đúng chỗ nó
  // thuộc về.
  "zalocrm.orgCodes": def({
    key: "zalocrm.orgCodes",
    group: "zalocrm",
    label: "ZaloCRM: ánh xạ mã cơ sở → orgCode trên máy chủ ZaloCRM (vd {\"CS1\":\"cs1\"})",
    // CHIỀU CỦA ÁNH XẠ LÀ MỘT HỢP ĐỒNG, đừng đảo: khoá = `Center.code` (thứ người
    // vận hành gõ được và nhớ được), giá trị = `orgCode` bên ZaloCRM. Không dùng
    // `centerId` làm khoá vì nó là cuid — không ai gõ đúng một cuid vào ô JSON.
    // Tra ngược (orgCode → cơ sở, đường webhook cần) là một vòng lặp, chấp nhận
    // được với 2–3 cơ sở; đảo chiều để "tiện tra ngược" thì mất tính gõ-được.
    //
    // RỖNG mặc định = chưa ánh xạ cơ sở nào. Cố ý không đoán bừa "CS1"→"cs1":
    // đoán sai thì webhook của cơ sở đó im lặng 404 và không ai biết vì sao.
    schema: z.record(
      z.string().min(1),
      // orgCode đi thẳng vào đường dẫn `/api/webhooks/zalocrm/<org>` và bị chặn ở
      // đó bằng đúng khuôn này trước khi tra DB. Khai sai khuôn tại đây ⇒ webhook
      // 404 câm; chặn ngay ở ô cấu hình thì người khai biết mình vừa gõ sai.
      z
        .string()
        .regex(/^[a-z0-9-]{1,32}$/, "orgCode chỉ gồm chữ thường, số và dấu gạch ngang (≤32 ký tự)"),
    ),
    default: {},
    // GLOBAL: đây là bảng ánh xạ của TOÀN hệ thống. Cho từng cơ sở tự sửa bảng
    // này là để cơ sở A đổi được orgCode của cơ sở B.
    centerOverridable: false,
  }),
  "zalocrm.idleAlertHours": def({
    key: "zalocrm.idleAlertHours",
    group: "zalocrm",
    label: "ZaloCRM: hội thoại chờ trả lời quá bao nhiêu GIỜ thì cảnh báo",
    // Trần 72h (3 ngày) chứ không để mở: ngưỡng lớn hơn thế thì cảnh báo tới nơi
    // đã quá muộn để cứu một phiếu — bật cảnh báo kiểu đó chỉ tạo cảm giác an toàn.
    // Sàn 1h: 0 giờ = mọi hội thoại vừa nhận đã kêu ⇒ người trực tắt mắt với chuông,
    // đúng bài học ngưỡng lead treo (`crm.staleLeadWarnDays`).
    schema: z.number().int().min(1).max(72),
    default: 2, // kế hoạch tích hợp §Env mới — "mặc định 2"
    // Để GLOBAL cho tới khi có người đọc thật: `getSetting` chỉ xét override khi
    // NƠI GỌI truyền `orgUnitId`. Mở `centerOverridable` sớm là mời người ta khai
    // override rồi ngồi chờ một cảnh báo không bao giờ đổi. Nới ra sau chỉ là sửa
    // một trường, không cần migration; siết lại thì phá `CenterSetting` đã ghi.
    centerOverridable: false,
  }),
  "teacher.overloadHoursPerWeek": def({
    key: "teacher.overloadHoursPerWeek",
    group: "teacher",
    label: "Ngưỡng giờ/tuần coi là quá tải",
    schema: z.number().int().min(1).max(80),
    default: 24, // lib/teachers/load.ts OVERLOAD_HOURS_PER_WEEK
    centerOverridable: true,
  }),
  // ── Xếp giáo viên cho buổi học thử (17/09/2026) ────────────────────────────────────────
  //
  // Chủ dự án chốt: ô "Giáo viên" ở khối Thêm buổi học của lớp trải nghiệm chỉ được hiện
  // người có ca làm PHỦ TRỌN khung giờ buổi đó. Hai khoá dưới đây là hai nút vặn của luật ấy
  // — một cái bật/tắt luật, một cái khai ngoại lệ.
  //
  // ⚠️ CỜ TẮT, KHÔNG PHẢI CỜ BẬT. `default: false` nghĩa là ngày deploy KHÔNG có gì đổi:
  // dropdown vẫn hiện đúng danh sách như hôm trước, và người vận hành tự bật khi đã xem
  // bảng ca của tháng. Đây cũng là NÚT RÚT DÂY nếu lặp lại sự cố 28/08/2026 (một bản lọc
  // làm dropdown rỗng trên prod): tắt cờ là mọi giáo viên hiện lại ngay, không cần deploy,
  // không cần ai sửa mã.
  "trial.locGvTheoCaLamViec": def({
    key: "trial.locGvTheoCaLamViec",
    group: "teacher",
    label:
      "Lọc giáo viên theo ca làm khi xếp buổi học thử — TẮT thì hiện mọi giáo viên như trước",
    schema: z.boolean(),
    default: false,
    // Một cơ sở tự bật/tắt riêng thì cùng một thao tác ra hai kết quả khác nhau tuỳ người
    // đang đứng ở đâu, và không ai ở Hội sở biết. Luật xếp người phải giống nhau toàn hệ.
    centerOverridable: false,
  }),
  // ── Ngoại lệ: ai LUÔN hiện dù hôm đó không có ca ───────────────────────────────────────
  //
  // Chủ dự án 17/09: hai người điều hành đào tạo phải chọn được mọi lúc. Khai bằng CẤU HÌNH
  // chứ không hardcode tên trong mã — người rời đi, người mới vào, và một danh sách tên nằm
  // trong mã nguồn thì mỗi lần đổi là một lần deploy.
  //
  // ⚠️ CỐ Ý không import danh sách người dùng vào đây để đối chiếu "mã này có phải giáo viên
  // không", dù đó mới là phép kiểm mạnh nhất — cùng lý do đã ghi ở `push.tienToDuocDay`:
  // registry là tầng THẤP NHẤT, kéo `lib/teachers/assignable` (→ `lib/db`) vào là đẻ vòng
  // import mà `lint:boundaries` chặn cứng. Tầng này gác HÌNH DẠNG; phép đối chiếu với danh
  // sách giáo viên THẬT nằm ở `luuGvMienTruAction` — đường ghi duy nhất mà giao diện dùng.
  "trial.gvMienLocTheoCa": def({
    key: "trial.gvMienLocTheoCa",
    group: "teacher",
    label:
      "Giáo viên luôn hiện khi xếp buổi học thử dù hôm đó không có ca — chọn bằng bảng tên " +
      "ở cuối tab Lớp & giáo viên",
    schema: z
      .array(z.string())
      .max(50)
      .superRefine((ds, ctx) => {
        const daGap = new Set<string>();
        ds.forEach((d, i) => {
          // Chuỗi rỗng KHÔNG khớp được ai, nên nhìn thì vô hại — nhưng nó làm con số trên
          // màn hình ("3 người được miễn") lệch với số người thật, và bất kỳ chỗ nào so bằng
          // `mien.has(gv.id ?? "")` sẽ biến MỌI giáo viên chưa có mã thành được miễn. Một
          // dòng rỗng trong danh sách ngoại lệ là thứ không ai đọc ra được bằng mắt.
          if (d.trim().length === 0) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: [i],
              message: "Có dòng trống trong danh sách — không khớp được giáo viên nào",
            });
          }
          if (daGap.has(d)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: [i],
              message: `"${d}" bị khai hai lần`,
            });
          }
          daGap.add(d);
        });
      }),
    // RỖNG = không ai được miễn. Đúng hành vi trước khi có tính năng này, nên DB trống ở mọi
    // môi trường vẫn ra kết quả cũ.
    default: [],
    // Cùng lý do với cờ ngay trên: ngoại lệ lệch giữa các cơ sở là cùng một người chọn được
    // ở đây mà không chọn được ở kia, không ai giải thích nổi.
    centerOverridable: false,
  }),
  // ── KHUNG GIỜ MỞ LỚP TRẢI NGHIỆM, theo THỨ (chủ dự án 22/09/2026) ──────────────────────
  //
  // "Tạo lớp Trial theo ngày, thứ, và khung thời gian có GV đi làm (từ 17h30 - 21h từ t3-t6
  // & sáng chiều ngày thứ 7, cn)" — và chủ dự án chọn để nó SỬA ĐƯỢC, không đóng cứng.
  //
  // ⚠️ BẢY KHOÁ CHUỖI, KHÔNG PHẢI MỘT KHOÁ JSON — có lý do, đừng "dọn" lại thành một:
  // màn Cấu hình vận hành dựng ô nhập theo KIỂU GIÁ TRỊ (`settings-editor.tsx`: chuỗi ⇒ ô
  // chữ), nên bảy khoá này hiện ra thành bảy ô gõ được ngay, không phải viết thêm editor.
  // Gộp thành một khoá JSON là rơi vào đúng thứ repo đã ba lần từ chối ("bắt người vận hành
  // gõ tay… gõ sai thì trông như đã khai mà không khớp ai").
  //
  // Bộ kiểm gọi THẲNG `docKhungGio` của `lib/trial/khung-gio-mo-lop` — một luật, một chỗ.
  // An toàn về vòng import: `khung-gio-mo-lop` chỉ kéo `lib/time/vn` + `lib/trial/lop-moi`,
  // và cả hai tệp đó KHÔNG import gì (đã đo), nên không chạm `lib/db` như cảnh báo ở trên.
  ...khungGioTheoThu(),
  // R7-14 — phụ huynh xem điểm tổng quan bài tập/kiểm tra của con (mặc định TẮT;
  // PH chỉ thấy trạng thái đã giao/đã làm trừ khi bật key này). Không bao giờ lộ
  // nội dung câu hỏi cho PH — đó là kiểm soát ở tầng query (lib/portal/learning.ts).
  "homework.showScoreToParent": def({
    key: "homework.showScoreToParent",
    group: "lms",
    label: "Cho phụ huynh xem điểm tổng quan bài tập/kiểm tra",
    schema: z.boolean(),
    default: false,
    centerOverridable: true,
  }),
  // ── F-20 — hạn duyệt ảnh/video buổi học ────────────────────────────────
  // Mặc định "10h sáng ngày hôm sau" (spec F-20 + quyết định #7). Hai key rời chứ
  // không một chuỗi "10:00 D+1": trang cấu hình hiện ô JSON theo schema, số nguyên
  // validate được biên, chuỗi thì không.
  // ⚠️ GIỜ VN, không phải UTC — quy đổi nằm ở lib/lms/media-review-deadline.ts.
  // ⚠️ Hạn ĐÓNG BĂNG lúc folder duyệt sinh ra (F-20-2): đổi hai key này chỉ đổi
  // các folder MỚI, không viết lại hạn của quá khứ (nếu không báo cáo SLA F-30 sẽ
  // đổi kết quả của những tháng đã chốt mỗi lần ai đó chỉnh cấu hình).
  "media.reviewDeadlineHour": def({
    key: "media.reviewDeadlineHour",
    group: "media",
    label: "Giờ hạn duyệt ảnh/video buổi học (giờ VN, 0–23)",
    schema: z.number().int().min(0).max(23),
    default: 10, // spec F-20: 10h sáng
    centerOverridable: true,
  }),
  "media.reviewDeadlineOffsetDays": def({
    key: "media.reviewDeadlineOffsetDays",
    group: "media",
    label: "Hạn duyệt ảnh/video sau ngày dạy (số ngày, 0 = trong ngày)",
    schema: z.number().int().min(0).max(7),
    default: 1, // spec F-20: "ngày hôm sau"
    centerOverridable: true,
  }),
  "storage.presignTtlSec": def({
    key: "storage.presignTtlSec",
    group: "storage",
    label: "Hiệu lực presigned upload URL (giây)",
    schema: z.number().int().min(30).max(3600),
    default: 300, // app/api/{portal,admin}/upload-url
    centerOverridable: false,
  }),
  "public.leadRateLimitMax": def({
    key: "public.leadRateLimitMax",
    group: "public",
    label: "Số lần gửi form lead tối đa / cửa sổ / IP",
    schema: z.number().int().min(1).max(100),
    default: 5, // app/api/leads/route.ts
    centerOverridable: false,
  }),
  // Ẩn học phí khoá OFFLINE trên website [BLĐ chốt 06/11/2026]: khoá học offline thanh toán tại
  // trung tâm, học phí đổi theo từng đợt ⇒ web in "Liên hệ trung tâm" + Zalo/hotline để Sale tư vấn.
  // GIỮ các dòng ưu đãi/giảm giá và giá RoboSim online. Đọc qua `dangAnHocPhi()` (lib/public/hoc-phi-an-db.ts).
  "public.anHocPhi": def({
    key: "public.anHocPhi",
    group: "public",
    label: "Ẩn học phí khoá học offline trên website",
    schema: z.boolean(),
    default: true,
    centerOverridable: false,
  }),
  // Chatbot website [06/11/2026] — công tắc + hạn mức; API key KHÔNG ở đây (bí mật, mã hoá ở IntegrationConfig,
  // lib/chatbot/khoa-api.ts). Mặc định TẮT: bật là bắt đầu tốn tiền API.
  "chatbot.batTrenWebsite": def({
    key: "chatbot.batTrenWebsite",
    group: "public",
    label: "Bật chatbot AI trên website",
    schema: z.boolean(),
    default: false,
    centerOverridable: false,
  }),
  "chatbot.soTinMoiMay": def({
    key: "chatbot.soTinMoiMay",
    group: "public",
    label: "Số tin nhắn chatbot tối đa / 10 phút / máy",
    schema: z.number().int().min(1).max(200),
    default: 20, // app/api/public/chatbot/route.ts
    centerOverridable: false,
  }),
  "public.leadRateLimitWindowMs": def({
    key: "public.leadRateLimitWindowMs",
    group: "public",
    label: "Cửa sổ rate-limit form lead (ms)",
    schema: z.number().int().min(1000).max(3_600_000),
    default: 60_000,
    centerOverridable: false,
  }),
  // ── Nhận lead từ nguồn ngoài (form Sale, quatang) ───────────────────────
  "intake.saleFormRateLimitMax": def({
    key: "intake.saleFormRateLimitMax",
    group: "crm",
    label: "Số phiếu nhập tối đa / phút / IP trên form Sale",
    schema: z.number().int().min(1).max(200),
    // Rộng hơn form khách (5) vì đây là NHÂN VIÊN nhập liên tiếp tại quầy/sự kiện.
    default: 30,
    centerOverridable: false,
  }),
  "intake.alertFailedPerHour": def({
    key: "intake.alertFailedPerHour",
    group: "crm",
    label: "Cảnh báo khi 1 nguồn lead có từng này phiếu LỖI trong 1 giờ",
    schema: z.number().int().min(1).max(1000),
    default: 3, // lib/lead/intake/health.ts
    centerOverridable: false,
  }),
  "intake.alertSilentHours": def({
    key: "intake.alertSilentHours",
    group: "crm",
    label: "Cảnh báo khi nguồn lead (vốn chạy đều) im lặng quá số giờ này",
    schema: z.number().int().min(1).max(168),
    // 24h: lưu lượng thật chỉ ~2 lead/ngày nên ngưỡng ngắn hơn chỉ đẻ báo động giả.
    default: 24,
    centerOverridable: false,
  }),
  // ── Cron nhắc lịch (hardcode remediation): cửa sổ quét + idempotency ──
  "cron.renewalReminderMinDays": def({
    key: "cron.renewalReminderMinDays",
    group: "cron",
    label: "Nhắc tái tục: từ N ngày trước khi hết khoá",
    schema: z.number().int().min(1).max(365),
    default: 13, // app/api/cron/renewal-reminder/route.ts
    centerOverridable: false,
  }),
  "cron.renewalReminderMaxDays": def({
    key: "cron.renewalReminderMaxDays",
    group: "cron",
    label: "Nhắc tái tục: đến N ngày trước khi hết khoá",
    schema: z.number().int().min(1).max(365),
    default: 15, // app/api/cron/renewal-reminder/route.ts
    centerOverridable: false,
  }),
  "cron.renewalReminderIdempotencyDays": def({
    key: "cron.renewalReminderIdempotencyDays",
    group: "cron",
    label: "Nhắc tái tục: không gửi lại trong N ngày",
    schema: z.number().int().min(1).max(365),
    default: 30, // app/api/cron/renewal-reminder/route.ts
    centerOverridable: false,
  }),
  "cron.classReminderMinHours": def({
    key: "cron.classReminderMinHours",
    group: "cron",
    label: "Nhắc buổi học: từ N giờ trước buổi",
    schema: z.number().int().min(1).max(168),
    default: 12, // app/api/cron/class-reminder/route.ts
    centerOverridable: false,
  }),
  "cron.classReminderMaxHours": def({
    key: "cron.classReminderMaxHours",
    group: "cron",
    label: "Nhắc buổi học: đến N giờ trước buổi",
    schema: z.number().int().min(1).max(168),
    default: 48, // app/api/cron/class-reminder/route.ts
    centerOverridable: false,
  }),
  // ── Dashboard việc cần xử lý (lib/pending-tasks.ts) ──
  "dashboard.pendingItemLimit": def({
    key: "dashboard.pendingItemLimit",
    group: "dashboard",
    label: "Số item hiển thị mỗi nhóm việc cần xử lý",
    schema: z.number().int().min(1).max(50),
    default: 6, // lib/pending-tasks.ts ITEM_LIMIT
    centerOverridable: false,
  }),
  "dashboard.pendingStaleDays": def({
    key: "dashboard.pendingStaleDays",
    group: "dashboard",
    label: "Số ngày coi việc cần xử lý là quá hạn",
    schema: z.number().int().min(1).max(30),
    default: 2, // lib/pending-tasks.ts TWO_DAYS_MS
    centerOverridable: false,
  }),
  // ── R7-08 — học bù liên cơ sở (QĐ-O2) ──
  "makeup.crossCenterEnabled": def({
    key: "makeup.crossCenterEnabled",
    group: "makeup",
    label: "Cho phép xếp học bù liên cơ sở",
    schema: z.boolean(),
    default: true, // QĐ-O2: liên cơ sở mặc định bật
    centerOverridable: true,
  }),
  // ── Nội dung chính sách marketing (legacy-laptrinhrobot) — default = static _data ──
  "content.internalAwards": def({
    key: "content.internalAwards",
    group: "content",
    label: "Giải thưởng nội bộ (Sata Robo Championship)",
    schema: internalAwardsSchema,
    default: internalAwards,
    centerOverridable: false,
  }),
  "content.gifts": def({
    key: "content.gifts",
    group: "content",
    label: "Bộ quà tặng khi đăng ký",
    schema: giftsSchema,
    default: gifts,
    centerOverridable: false,
  }),
  "content.commitments": def({
    key: "content.commitments",
    group: "content",
    label: "Cam kết với phụ huynh",
    schema: commitmentsSchema,
    default: commitments,
    centerOverridable: false,
  }),

  // ─── TRẦN CHI PHÍ THÁNG cho lời gọi ra ngoài (chốt 27/08/2026) ────────────
  // Zalo 2tr · chấm điểm AI 1tr = 3tr/tháng. Chạm trần là DỪNG CỨNG
  // (`lib/ngan-sach-goi-ra/`), cảnh báo ở mốc 80%.
  //
  // Các con số nằm ở ĐÂY chứ không ở env vì đó là cả yêu cầu: "phải có một con số
  // trước khi bật lời gọi ra ngoài", và con số đó tháng sau phải điều chỉnh được theo
  // thực tế mà không triển khai lại. Env đổi là phải deploy; ô này đổi có hiệu lực
  // trong ≤300s (TTL cache cấu hình) và có audit + lý do bắt buộc.
  //
  // KHÔNG có ô "tổng": tổng SUY RA từ các trục (`tongTran()`). Khai tổng riêng
  // bên cạnh các phần là công thức tạo hai nguồn sự thật rồi để chúng trôi khỏi nhau —
  // đúng cái bẫy `COMMISSION_TIERS` đã dựng sẵn trong kho này.
  //
  // TRẦN = 0 nghĩa là TẮT trục đó (không phải "không giới hạn").
  "outbound.zaloMonthlyCapVnd": def({
    key: "outbound.zaloMonthlyCapVnd",
    group: "finance",
    label: "Trần chi phí tin nhắn Zalo mỗi tháng (đ) — 0 = tắt gửi Zalo",
    schema: z.number().int().min(0).max(500_000_000),
    default: 2_000_000,
    // Trần là chính sách tiền của công ty, không phải tham số vận hành của từng cơ sở.
    centerOverridable: false,
  }),
  "outbound.aiGradingMonthlyCapVnd": def({
    key: "outbound.aiGradingMonthlyCapVnd",
    group: "finance",
    label: "Trần chi phí chấm điểm AI mỗi tháng (đ) — 0 = tắt chấm điểm AI",
    schema: z.number().int().min(0).max(500_000_000),
    default: 1_000_000,
    centerOverridable: false,
  }),
  "outbound.warnAtPercent": def({
    key: "outbound.warnAtPercent",
    group: "finance",
    label: "Cảnh báo khi ngân sách một trục dùng tới (%) — mặc định 80",
    // Chặn dưới 50%: đặt quá thấp thì cảnh báo kêu suốt và sẽ bị bỏ qua. Chặn trên
    // 99%: cảnh báo ở 100% là báo tang, không phải cảnh báo.
    schema: z.number().int().min(50).max(99),
    default: 80,
    centerOverridable: false,
  }),
  "outbound.znsUnitCostVnd": def({
    key: "outbound.znsUnitCostVnd",
    group: "finance",
    label: "Đơn giá ƯỚC TÍNH một tin ZNS (đ) — dùng để trừ vào trần Zalo",
    // ⚠️ ĐÂY LÀ ƯỚC TÍNH, KHÔNG PHẢI HOÁ ĐƠN. Giá thật khác nhau theo mẫu và theo
    // cách gửi (đo trên chính kho này: học phí 616258 = 700đ/SĐT · 490đ/UID; xác thực
    // 616128 và tài khoản 616899 = 400đ/280đ; `lib/observability/slo.ts` lại đang
    // dùng 300đ). Zalo KHÔNG trả về giá theo từng tin, nên không có cách nào biết
    // đúng ngoài đối chiếu hoá đơn cuối tháng.
    // 400đ = mẫu hay dùng nhất. Cách vận hành đúng: cuối tháng lấy hoá đơn Zalo chia
    // cho `chargeCount` của kỳ (bảng OutboundSpendCounter) rồi chỉnh ô này.
    schema: z.number().int().min(0).max(100_000),
    default: 400,
    centerOverridable: false,
  }),
  /**
   * Vai được xuất từng màn: `{ "<mã màn>": ["ROLE_A", …] }`.
   *
   * Danh mục màn + vai mặc định ở `lib/export/danh-muc-xuat.ts`; cổng ở
   * `lib/export/quyen-xuat.ts`. Đọc hai file đó trước khi đụng khoá này.
   *
   * ⚠️ Mặc định `{}` KHÔNG có nghĩa "không ai xuất được": màn vắng mặt khỏi bảng thì rơi
   * về `vaiMacDinh` của nó (giữ nguyên hành vi hôm nay). Còn một màn có mặt với mảng RỖNG
   * là admin đã nói "chỉ mình tôi" — `vaiDuocXuat()` phân biệt hai ca đó, và đó là điểm dễ
   * hỏng nhất của cả cơ chế.
   *
   * KHÔNG `centerOverridable`: đây là luật ai-được-tải-dữ-liệu-gì của cả công ty. Một cơ sở
   * tự nới cho vai của mình thì cùng một vai xuất được ở CS1 mà không xuất được ở CS2, và
   * câu "ai đang xuất được những gì" lại không trả lời được — đúng vấn đề khoá này sinh ra
   * để đóng.
   */
  "export.vaiTheoMan": def({
    key: "export.vaiTheoMan",
    group: "export",
    label: "Vai được xuất dữ liệu theo từng màn",
    schema: z.record(z.string(), z.array(z.string().trim().min(1).max(64)).max(40)),
    default: {} as Record<string, string[]>,
    centerOverridable: false,
  }),

  // ─── AI LEAD GATEWAY (07/11/2026, docs/ai-lead-admin/01-BA/open-decisions-resolution.md OD-04) ────────────────────────────────────────────
  // Mọi ngưỡng vận hành của cổng nhận lead từ AI Messenger. Giá trị mặc định = số ĐỀ XUẤT trong gói bàn giao, CHƯA ĐO (nhãn ghi "(tạm)"); chỉ coi là chính thức
  // sau khi đo baseline trên TEST. Mặc định lấy từ `MAC_DINH_CAI_DAT` (lib/ai-lead/hop-dong.ts) — đừng gõ lại số ở đây.
  // TOÀN BỘ `centerOverridable: false`: cổng máy là của cả công ty, không có "ngưỡng riêng của cơ sở".
  // ⚠️ `ai.prodEnabled` + `ai.consentPolicyStatus` là CỔNG PROD (OD-08): chỉ Quản trị tối cao ghi được (`setGlobalSetting` đòi `isSuperAdmin`, và `ai-leads:policy`
  // chỉ seed cho SUPER_ADMIN). Registry không có cơ chế quyền theo TỪNG khoá — xem ghi chú ở lib/ai-lead/cai-dat.ts.
  "ai.heartbeatSeconds": def({
    key: "ai.heartbeatSeconds",
    group: "ai-lead",
    label: "AI Lead — nhịp báo sống của Agent (giây)",
    schema: z.number().int().min(BIEN_HEARTBEAT_GIAY.min).max(BIEN_HEARTBEAT_GIAY.max),
    default: MAC_DINH_CAI_DAT.heartbeatSeconds,
    centerOverridable: false,
  }),
  "ai.staleMultiplier": def({
    key: "ai.staleMultiplier",
    group: "ai-lead",
    label: "AI Lead — số nhịp bỏ lỡ thì coi Agent mất kết nối",
    schema: z.number().int().min(2).max(10),
    default: MAC_DINH_CAI_DAT.staleMultiplier,
    centerOverridable: false,
  }),
  "ai.rate.catalogPerMin": def({
    key: "ai.rate.catalogPerMin",
    group: "ai-lead",
    label: "AI Lead — hạn mức xem danh mục cơ sở mỗi phút",
    schema: z.number().int().min(1).max(100_000),
    default: MAC_DINH_CAI_DAT.rateCatalogPerMin,
    centerOverridable: false,
  }),
  "ai.rate.intakePerMin": def({
    key: "ai.rate.intakePerMin",
    group: "ai-lead",
    label: "AI Lead — hạn mức gửi hồ sơ khách mỗi phút (cả hệ thống)",
    schema: z.number().int().min(1).max(100_000),
    default: MAC_DINH_CAI_DAT.rateIntakePerMin,
    centerOverridable: false,
  }),
  "ai.rate.intakePerPsidPerMin": def({
    key: "ai.rate.intakePerPsidPerMin",
    group: "ai-lead",
    label: "AI Lead — hạn mức gửi hồ sơ mỗi khách mỗi phút",
    schema: z.number().int().min(1).max(100_000),
    default: MAC_DINH_CAI_DAT.rateIntakePerPsidPerMin,
    centerOverridable: false,
  }),
  "ai.rate.controlPerMin": def({
    key: "ai.rate.controlPerMin",
    group: "ai-lead",
    label: "AI Lead — hạn mức chuyển người, báo sự cố và báo sống mỗi phút",
    schema: z.number().int().min(1).max(100_000),
    default: MAC_DINH_CAI_DAT.rateControlPerMin,
    centerOverridable: false,
  }),
  "ai.rate.newConversationsPerDayPerPage": def({
    key: "ai.rate.newConversationsPerDayPerPage",
    group: "ai-lead",
    label: "AI Lead — ngưỡng cảnh báo số cuộc trò chuyện mới mỗi ngày của một Page",
    schema: z.number().int().min(1).max(1_000_000),
    default: MAC_DINH_CAI_DAT.rateNewConversationsPerDayPerPage,
    centerOverridable: false,
  }),
  "ai.bodyMaxBytes": def({
    key: "ai.bodyMaxBytes",
    group: "ai-lead",
    label: "AI Lead — dung lượng tối đa của một yêu cầu (byte)",
    schema: z.number().int().min(1_024).max(AN_TOAN_CUNG.tranThanTuyetDoiByte),
    default: MAC_DINH_CAI_DAT.bodyMaxBytes,
    centerOverridable: false,
  }),
  "ai.clockSkewMs": def({
    key: "ai.clockSkewMs",
    group: "ai-lead",
    label: "AI Lead — độ lệch đồng hồ tối đa giữa Agent và máy chủ (mili giây)",
    schema: z.number().int().min(30_000).max(900_000),
    default: MAC_DINH_CAI_DAT.clockSkewMs,
    centerOverridable: false,
  }),
  "ai.nonceTtlMinutes": def({
    key: "ai.nonceTtlMinutes",
    group: "ai-lead",
    label: "AI Lead — thời gian nhớ mã dùng một lần để chặn phát lại (phút)",
    schema: z.number().int().min(5).max(240),
    default: MAC_DINH_CAI_DAT.nonceTtlMinutes,
    centerOverridable: false,
  }),
  "ai.catalogMaxAgeSeconds": def({
    key: "ai.catalogMaxAgeSeconds",
    group: "ai-lead",
    label: "AI Lead — thời gian Agent được giữ danh mục cơ sở trước khi hỏi lại (giây)",
    schema: z.number().int().min(BIEN_CATALOG_MAX_AGE_GIAY.min).max(BIEN_CATALOG_MAX_AGE_GIAY.max),
    default: MAC_DINH_CAI_DAT.catalogMaxAgeSeconds,
    centerOverridable: false,
  }),
  "ai.probeTtlMinutes": def({
    key: "ai.probeTtlMinutes",
    group: "ai-lead",
    label: "AI Lead — thời hạn một lệnh kiểm tra kết nối (phút)",
    schema: z.number().int().min(1).max(120),
    default: MAC_DINH_CAI_DAT.probeTtlMinutes,
    centerOverridable: false,
  }),
  "ai.slaClaimMinutes": def({
    key: "ai.slaClaimMinutes",
    group: "ai-lead",
    label: "AI Lead — hạn nhận xử lý hồ sơ chờ (phút)",
    schema: z.number().int().min(1).max(10_080),
    default: MAC_DINH_CAI_DAT.slaClaimMinutes,
    centerOverridable: false,
  }),
  "ai.slaResolveMinutes": def({
    key: "ai.slaResolveMinutes",
    group: "ai-lead",
    label: "AI Lead — hạn xử lý xong hồ sơ chờ (phút)",
    schema: z.number().int().min(1).max(43_200),
    default: MAC_DINH_CAI_DAT.slaResolveMinutes,
    centerOverridable: false,
  }),
  "ai.draftExpireHours": def({
    key: "ai.draftExpireHours",
    group: "ai-lead",
    label: "AI Lead — sau bao lâu hồ sơ không ai xử lý tự hết hạn (giờ)",
    schema: z.number().int().min(1).max(8_760),
    default: MAC_DINH_CAI_DAT.draftExpireHours,
    centerOverridable: false,
  }),
  "ai.queueMaxAgeHours": def({
    key: "ai.queueMaxAgeHours",
    group: "ai-lead",
    label: "AI Lead — tuổi tối đa của hồ sơ trong hàng chờ trước khi cảnh báo (giờ)",
    schema: z.number().int().min(1).max(720),
    default: MAC_DINH_CAI_DAT.queueMaxAgeHours,
    centerOverridable: false,
  }),
  "ai.verifyTtlHours": def({
    key: "ai.verifyTtlHours",
    group: "ai-lead",
    label: "AI Lead — bằng chứng kiểm chứng (PASS) hết hiệu lực sau (giờ)",
    schema: z.number().int().min(1).max(720),
    default: MAC_DINH_CAI_DAT.verifyTtlHours,
    centerOverridable: false,
  }),
  "ai.disconnectHours": def({
    key: "ai.disconnectHours",
    group: "ai-lead",
    label: "AI Lead — Agent im lặng quá bao lâu thì coi là mất kết nối (giờ)",
    schema: z.number().int().min(1).max(168),
    default: MAC_DINH_CAI_DAT.disconnectHours,
    centerOverridable: false,
  }),
  "ai.requestRetentionDays": def({
    key: "ai.requestRetentionDays",
    group: "ai-lead",
    label: "AI Lead — thời gian giữ bản ghi chống gửi trùng (idempotency) (ngày)",
    schema: z.number().int().min(1).max(30),
    default: MAC_DINH_CAI_DAT.requestRetentionDays,
    centerOverridable: false,
  }),
  "ai.rejectLogEnabled": def({
    key: "ai.rejectLogEnabled",
    group: "ai-lead",
    label: "AI Lead — ghi BỘ ĐẾM các yêu cầu bị từ chối (400/401/429…) để Trung tâm kết nối hiện số thật",
    schema: z.boolean(),
    default: MAC_DINH_CAI_DAT.rejectLogEnabled,
    centerOverridable: false,
  }),
  "ai.rejectLogRetentionDays": def({
    key: "ai.rejectLogRetentionDays",
    group: "ai-lead",
    label: "AI Lead — giữ bộ đếm yêu cầu bị từ chối (ngày)",
    schema: z.number().int().min(1).max(90),
    default: MAC_DINH_CAI_DAT.rejectLogRetentionDays,
    centerOverridable: false,
  }),
  "ai.prodEnabled": def({
    key: "ai.prodEnabled",
    group: "ai-lead",
    label: "AI Lead — cho phép Agent môi trường thật (PROD) gửi hồ sơ",
    schema: z.boolean(),
    default: MAC_DINH_CAI_DAT.prodEnabled as boolean,
    centerOverridable: false,
  }),
  "ai.consentPolicyStatus": def({
    key: "ai.consentPolicyStatus",
    group: "ai-lead",
    label: "AI Lead — tình trạng duyệt chính sách đồng ý liên hệ và lưu dữ liệu",
    schema: z.enum(TRANG_THAI_CHINH_SACH_DONG_Y),
    default: MAC_DINH_CAI_DAT.consentPolicyStatus as (typeof TRANG_THAI_CHINH_SACH_DONG_Y)[number],
    centerOverridable: false,
  }),
  "ai.takeoverNeedsAgentConfirmation": def({
    key: "ai.takeoverNeedsAgentConfirmation",
    group: "ai-lead",
    label: "AI Lead — chỉ coi nhân viên đã tiếp quản khi Agent xác nhận",
    schema: z.boolean(),
    default: MAC_DINH_CAI_DAT.takeoverNeedsAgentConfirmation as boolean,
    centerOverridable: false,
  }),
  "ai.autoCreateEnabled": def({
    key: "ai.autoCreateEnabled",
    group: "ai-lead",
    label: "AI Lead — tự tạo lead khi hồ sơ đã đủ điều kiện (tạm: mặc định TẮT, duyệt 100%)",
    schema: z.boolean(),
    default: MAC_DINH_CAI_DAT.autoCreateEnabled as boolean,
    centerOverridable: false,
  }),
  "ai.inboxLinkTemplate": def({
    key: "ai.inboxLinkTemplate",
    group: "ai-lead",
    label: "AI Lead — mẫu đường dẫn mở hội thoại Facebook (để trống = không hiện nút)",
    schema: z.string().max(300).superRefine((v, ctx) => {
      const loi = kiemMauLinkHoiThoai(v);
      if (loi !== null) ctx.addIssue({ code: "custom", message: loi });
    }),
    default: MAC_DINH_CAI_DAT.inboxLinkTemplate as string,
    centerOverridable: false,
  }),

  // Góc gia đình V2 — sửa ở màn riêng /marketing/goc-gia-dinh, KHÔNG hiện thành ô JSON ở Cấu hình vận hành.
  "gocGiaDinh.boQua": def({
    key: "gocGiaDinh.boQua",
    group: "public",
    label: "Góc gia đình — tắt món quà / lời mời và sửa chữ lời mời",
    schema: cauHinhQuaSchema,
    default: CAU_HINH_QUA_MAC_DINH,
    centerOverridable: false,
  }),
} as const;

export type SettingKey = keyof typeof SETTINGS;

export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[];

export function getSettingDef(key: string): SettingDef | undefined {
  return (SETTINGS as Record<string, SettingDef>)[key];
}

export type ValidateResult =
  | { ok: true; value: unknown }
  | { ok: false; error: string };

/** Validate value theo schema của key. Key không có schema → từ chối. */
export function validateSettingValue(key: string, value: unknown): ValidateResult {
  const d = getSettingDef(key);
  if (!d) return { ok: false, error: `Key cấu hình không hợp lệ (không có schema): ${key}` };
  const r = d.schema.safeParse(value);
  if (!r.success) {
    return { ok: false, error: r.error.issues[0]?.message ?? "Giá trị không hợp lệ" };
  }
  return { ok: true, value: r.data };
}
