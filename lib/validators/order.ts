import { z } from "zod";
import { TOI_DA_HOC_VIEN_THEM } from "@/lib/finance/hoa-don/hoc-vien-them";
import { LOI_THIEU_TINH } from "@/lib/orders/dien-san-don-kieu";
import { OrderType, OrderStatus, OrderItemType } from "@prisma/client";
import { phoneVn } from "@/lib/validators/phone";
import { TRAN_KHOAN_GIAM_MOI_DONG, MA_LOAI_GIAM } from "@/lib/orders/giam-gia-dong";

// AUTH-SĐT P1 — regex riêng đã gỡ; nguồn duy nhất ở `lib/phone.ts`.
export { PHONE_VN_RE as PHONE_VN } from "@/lib/phone";



export const orderItemSchema = z.object({
  // ONLINE_COURSE (13/12/2026) chỉ sinh từ luồng mua công khai `lib/ban-khoa-online` (có `onlCourseId`, cấp quyền học khi thu đủ) — đơn tay không dùng.
  type: z.nativeEnum(OrderItemType).refine((t) => t !== "ONLINE_COURSE", "Dòng khoá online chỉ tạo từ trang mua trên satarobo.vn"),
  itemName: z.string().min(1).max(300),
  itemDescription: z.string().max(1000).optional().nullable(),
  quantity: z.number().int().min(1).max(99),
  unitPrice: z.number().int().min(0),
  // Polymorphic refs (one will be set depending on type)
  packageId: z.string().min(1).optional().nullable(),
  examAttemptId: z.string().min(1).optional().nullable(),
  productId: z.string().min(1).optional().nullable(),
  /**
   * Dòng hàng này mua cho CON NÀO — đơn nhiều con (15/09/2026).
   *
   * ⚠️ Chỉ là Ý ĐỊNH của client cho tới khi `createOrderManualAction` tra lại qua
   * `scopedDb` và gác `passesScope`. Một `studentId` lọt vào đây là một quan hệ TIỀN
   * (“khoản này của con nào”), nên không bao giờ được tin thẳng — cùng lý do với
   * `centerId`, xem chú thích ở đó.
   */
  studentId: z.string().min(1).optional().nullable(),
  /**
   * Dòng hàng này mua cho con nào KHI CON ĐÓ CHƯA CÓ HỒ SƠ `Student` [16/09/2026].
   *
   * Chủ dự án: *"lead này đa số là lead chưa chốt nên chưa phải là học viên nên sẽ lấy
   * thông tin con của PH lead đó chứ"*. Đo: 121/125 lead không có `Student` nào khớp SĐT,
   * còn `LeadChild` có 130 dòng / 104 lead.
   *
   * ⚠️ CŨNG chỉ là Ý ĐỊNH của client, y như `studentId`: action phải tra lại con này có
   * thật thuộc lead của đơn không. Đây là quan hệ TIỀN ("khoản này của con nào") nên
   * không bao giờ tin thẳng.
   *
   * ⚠️ LOẠI TRỪ NHAU với `studentId` — refine ở cuối schema chặn ca khai cả hai. Một dòng
   * trỏ về MỘT đứa trẻ; giữ hai khoá cùng lúc là mở đường cho hai câu trả lời khác nhau
   * cho cùng một câu hỏi, và câu trả lời sai không ném lỗi ở đâu cả.
   */
  leadChildId: z.string().min(1).optional().nullable(),
  /**
   * CÁC KHOẢN GIẢM CỦA RIÊNG DÒNG NÀY (15/09/2026 — "làm flex, 1 đơn áp nhiều giảm giá").
   *
   * Mảng, theo thứ tự người bán gõ. Mỗi khoản là MỘT ưu đãi có tên riêng (anh chị em
   * học cùng · đóng sớm cả khoá · học bổng), vì gộp ba thứ vào một ô là mất tên của
   * từng khoản — thứ kế toán sẽ hỏi sáu tháng sau.
   *
   * Server TÍNH LẠI toàn bộ bằng `lib/orders/giam-gia-dong.ts` và KHÔNG tin số client
   * gửi: đây là phép trừ mà CẢ HAI VẾ đều do client khai (`unitPrice` và phần giảm).
   *
   * ⚠️ Giảm giá KHÔNG được biểu diễn bằng cách hạ `unitPrice`. `lib/orders/price-guard.ts`
   * so `unitPrice` với giá niêm yết để phát hiện đơn bán lệch; hạ đơn giá là làm mù
   * cổng đó (xem mục (c) ở đầu tệp ấy).
   */
  discounts: z
    .array(
      z.object({
        kieu: z.enum(["SO_TIEN", "PHAN_TRAM"]),
        // Trần 100 CHỈ áp cho %; số tiền để `tienDong` kẹp theo tạm tính của dòng —
        // chặn ở đây bằng một con số cứng là đoán hộ giá bán.
        giaTri: z.number().int().min(1),
        lyDo: z.string().max(1000).optional().nullable(),
        /**
         * LOẠI ưu đãi — nhãn có cấu trúc [PHIÊN E, 21/09/2026]. Xem `LOAI_GIAM`.
         *
         * ⚠️ `optional().nullable()` là CHỦ ĐÍCH, không phải quên: chủ dự án chốt chỉ áp
         * cho ưu đãi tạo mới, không đoán ngược dữ liệu cũ, và không chặn sale lưu đơn vì
         * một nhãn thống kê. Đổi lại nhãn này KHÔNG đủ tin để đếm.
         *
         * ⚠️ Danh sách lấy từ `MA_LOAI_GIAM`, KHÔNG gõ lại chuỗi ở đây — gõ lại là hai
         * danh sách sẵn sàng lệch nhau, và cái lệch sẽ im lặng (zod từ chối một mã mà
         * form vừa cho chọn).
         */
        loai: z.enum(MA_LOAI_GIAM as unknown as [string, ...string[]]).optional().nullable(),
        /**
         * `Voucher.id` khi khoản này đến TỪ MỘT CHƯƠNG TRÌNH khuyến mãi [28/09/2026].
         *
         * 🔴 ĐÂY LÀ THỨ DUY NHẤT CỦA KHUYẾN MÃI MÀ SERVER NHẬN TỪ CLIENT. Số tiền, phần
         * trăm, trần tiền và câu giải trình đều được server TÍNH LẠI từ DB
         * (`docMaTheoId` → `khaiGiamTuMa`); `kieu`/`giaTri` client gửi kèm bị GHI ĐÈ.
         *
         * Vì sao không nhận số: nhận cả mã lẫn số là để client cầm cả hai vế — gửi
         * `voucherId` của chương trình 10% kèm `giaTri: 90` thì đơn ra 10% giá gốc mà
         * không cổng nào thấy gì bất thường. Cùng cái bẫy đã ghi ở
         * `lib/orders/hinh-thuc-lop.ts` cho `soBuoi`.
         *
         * ⚠️ KHÔNG có trường `tranTien` ở đây, và đó là chủ đích: trần tiền là thuộc
         * tính của CHƯƠNG TRÌNH, client không được quyền khai. Thêm nó vào schema là mở
         * đúng cái lỗ vừa bịt.
         *
         * Chuỗi RỖNG = "đang ở chế độ chương trình nhưng chưa chọn mã" ⇒ TỪ CHỐI ở
         * action (không phải ở đây: thông báo phải nói được DÒNG nào, KHOẢN nào).
         */
        voucherId: z.string().max(64).optional().nullable(),
      }).refine((k) => k.kieu !== "PHAN_TRAM" || k.giaTri <= 100, {
        message: "Giảm theo % phải trong khoảng 1–100",
        path: ["giaTri"],
      }),
    )
    // Trần khai ở `giam-gia-dong.ts` — cùng một con số cho cả form lẫn server.
    .max(TRAN_KHOAN_GIAM_MOI_DONG, `Mỗi dòng tối đa ${TRAN_KHOAN_GIAM_MOI_DONG} khoản giảm`)
    .optional()
    .default([]),

  // ── CÁCH KHAI CŨ (một khoản/dòng): ĐÃ ĐÓNG [15/09/2026 chiều] ────────────────
  //
  // Giữ trong schema để TỪ CHỐI CHO RA TIẾNG. Bỏ hẳn thì Zod lặng lẽ vứt khoá lạ, và
  // một người gọi viết theo bản sáng nay sẽ thấy đơn tạo THÀNH CÔNG với giá nguyên —
  // mất tiền mà không lỗi nào báo. Cột DB `OrderItem.discountAmount` vẫn còn và vẫn là
  // TỔNG của dòng; chỉ đường NHẬP là đổi.
  discountAmount: z.number().int().min(0).default(0),
  discountPercent: z.number().int().min(1).max(100).optional().nullable(),
  discountReason: z.string().max(1000).optional().nullable(),
  // Metadata cho COURSE_ENROLLMENT (chứa courseId vì Enrollment chưa tồn tại)
  /**
   * Json tự do — nhưng HAI khoá dưới đây có nghĩa và phải đúng khuôn:
   * `coachFormat` (hình thức lớp, SR.QD.219 Điều 5) và `soBuoi`.
   *
   * ⚠️ Siết KIỂU ở đây KHÔNG làm GIÁ TRỊ đáng tin — `coachFormat` vẫn là thứ client tự
   * khai, và không có gì trên server suy ngược ra được (model `Class` không có cột hình
   * thức lớp). Đó chính là lý do hình thức lớp KHÔNG được đi vào `giaNiemYet` của cổng
   * soát giá; xem đầu `lib/orders/hinh-thuc-lop.ts`.
   *
   * ⚠️ Và nó CHỈ phủ đường `createOrderManualAction`. Ba đường tạo OrderItem còn lại
   * (`lib/crm/backfill-order.ts`, `lib/finance/ghi-giao-dich-cu.ts`, convert) ghi thẳng
   * bằng Prisma, không qua schema này.
   */
  metadata: z
    .record(z.string(), z.unknown())
    .refine(
      (m) =>
        m.coachFormat === undefined ||
        (typeof m.coachFormat === "string" &&
          ["GROUP", "ONE_ON_ONE", "ONE_ON_TWO", "ONE_ON_FOUR"].includes(m.coachFormat)),
      { message: "Hình thức lớp không hợp lệ" },
    )
    .refine(
      (m) =>
        m.soBuoi === undefined ||
        (typeof m.soBuoi === "number" && Number.isInteger(m.soBuoi) && m.soBuoi > 0 && m.soBuoi <= 500),
      { message: "Số buổi phải là số nguyên từ 1 đến 500" },
    )
    .optional()
    .nullable(),
})
  // Cơ chế DUYỆT giảm giá đã gỡ 14/09/2026 — GIẢI TRÌNH thì GIỮ, và nay nó theo TỪNG
  // KHOẢN. Ba ưu đãi chung một ô giải trình là mất đúng thứ vừa cất công tách ra.
  .refine((it) => (it.discounts ?? []).every((k) => !!k.lyDo?.trim()), {
    message: "Mỗi khoản giảm giá phải có giải trình riêng",
    path: ["discounts"],
  })
  // Cách khai CŨ bị từ chối cho ra tiếng — xem chú thích ở ba trường đó.
  .refine(
    (it) => !((it.discountPercent ?? 0) > 0 || it.discountAmount > 0),
    {
      message:
        "Giảm giá nay khai thành DANH SÁCH ở items[].discounts — không dùng discountAmount/discountPercent của dòng nữa",
      path: ["discounts"],
    },
  )
  // MỘT DÒNG — MỘT ĐỨA TRẺ [16/09/2026]. `studentId` (đã có hồ sơ) và `leadChildId` (con
  // lead chưa chốt) loại trừ nhau. Cho khai cả hai là để ngỏ hai câu trả lời khác nhau cho
  // "khoản này của ai", và cái sai sẽ không ném lỗi ở đâu — nó chỉ làm hoàn tiền, ZNS học
  // phí và cổng phụ huynh nói sai tên một đứa trẻ.
  .refine((it) => !(it.studentId?.trim() && it.leadChildId?.trim()), {
    message:
      "Một dòng chỉ trỏ về MỘT học viên: khai studentId (đã có hồ sơ) HOẶC leadChildId (con lead chưa chốt), không cả hai",
    path: ["leadChildId"],
  });

