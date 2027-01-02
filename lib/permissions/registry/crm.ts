// Registry quyền — module CRM: lead, lớp trải nghiệm, yêu cầu/phản hồi PH, thông báo.
// Key GIỮ NGUYÊN format v1 `resource:verb` — parity 2 chiều với ALL_ACTIONS (TS-01).
import type { ModuleDecl } from "./types";

export const crmModule: ModuleDecl = {
  module: "crm",
  permissions: [
    // --- Leads ---
    { key: "leads:view-all", action: "view-all" },
    { key: "leads:view-own", action: "view-own" },
    {
      key: "leads:view-pii",
      action: "view-pii",
      // #11 T2 (OI-4) — khớp ĐỦ bộ field maskLeadPiiFields đang gate (lib/lead/pii.ts).
      // G-01 (26/08/2026) thêm `parentDob`; C-05 thêm `lostNote` (lý do rớt — ô ghi
      // chú tự do, cùng hạng "nội dung tư vấn" với `note`). Địa chỉ
      // (city/ward/addressLine) CỐ Ý không vào đây: dữ liệu địa bàn để lọc/xuất,
      // không phải danh tính.
      sensitiveFields: [
        "parentName",
        "phone",
        "email",
        "childName",
        "note",
        "parentDob",
        "parentNationalId",
        "lostNote",
      ],
      description:
        "Xem PII lead (tên PH-HS/SĐT/email/ngày sinh PH/ghi chú tư vấn/lý do rớt) không che.",
    },
    { key: "leads:create", action: "create" },
    { key: "leads:edit", action: "edit" },
    {
      key: "leads:change-status",
      action: "change-status",
      // 27/08/2026 — chủ dự án chốt: CHỈ Sale được đổi trạng thái lead. Tách khỏi
      // `leads:edit` vì quyền đó còn gác ~10 việc khác (sửa ô hồ sơ, ghi chú, gán
      // lại, xoá…) mà Quản lý cơ sở và Marketing VẪN cần. Gộp chung là hoặc khoá
      // nhầm cả chuỗi, hoặc mở nhầm cái vừa bị cấm.
      description:
        "Đổi trạng thái lead trên phễu (kéo thẻ Kanban / chọn ở bảng). Chỉ Sale.",
    },
    {
      key: "leads:overwrite",
      action: "overwrite",
      // 17/09/2026 — chủ dự án chốt: "chỉ quản lý cơ sở hoặc admin mới có quyền đè".
      // Tách khỏi `leads:edit` vì Sale VẪN cần sửa tên PH / email / tên con / tuổi con /
      // khoá quan tâm / ghi chú; chỉ ba ô SĐT · đơn vị · nguồn là khoá. Gộp chung là
      // hoặc khoá nhầm cả biểu mẫu, hoặc mở nhầm đúng ba ô vừa cấm.
      description:
        "Ghi đè dữ liệu đã có trên lead: sửa SĐT / đơn vị / nguồn, bật cột Đè khi nhập " +
        "Excel, và thay thế (thay vì nối thêm) ghi chú. Quản lý cơ sở + Quản trị hệ thống.",
    },
    {
      key: "leads:edit-own-intake",
      action: "edit-own-intake",
      description:
        "Sửa phiếu do chính mình nhập, chỉ các ô có trong biểu mẫu nhập khách hàng.",
    },
    // ── Hộp thư đa kênh (Zalo OA / Messenger) ────────────────────────────────
    // Prefix `inbox:` khai ĐÚNG ở module này (luật index.ts: mỗi prefix nằm trong
    // đúng một module). Xếp vào CRM chứ không tách module riêng vì nó là hội thoại
    // với KHÁCH — cùng họ dữ liệu với lead, và Sale là người dùng chính.
    {
      key: "inbox:view",
      action: "view",
      description:
        "Mở hộp thư đa kênh: xem hội thoại của khách trên Zalo OA / Messenger.",
    },
    {
      key: "inbox:reply",
      action: "reply",
      description: "Soạn và gửi tin trả lời khách trong hộp thư đa kênh.",
    },
    {
      key: "inbox:assign",
      action: "assign",
      description:
        "Nhận/giao hội thoại cho người phụ trách và nối hội thoại mồ côi vào phiếu khách.",
    },
    // ── Tích hợp ZaloCRM (nick Zalo cá nhân) ─────────────────────────────────
    // Prefix `zalocrm:` khai ĐÚNG ở module này (luật index.ts: mỗi prefix nằm trong
    // đúng một module). Xếp vào CRM cùng họ với `inbox:` và `leads:` vì nó cũng là
    // hội thoại với KHÁCH, và Sale là người dùng chính — không tách module riêng cho
    // một quyền duy nhất.
    //
    // `scopable: false` là ĐÚNG CHỦ ĐÍCH, không phải bỏ sót: quyền này chỉ trả lời
    // "được mở màn nhúng hay không". Phạm vi dữ liệu nằm ngoài repo — mỗi cơ sở là
    // một `orgCode` trong ZaloCRM, quyết bởi claim của token SSO do server ký. Khai
    // `scopable: true` là hứa một lớp gác theo cơ sở mà tầng này không thi hành được.
    {
      key: "zalocrm:use",
      action: "use",
      scopable: false,
      description:
        "Mở màn Zalo CRM nhúng (SSO iframe) và nhắn khách qua nick Zalo cá nhân.",
    },
    // `scopable: false` cùng lý do với `zalocrm:use`: cách ly theo cơ sở nằm ở chỗ khác
    // (màn chỉ liệt kê nick của cơ sở mà người dùng nhìn thấy được), không ở tầng này.
    {
      key: "zalocrm:manage-nick",
      action: "manage-nick",
      scopable: false,
      description:
        "Giao nick Zalo cho một người. Nick đã giao thì chỉ người đó và quản lý cơ sở đọc được.",
    },
    { key: "leads:assign", action: "assign" },
    {
      key: "leads:assign-config",
      action: "assign-config",
      // LeadAssignmentConfig là dữ liệu THEO CƠ SỞ (centerId @unique) — CM chỉ đặt
      // được cơ sở mình (leads/actions.ts setCenterAssignModeAction) ⇒ scopable.
      description: "Cấu hình quy tắc chia lead tự động (theo cơ sở).",
    },
    {
      key: "leads:rotation-view",
      action: "rotation-view",
      // S-5 — CHỈ ĐỌC sổ lượt luân phiên (`LeadRotationTurn`). Tách khỏi
      // `leads:view-all` để mở được cho tổ Sale mà không mở kèm ~8 màn quản lý
      // khác; tách khỏi `leads:assign-config` vì đó là quyền SỬA cách chia.
      // Cách ly cơ sở nằm ở `rotationBoardScope`, không ở scopeType.
      description: "Xem sổ lượt chia lead (chỉ đọc, theo cơ sở của mình).",
    },
    {
      key: "lead_pool:manage",
      action: "manage",
      // Màn "Quản lý chia lead": bật/tắt người trong pool, thêm sale vào pool.
      // GLOBAL vì nó là cổng TRANG (`PAGE_GATES` bắt buộc GLOBAL — rbac-scope.test);
      // cách ly cơ sở do `visibleCenterIds` + `scopedDb` gác ở từng truy vấn, đúng
      // nếp của mọi màn theo cơ sở khác. KHÁC `leads:assign-config` (chỉ Quản trị):
      // đó là đổi CHẾ ĐỘ chia, còn đây là điều hành người trong vòng.
      description: "Quản lý danh sách sale nhận lead tự động (theo cơ sở).",
    },
    { key: "leads:delete", action: "delete" },
    { key: "leads:export", action: "export" },
    {
      key: "leads:import",
      action: "import",
      description: "Import danh sách khách đã đăng ký từ Excel.",
    },
    {
      key: "lead_targets:manage",
      action: "manage",
      // C-01 — chỉ tiêu SỐ HỌC SINH theo tháng × cơ sở (bảng LeadTarget). TÁCH khỏi
      // `leads:assign-config` (màn cấu hình chia lead tự động) theo chốt 24/08/2026:
      // gộp hai việc vào một key là cấp nhầm năng lực khi mở cho Quản lý cơ sở.
      description:
        "Đặt/sửa chỉ tiêu lead (số học sinh) theo tháng × cơ sở. Không bao gồm cấu hình chia lead.",
    },

    // --- Chính sách khuyến mãi (26/09/2026) ---
    // `scopable: false`: chính sách do Hội sở ban hành; phạm vi cơ sở của MỘT chính sách là
    // NỘI DUNG của nó (áp ở đâu), không phải dữ liệu thuộc riêng một cơ sở. Sale cơ sở nào
    // cũng phải thấy được chính sách áp toàn hệ thống. `promotions:view` còn là cổng TRANG
    // (PAGE_GATES) nên phải GLOBAL ở mọi vai giữ nó.
    {
      key: "promotions:view",
      action: "view",
      scopable: false,
      description: "Xem chính sách khuyến mãi đang/đã áp dụng và mã voucher của nó (tra cứu khi tư vấn).",
    },
    {
      key: "promotions:manage",
      action: "manage",
      scopable: false,
      description:
        "Ban hành, sửa, thu hồi chính sách khuyến mãi và mã voucher. Ban hành là có hiệu lực ngay + báo Sale. Quản lý cơ sở chỉ làm với chính sách của cơ sở mình (không toàn hệ thống).",
    },

    // --- AI Lead Gateway (07/11/2026, docs/ai-lead-admin/03-Architecture/design.md §3) ---
    // Cùng module `crm` (prefix `ai-leads:` và `ai-integration:` mỗi cái thuộc ĐÚNG một module). Hồ sơ chờ theo cơ sở (scopedDb, prefix `ai-leads:`);
    // cấu hình/kết nối là của HO ⇒ không scope.
    { key: "ai-leads:view", action: "view", description: "Xem hồ sơ chờ do AI Agent Messenger gửi, trong phạm vi cơ sở của mình." },
    { key: "ai-leads:review", action: "review", description: "Nhận xử lý, bổ sung dữ liệu, duyệt thành lead, từ chối, chuyển hồ sơ chờ AI." },
    { key: "ai-leads:configure", action: "configure", scopable: false, description: "Cấu hình Page, cơ sở xuất bản công khai và xuất bản catalog cho AI Agent." },
    {
      key: "ai-leads:policy",
      action: "policy",
      scopable: false,
      description: "Chính sách đồng ý liên hệ và cổng PROD của AI Lead (ai.prodEnabled, ai.consentPolicyStatus). Chỉ Quản trị tối cao.",
    },
    { key: "ai-integration:view", action: "view", scopable: false, description: "Xem Trung tâm kết nối AI: trạng thái agent, nhịp sống, sự cố, bằng chứng L1–L4." },
    {
      key: "ai-integration:manage",
      action: "manage",
      scopable: false,
      description: "Tạo/xoay khoá agent, bật/tắt agent, tạm dừng Page, thăm dò kết nối, ghi lần chạy kiểm chứng.",
    },

    // --- Nguồn lead (08/10/2026, docs/source-commission/05 §1.2, §1.6) ---
    // Ở module `crm` cạnh `leads:` (prefix `sources:` thuộc ĐÚNG một module). Ba key hoa hồng đi
    // cùng đợt nằm ở `finance.ts`. Lead mới không có cột đơn vị của attribution — cách ly cơ sở đi qua
    // Lead đã scope (02 §2.5), nên các key này không cần scope riêng ở tầng quyền.
    {
      key: "sources:view",
      action: "view",
      description:
        "Xem danh mục nguồn lead, attribution, hàng chờ nguồn cần xem tay và ánh xạ Page. Gác tab Nguồn.",
    },
    {
      key: "sources:manage",
      action: "manage",
      description: "Thêm / sửa / đổi trạng thái nguồn lead và ánh xạ Page → nguồn.",
    },
    {
      key: "sources:override-after-payment",
      action: "override-after-payment",
      description:
        "Đổi nguồn của lead ĐÃ có thực thu — sinh bút toán điều chỉnh hoa hồng. Chỉ Quản trị tối cao; " +
        "đổi nguồn TRƯỚC thực thu dùng leads:overwrite.",
    },

    // --- Affiliate / người giới thiệu (AFF-P0b, 12/10/2026, docs/source-commission/12) ---
    // Cùng module `crm`, cùng cách ly với `sources:` — danh mục toàn hệ (Hội sở sở hữu), không phạm vi cơ sở. Sáu key P1/P3
    // (`affiliate_links:*`, `affiliate_referrals:*`) CHƯA khai ở đây: khai trước khi có màn dùng nó là để lại key chết trong ma trận.
    {
      key: "affiliates:view",
      action: "view",
      description: "Xem danh sách đối tác giới thiệu, loại, nhãn và tình trạng tham gia chương trình. Gác tab Affiliate.",
    },
    {
      key: "affiliates:manage",
      action: "manage",
      description: "Thêm / sửa đối tác, loại, nhãn; duyệt, tạm ngừng hoặc kết thúc đối tác; liên kết / gỡ / tạm ngừng tài khoản phụ huynh được vào cổng của đối tác.",
    },
    // Góc gia đình (Owner 23/12/2026: «mở quyền cho marketing vào sửa được»). Prefix `goc-gia-dinh:` thuộc ĐÚNG module này.
    {
      key: "goc-gia-dinh:manage",
      action: "manage",
      scopable: false,
      description:
        "Sửa bộ quà và lời mời ở màn Góc gia đình (tắt món quà / lời mời, sửa chữ lời mời). KHÔNG mở Cấu hình vận hành; không sửa được cách chấm DISC hay công thức sức khoẻ.",
    },
    {
      key: "affiliate_campaigns:view",
      action: "view",
      description: "Xem chương trình giới thiệu (campaign), quy tắc quy nguồn, website và trang đích được phép. Gác tab Campaign và Website.",
    },
    {
      key: "affiliate_campaigns:manage",
      action: "manage",
      description: "Soạn campaign (nháp), quy tắc quy nguồn, website và trang đích. KHÔNG bao gồm kích hoạt.",
    },
    {
      key: "affiliate_campaigns:activate",
      action: "activate",
      description:
        "Kích hoạt / tạm dừng / kết thúc campaign. Tách khỏi manage để giao Ban lãnh đạo: campaign đang chạy là lúc link bắt đầu ghi nhận người giới thiệu.",
    },
    {
      key: "affiliate_links:manage",
      action: "manage",
      description: "Phát, thu hồi, xoay link / QR / mã giới thiệu cho đối tác (và xem mọi link). Đối tác tự tạo link của mình dùng khoá riêng ở cổng đối tác (P3).",
    },
    {
      key: "affiliate_referrals:view-org",
      action: "view-org",
      description: "Xem referral (lượt giới thiệu đã gắn lead) trong tầm nhìn cơ sở của mình — KHÔNG kèm SĐT/tên khách. Gác tab Referral.",
    },
    {
      key: "affiliate_referrals:manage",
      action: "manage",
      description: "Khai referral tay/ngoài đời (kèm bằng chứng) và xử lý ca chờ xem tay / tranh chấp.",
    },
    {
      key: "affiliate_memberships:manage",
      action: "manage",
      description: "Duyệt, tạm ngừng hoặc kết thúc việc một đối tác tham gia một campaign (quyết định đối tác có được tạo link hay không).",
    },

    // --- Chỉ tiêu ngân sách quảng cáo (D-02) ---
    // Ở module `crm` chứ không `finance`: toàn bộ mã quảng cáo của repo đang sống dưới
    // `lib/crm/` (`ads-insights.ts`) và màn phễu là `/admin/marketing/funnel` — một
    // màn CRM. Registry đòi mỗi prefix `resource:` nằm ĐÚNG MỘT module, nên đặt sai
    // chỗ hôm nay là phải dời cả prefix về sau. Khi khu vực D đẻ ra module `marketing`
    // riêng (kèm `ads:view`/`ads:manage` — nợ đã ghi ở OQ-D5), key này dời sang đó.
    {
      key: "ads_budget_targets:manage",
      action: "manage",
      description:
        "Đặt/sửa chỉ tiêu ngân sách quảng cáo (VNĐ) theo tháng × cơ sở. KHÔNG bao gồm xem/sửa số chi tiêu thật, cũng không gán campaign về cơ sở.",
    },

    // --- Trials (lớp trải nghiệm) ---
    { key: "trials:view", action: "view" },
    { key: "trials:manage", action: "manage" },
    {
      key: "trials:feedback",
      action: "feedback",
      description: "GV ghi nhận xét buổi trải nghiệm.",
    },
    {
      key: "trials:attendance",
      action: "attendance",
      description:
        "Sale điểm danh buổi trải nghiệm. Tách khỏi trials:feedback vì điểm danh là việc của Sale phụ trách khách, nộp phiếu đánh giá là việc của giáo viên.",
    },
    { key: "trials:assign-teacher", action: "assign-teacher" },
    {
      key: "trials:assign-teacher-center",
      action: "assign-teacher-center",
      // 17/09/2026 — tầng Quản lý cơ sở của việc xếp GV cho buổi trải nghiệm, TÁCH
      // khỏi `trials:assign-teacher` (tầng Đào tạo, toàn hệ thống). Phạm vi thật vẫn
      // do `visibleCenterIds` + `scopedDb` quyết, nên seed để GLOBAL (xem seed-roles.ts).
      description:
        "Xếp giáo viên cho buổi trải nghiệm của CƠ SỞ MÌNH. Khác trials:assign-teacher (Đào tạo, toàn hệ thống).",
    },
    {
      key: "trials:create-class",
      action: "create-class",
      // 22/09/2026 — tách khỏi `trials:manage`: Sale phải giữ `trials:manage` để xếp
      // học viên, nên chặn Sale tạo lớp chỉ làm được bằng một khoá riêng.
      description:
        "Mở lớp trải nghiệm (chọn ngày + khung giờ). Sale KHÔNG có khoá này — họ chỉ thêm case và xếp học viên vào lớp đã mở.",
    },
    {
      key: "trials:override-capacity",
      action: "override-capacity",
      description: "Xếp lớp trải nghiệm vượt sĩ số tối đa.",
    },
    {
      key: "trials:enroll-multi",
      action: "enroll-multi",
      description:
        "Thêm bé vào lớp trial THỨ HAI trở đi (bé đang học thử ở lớp khác) — chỉ khoá chưa trial.",
    },
    {
      key: "trials:enroll-multi-any",
      action: "enroll-multi-any",
      description:
        "Như trials:enroll-multi nhưng được trial lại CÙNG khoá. Không vai nào được cấp — chỉ Quản trị tối cao.",
    },
    {
      key: "trials:config",
      action: "config",
      description: "Cấu hình số buổi của lớp trải nghiệm.",
    },

    // --- Thông báo + yêu cầu/phản hồi phụ huynh ---
    { key: "notifications:manage", action: "manage" },
    { key: "parent-requests:manage", action: "manage" },

    // --- Học bù đời mới (29/09/2026, docs/hoc-bu/DAC-TA.md) ---
    {
      key: "makeup:view",
      action: "view",
      description: "Xem danh sách buổi vắng cần bù, lượt bù còn lại và các case dạy bù.",
    },
    {
      key: "makeup:view-all",
      action: "view-all",
      description: "Thấy MỌI học viên cần bù của cơ sở. Thiếu quyền này (Sale) chỉ thấy học viên mình phụ trách.",
    },
    {
      key: "makeup:manage",
      action: "manage",
      description: "Tạo case dạy bù và xếp học viên vào case (Sale + quản lý lớp).",
    },
    {
      key: "makeup:attend",
      action: "attend",
      description: "Giáo viên điểm danh buổi dạy bù của chính mình (site giáo viên).",
    },
    {
      key: "makeup:waive",
      action: "waive",
      description: "Huỷ một buổi cần bù (không bù nữa) hoặc duyệt học bù miễn phí ngoại lệ — bắt buộc ghi lý do.",
    },
    { key: "parent-feedback:view", action: "view" },

    // --- Đối tác nhượng quyền (Owner 10/12/2026) — hồ sơ TOÀN CỤC của Hội sở ⇒ không scope ---
    { key: "franchise:view", action: "view", scopable: false, description: "Xem hồ sơ đối tác nhượng quyền (họ tên, SĐT, tỉnh), lịch sử và dashboard." },
    { key: "franchise:edit", action: "edit", scopable: false, description: "Đổi giai đoạn, giao người phụ trách, ghi chú hồ sơ đối tác nhượng quyền." },
    {
      key: "franchise:approve",
      action: "approve",
      scopable: false,
      description: "Duyệt nội dung và số liệu thương mại (phí, gói, quyền lợi) của trang /nhuong-quyen trước khi lên trang công khai.",
    },
    { key: "franchise:docs", action: "docs", scopable: false, description: "Tải lên / tải xuống giấy tờ của mọi hồ sơ đối tác. Là quyền DUY NHẤT mở giấy tờ — người được giao hồ sơ không tự có." },

    // --- Leads đầu tư (02/01/2027) — hồ sơ TOÀN CỤC của Hội sở ⇒ không scope ---
    { key: "investor-leads:view", action: "view", scopable: false, description: "Xem hồ sơ đăng ký đầu tư (Funding) và lead nhượng quyền ở màn «Leads đầu tư», xuất CSV." },
    { key: "investor-leads:edit", action: "edit", scopable: false, description: "Đổi trạng thái, ghi chú, xoá hồ sơ đăng ký đầu tư." },
  ],
};