export { LOI_THIEU_TINH };

export const orderCreateManualSchema = z.object({
  type: z.nativeEnum(OrderType).refine((t) => t !== "ONLINE_COURSE", "Đơn khoá online chỉ tạo từ trang mua trên satarobo.vn"),
  status: z.nativeEnum(OrderStatus).default("PENDING_PAYMENT"),

  // Customer snapshot
  customerName: z.string().min(2).max(200),
  customerPhone: phoneVn,
  // O2 — email dùng gửi xác nhận/biên nhận.
  // AUTH-SĐT P5: KHÔNG còn bắt buộc. Xác nhận/nhắc nợ nay đi Zalo ZNS theo
  // `customerPhone` (đằng nào cũng bắt buộc), email chỉ là kênh dự phòng — giữ
  // bắt buộc thì mọi khách không có email lại không lên được đơn.
  customerEmail: z
    .string()
    .email("Email không hợp lệ")
    .optional()
    .or(z.literal(""))
    .nullable()
    .transform((v) => (v ? v.toLowerCase() : null)),
  // O2 — CCCD/CMND người mua (snapshot trên đơn): 9 hoặc 12 chữ số, optional.
  customerCccd: z
    .string()
    .regex(/^\d{9}$|^\d{12}$/, "CCCD phải gồm 9 hoặc 12 chữ số")
    .optional()
    .or(z.literal(""))
    .nullable(),
  customerAddress: z.string().max(500).optional().nullable(),
  customerWard: z.string().max(100).optional().nullable(),
  // Chủ dự án 20/12/2026: TỈNH/TP BẮT BUỘC khi tạo đơn — có nó thì hoá đơn luôn có địa chỉ người mua và phát hành được tự động. Phụ huynh không cho địa chỉ
  // thì sale vẫn chọn tỉnh. Phường/xã + số nhà không bắt buộc. Chỉ gác đường TẠO ĐƠN TAY (đơn online / học bù / biểu mẫu phụ huynh có luật riêng).
  customerCity: z.string({ error: LOI_THIEU_TINH }).trim().min(1, LOI_THIEU_TINH).max(100),

  // 01/11/2026 — ba ô HỌC VIÊN của khối «Người mua trên hoá đơn», khai ngay lúc tạo đơn (cột
  // `Order.invoiceStudent*`). ⚠️ Phải khai ở ĐÂY: `z.object` GỠ khoá lạ trong im lặng, nên thiếu dòng
  // nào thì form gửi lên mà đơn không bao giờ có giá trị — không lỗi, không ca test nào đỏ (cùng bẫy
  // với `keHoachDot` và `soBuoi`). Ngày sinh gửi dạng YYYY-MM-DD (ngày VN); kiểm sâu hơn (không ở
  // tương lai) ở `kiemForm`, MỘT luật cho cả hai màn. CCCD chỉ được ghi khi người tạo có `orders:view-pii`
  // — cổng ở action, không tin việc form ẩn ô.
  invoiceStudentName: z.string().max(200).optional().nullable(),
  invoiceStudentDob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày sinh học viên phải dạng năm-tháng-ngày")
    .optional()
    .or(z.literal(""))
    .nullable(),
  invoiceStudentCccd: z
    .string()
    .regex(/^\d{9}$|^\d{12}$/, "CCCD học viên phải gồm 9 hoặc 12 chữ số")
    .optional()
    .or(z.literal(""))
    .nullable(),

  // 20/12/2026 — MỖI CON MỘT KHỐI (đơn hai con có hai khối). Khoá là `studentId` / `leadChildId` của CHÍNH con đó, không theo vị trí hay tên. Gửi trường này thì
  // nó thắng ba ô `invoiceStudent*` ở trên; server kiểm khối nào cũng phải ứng với một con CÓ TRÊN DÒNG ĐƠN.
  hocVien: z
    .array(
      z.object({
        studentId: z.string().min(1).nullable().optional(),
        leadChildId: z.string().min(1).nullable().optional(),
        ten: z.string().max(200),
        ngaySinh: z.string().max(10),
        cccd: z.string().max(20),
      }),
    )
    .max(TOI_DA_HOC_VIEN_THEM + 1, `Chỉ nhập được tối đa ${TOI_DA_HOC_VIEN_THEM + 1} học viên cho một đơn`)
    .optional(),

  // Optional links
  studentId: z.string().min(1).optional().nullable(),
  leadId: z.string().min(1).optional().nullable(),
  // N-2 · quyết định B4 (24/08/2026) — MỘT ĐƠN – MỘT CON. Con nào của phiếu `leadId` sinh
  // ra đơn này. Bỏ trống được: phiếu đúng 1 con thì server tự suy, phiếu nhiều con mà
  // không chọn thì đơn nằm ở nhóm "chưa quy được về con" (KHÔNG đoán — xem
  // `lib/orders/lead-child-link.ts`). Quyền sở hữu con do server kiểm, không tin client.
  leadChildId: z.string().min(1).optional().nullable(),
  centerId: z.string().min(1).optional().nullable(),
  paymentMethodId: z.string().min(1),

  // Items (v1 = 1 item required, schema allows up to 20)
  items: z.array(orderItemSchema).min(1, "Phải có ít nhất 1 sản phẩm").max(20),

  // ── GIẢM GIÁ CẤP ĐƠN: ĐÃ ĐÓNG [15/09/2026] ─────────────────────────────────
  //
  // Chủ dự án chốt giảm giá khai theo TỪNG DÒNG. Ba trường dưới GIỮ LẠI trong schema
  // cố ý, nhưng chỉ để **TỪ CHỐI cho ra tiếng** (refine ở cuối): bỏ hẳn khỏi schema
  // thì Zod lặng lẽ bỏ qua khoá lạ, và một người gọi cũ gửi `discountAmount: 500000`
  // sẽ thấy đơn tạo thành công với giá NGUYÊN — mất 500.000đ mà không lỗi nào báo.
  // Cột `Order.discountAmount` vẫn còn và vẫn là TỔNG, nhưng nay chỉ có một nguồn
  // sinh ra nó: Σ các dòng (`lib/orders/giam-gia-dong.ts`).
  discountAmount: z.number().int().min(0).default(0),
  discountPercent: z.number().int().min(1).max(100).optional().nullable(),
  discountReason: z.string().max(1000).optional().nullable(),
  shippingFee: z.number().int().min(0).default(0),

  /**
   * KẾ HOẠCH THANH TOÁN CHIA ĐỢT — ĐÃ BỎ [20/10/2026].
   *
   * Chủ dự án: *"bỏ phần kế hoạch thanh toán luôn đi, bây giờ mỗi lần đóng là 1 lần thanh toán độc lập"*.
   *
   * ⚠️ GIỮ TRƯỜNG NÀY trong schema dù không còn dùng. `z.object` mặc định GỠ khoá lạ trong im lặng: xoá trường đi thì
   * một client cũ (tab mở từ trước khi deploy) gửi đợt lên, đơn vẫn tạo thành công và đợt biến mất không một lời —
   * đúng điều không được xảy ra. Giữ để lời gọi cũ đến được `createOrderManualAction`, nơi `lyDoTuChoiKeHoachDot`
   * (`lib/orders/ke-hoach-da-bo.ts`) từ chối bằng câu rõ TRƯỚC mọi phép ghi.
   *
   * ⚠️ Từ chối ở ACTION, không ở `.refine` của schema: lỗi schema đi ra thành "Dữ liệu không hợp lệ" chung chung và
   * chôn câu giải thích. Thiếu / `null` / `[]` vẫn hợp lệ (form mới không gửi gì).
   */
  keHoachDot: z.array(z.unknown()).optional().nullable(),

  // Notes
  customerNote: z.string().max(2000).optional().nullable(),
  internalNote: z.string().max(2000).optional().nullable(),
})
  // Giảm giá CẤP ĐƠN bị từ chối cho ra tiếng — xem chú thích ở ba trường trên.
  .refine((d) => !((d.discountPercent ?? 0) > 0 || d.discountAmount > 0), {
    message:
      "Giảm giá nay khai theo TỪNG DÒNG, không khai ở cấp đơn — đặt vào items[].discountAmount / discountPercent",
    path: ["discountAmount"],
  });

export const orderStatusChangeSchema = z.object({
  toStatus: z.nativeEnum(OrderStatus),
  reason: z.string().max(500).optional().nullable(),
});

export type OrderCreateManualInput = z.infer<typeof orderCreateManualSchema>;
