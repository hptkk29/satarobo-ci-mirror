// lib/flags.ts — feature flags (env-driven).

/**
 * RBAC v2 (can() đọc quyền động từ DB). Mặc định OFF → fallback matrix tĩnh
 * (permissions.ts). Bật dần: dev → staging → 1 tuần shadow → production.
 */
export function isRbacV2Enabled(): boolean {
  return process.env.RBAC_V2_ENABLED === "true";
}

/**
 * AUTH-SĐT P4 — cờ break-glass khi ZBS/ZNS sự cố hàng loạt: OTP tới SĐT BỎ QUA
 * kênh Zalo, đi thẳng email dự phòng (chỉ user có email đã verify). Bật bằng env
 * `AUTH_ZNS_DEGRADED="true"` + redeploy; mặc định OFF. Phụ huynh không có email
 * sẽ KHÔNG nhận được mã khi cờ bật — cân nhắc trước khi kéo.
 */
export function isZnsDegraded(): boolean {
  return process.env.AUTH_ZNS_DEGRADED === "true";
}

/**
 * F4 (Q41) — WIRE THẬT của cổng login chung: public host `satarobo.vn/login` SERVE
 * form login (thay vì 308 permanent sang admin/login như hiện tại). Mặc định OFF →
 * giữ nguyên hành vi hiện tại (308) → an toàn merge trong tuần flip / UAT.
 *
 * ⚠️ CHỈ bật env `COMMON_LOGIN_AT_ROOT="true"` SAU khi F2 (`AUTH_COOKIE_DOMAIN`) đã
 * bật — không có SSO cookie xuyên subdomain thì login ở public host xong redirect
 * sang admin/teacher/portal = mất session (cookie host-only). Xem Q41/F4.
 */
export function isCommonLoginAtRootEnabled(): boolean {
  return process.env.COMMON_LOGIN_AT_ROOT === "true";
}

/** A0-07 — dispatcher DomainEvent (cron). OFF → không xử lý (event vẫn tích PENDING). */
export function isDispatcherEnabled(): boolean {
  return process.env.DISPATCHER_ENABLED !== "false"; // mặc định ON
}

/**
 * R7-05/R7-06 — Convert v2 (per-child, guard payment CONFIRMED, multi-student, dedupe).
 * Quyết định R7: v2 là entry point DUY NHẤT → mặc định ON. Đặt
 * `CONVERT_V2_ENABLED=false` chỉ để tắt khẩn cấp (không còn flow gộp lead cũ trên UI).
 */
export function isConvertV2Enabled(): boolean {
  return process.env.CONVERT_V2_ENABLED !== "false"; // mặc định ON
}

/**
 * R7-07 — Session lifecycle v2 ("Hoàn tất buổi": state machine SCHEDULED→COMPLETED +
 * dữ liệu thực tế GV/giờ/phòng + event session.taught). OFF → giữ checklist 9 mục cũ
 * (2-phase, song song). Bật dần như các flag khác.
 */
export function isSessionLifecycleV2Enabled(): boolean {
  return process.env.SESSION_LIFECYCLE_V2 === "true"; // mặc định OFF
}

/**
 * R7-09 — Signed URL R2 cho ảnh lớp (portal + admin render qua presigned GET, TTL ngắn).
 * OFF → dùng fileUrl công khai như cũ. Bật dần để siết quyền truy cập ảnh.
 */
export function isMediaSignedUrlEnabled(): boolean {
  return process.env.MEDIA_SIGNED_URL === "true"; // mặc định OFF
}

/**
 * R7-16 — Đánh giá GV (học viên) + Khảo sát trung tâm (PH) qua form builder Eval*.
 * Gate menu portal/admin + luồng nộp. OFF → ẩn menu, không đụng Survey NPS cũ.
 */
export function isEvalV2Enabled(): boolean {
  return process.env.EVAL_V2_ENABLED === "true"; // mặc định OFF
}

/**
 * R7-11/R7-12 — SCORM (upload/giải nén/publish + player blur/watermark). Gate
 * menu + route admin/scorm + api asset. OFF → ẩn hoàn toàn, không ảnh hưởng hệ khác.
 */
export function isScormEnabled(): boolean {
  return process.env.SCORM_ENABLED === "true"; // mặc định OFF
}

/**
 * Portal v2 — giao diện Cổng phụ huynh mới (merge SataUI). Bật dần, chạy SONG SONG
 * portal hiện tại; OFF → giữ portal cũ. Gỡ portal cũ sau khi v2 ổn (2-phase).
 */
export function isPortalV2Enabled(): boolean {
  return process.env.PORTAL_V2_ENABLED === "true"; // mặc định OFF
}

/**
 * L5 — Site giáo viên riêng `giaovien.satarobo.vn` (ĐẢO Doc 15 §0 theo phiếu BGĐ
 * câu 7, ký 04/07/2026). 2-phase:
 *  - OFF (mặc định): hành vi hiện tại Y NGUYÊN — GV vẫn làm việc trên admin,
 *    layout `app/(teacher)` đá về /dashboard, host giaovien (khi đã wiring
 *    proxy) bounce về admin. KHÔNG đá GV khỏi admin khi site chưa đủ tính năng.
 *  - ON: GV trên host giaovien vào site GV (decideRoute rewrite /teacher/*);
 *    role khác vào giaovien bị đá về khu của họ. Bật sau khi L6 đủ tính năng.
 */
export function isTeacherSiteEnabled(): boolean {
  // 🚀 FLIP 10/07/2026 (Kiệt duyệt sau merge batch 1-4 — site GV 13 route data thật):
  // mặc định ON. Hệ quả: giaovien.satarobo.vn phục vụ site GV; GV THUẦN đăng nhập
  // admin.satarobo.vn bị chuyển sang site GV (GV kiêm nhiệm vẫn ở admin) — xem
  // decideRoute (lib/auth/route-policy.ts). ROLLBACK NHANH: đặt env
  // TEACHER_SITE_ENABLED="false" trên Vercel + redeploy (không cần revert code).
  return process.env.TEACHER_SITE_ENABLED !== "false";
}

/**
 * AUTH-SĐT P5 — công tắc ngắt **đường TỰ ĐỘNG cấp tài khoản phụ huynh theo SĐT**
 * (`ensureParentAccountForOrder`): xác nhận đơn sang CONFIRMED và webhook SePay.
 * Mặc định ON; ngắt bằng env `AUTH_PHONE_PROVISIONING="false"` + redeploy.
 *
 * ⚠️ CỜ NÀY CHỈ CHẮN ĐƯỜNG TỰ ĐỘNG, KHÔNG chắn các form nhân viên tự bấm
 * (`/admin/students` cấp tài khoản, convert lead). Cố ý: sau P5 thì SĐT LÀ khoá
 * đăng nhập của phụ huynh — bắt các form đó "quay về email" là dựng lại đúng cái
 * bế tắc P5 sinh ra để phá, và tạo nhánh code không ai chạy nên không ai test.
 * Doc phase từng hứa "3 luồng quay lại nhánh email cũ"; hứa vậy là sai hướng, đã
 * sửa lại doc theo đúng cái cờ này làm.
 *
 * VÌ SAO CẦN: đường tự động chạy KHÔNG có người duyệt và `.catch()` nuốt lỗi, nên
 * hỏng thì hỏng im lặng và mỗi đơn đẻ một tài khoản. Đúng kịch bản đã xảy ra trên
 * prod từ 31/07: `provision.ts` (batch E4) lên trước P5, tạo tài khoản khoá SĐT
 * trong khi `/kich-hoat` còn đòi email ⇒ tài khoản không kích hoạt được, mà SĐT
 * thì đã bị chiếm chỗ (`User.phone @unique`).
 */
export function isAuthPhoneProvisioningEnabled(): boolean {
  return process.env.AUTH_PHONE_PROVISIONING !== "false";
}

/**
 * ⛔ CÔNG TẮC thu học phí linh hoạt KHÔNG ở đây — nó ở DB.
 *
 * Sáng 16/09/2026 tôi khai `PAYMENT_PER_CHILD_ENABLED` ở file này. Chiều cùng ngày chủ dự án
 * chốt: *"nên để bật cho toàn hệ thống đồng loạt, nhưng sẽ có công tắc riêng cho từng cs"* — và
 * `SystemSetting` + `CenterSetting` làm đúng được việc đó, còn env thì không (env không có
 * chiều cơ sở, và bật nó phải qua dev + redeploy).
 *
 * Nên cờ env đã GỠ, và chỗ duy nhất đọc công tắc là `laThuTienLinhHoatBat()` ở
 * `lib/finance/feature.ts` (khoá `billing.flexV1Enabled`). Có lưới `[FEAT-03]` đếm số chỗ đọc
 * khoá đó ngoài file ấy = 0.
 *
 * ⚠️ ĐỪNG khai lại cờ ở đây "cho nhanh". Hai công tắc là hai nơi quyết định nghĩa của "bật", và
 * tắt một cái sẽ tắt được 9 chỗ trong 10 — đúng hình dạng sự cố `PAYMENT_LEDGER_V2`.
 */

/**
 * 20/08/2026 — TẮT tính năng NHÓM LỚP theo yêu cầu chủ dự án ("ẩn nhóm lớp,
 * disable tính năng nhóm lớp ở sidebar luôn").
 *
 * Mặc định **OFF** — ngược chiều mọi cờ khác trong file này, vì đây là cờ GỠ chứ
 * không phải cờ mở: hành vi mong muốn là ẩn, còn env chỉ để bật lại nếu cần.
 *
 * Cờ này che: mục sidebar "Nhóm lớp", ô "Nhóm lớp cố định" trong form lớp, và
 * mọi route `/admin/class-groups/*` (layout tự đá về /admin/classes).
 *
 * KHÔNG đụng schema: `Class.classGroupId` và bảng `ClassGroup` giữ nguyên dữ liệu.
 * Lớp nào đang gắn nhóm vẫn gắn — chỉ là không ai sửa được qua giao diện nữa.
 * Bật lại: đặt env `CLASS_GROUP_ENABLED="true"` + redeploy, không cần revert code.
 */
export function isClassGroupEnabled(): boolean {
  return process.env.CLASS_GROUP_ENABLED === "true"; // mặc định OFF (đã gỡ)
}

/**
 * 20/08/2026 — TẮT tính năng CHECKLIST CƠ SỞ (mở/đóng cơ sở hằng ngày) theo yêu
 * cầu chủ dự án ("ẩn checklist cơ sở, disable chức năng này, xoá luôn ở dashboard").
 *
 * Mặc định **OFF** (cờ GỠ — xem `isClassGroupEnabled`). Che: route
 * `/admin/cham-cong/checklist-co-so/*`, lối vào từ trang Chấm công, và nhóm việc
 * "Checklist cơ sở hôm qua" trên dashboard quản lý (`lib/pending-tasks.ts`).
 *
 * KHÔNG đụng schema: bảng `CenterDayChecklist` và dữ liệu đã ghi giữ nguyên.
 * Bật lại: env `CENTER_CHECKLIST_ENABLED="true"` + redeploy.
 */
export function isCenterChecklistEnabled(): boolean {
  return process.env.CENTER_CHECKLIST_ENABLED === "true"; // mặc định OFF (đã gỡ)
}

/**
 * G-D (21/08/2026) — KHOÁ endpoint nhận phiếu nhập khách (`/api/public/lead-intake/sale-form`).
 *
 * VÌ SAO CẦN: `isInfraPath` cho `/api/*` đi thẳng ở MỌI host, nên bất kỳ ai trên
 * Internet cũng `curl` được vào endpoint này và **tạo Lead thật**. Phòng thủ hiện
 * có (honeypot, giới hạn theo IP, trần dung lượng) chỉ chống **spam**, không chống
 * **truy cập trái phép** — trái CLAUDE.md #5 ("API route VẪN phải auth() + assertCan").
 *
 * ⚠️ **22/08/2026 ĐẢO CHIỀU MẶC ĐỊNH: OFF → ON.** Trước đây phải OFF vì biểu mẫu
 * tĩnh `sale.satarobo.vn/nhap-lieu.html` gửi bài **ẩn danh** hằng ngày — bật là
 * cắt đường nhập liệu của marketing. Nay biểu mẫu đó đã NGHỈ (xoá khỏi
 * `public/sale/`, host cũ đá 307 sang `satarobo.vn/nhap-khach-hang` có đăng
 * nhập), nên không còn ai gửi ẩn danh nữa: để OFF chỉ còn là giữ một cửa mở cho
 * người ngoài `curl` vào tạo Lead thật.
 *
 * Khuôn `!== "false"` (mặc định BẬT) — cố ý ngược khuôn `=== "true"` của các cờ
 * mở tính năng: cờ này là CỔNG KHOÁ, quên đặt env phải là khoá chứ không phải mở.
 *
 * Rollback (mở lại cửa ẩn danh): đặt env `LEAD_INTAKE_REQUIRE_AUTH="false"` +
 * redeploy — KHÔNG revert code. Chỉ làm khi phải dựng lại biểu mẫu công khai.
 */
export function isLeadIntakeAuthRequired(): boolean {
  return process.env.LEAD_INTAKE_REQUIRE_AUTH !== "false"; // mặc định ON
}

/**
 * Đợt E (22/08/2026) — chính sách CHIA SẺ LEAD trong cơ sở (`Lead.isSharedWithTeam`).
 *
 * Chủ dự án chốt Q8 (21/08): **lead độc quyền tuyệt đối**, bỏ tính năng dùng chung.
 *
 * ⚠️ Đây là ĐẢO quyết định BGĐ câu 10 ký 10/07/2026, và tính năng ĐANG CHẠY PROD.
 * Mặc định **OFF** = chính sách mới có hiệu lực. Gỡ theo 2 pha: ngừng tôn trọng cờ
 * ở tầng đọc + ẩn nút; **GIỮ cột `Lead.isSharedWithTeam` và toàn bộ dữ liệu**.
 *
 * Bật lại = env `LEAD_SHARING_ENABLED="true"` + redeploy. Không revert code, không
 * mất dữ liệu — đây là quyết định CHÍNH SÁCH, mà chính sách thì đổi được.
 */
export function isLeadSharingEnabled(): boolean {
  return process.env.LEAD_SHARING_ENABLED === "true"; // mặc định OFF (đã gỡ)
}

/**
 * EL-07 — khu đào tạo nội bộ `e-learning.satarobo.vn` (route group thứ 6
 * `app/(elearning)/`). Cờ sinh ra ở trạng thái OFF; PR nền là no-op với người dùng.
 *
 * ⚠️ **Cố ý NGƯỢC khuôn `isTeacherSiteEnabled()`** (`lib/flags.ts` phía trên: dùng
 * `!== "false"`, tức mặc định ON). Khuôn đó đúng cho site giáo viên vì nó **đã qua
 * kỳ flip 10/07/2026** và nay là hành vi mặc định của hệ thống. E-learning thì chưa
 * có một dòng giao diện nào — chép nguyên khuôn đó sang sẽ cho cờ **bật sẵn ngay khi
 * merge**, ngược hẳn ý định 2 pha. Vì vậy ở đây dùng `=== "true"`:
 *   - unset · `"1"` · `"TRUE"` · `"yes"`  → false
 *   - đúng chuỗi `"true"`                 → true
 *
 * OFF: host e-learning bounce về khu của người dùng (staff → admin, PARENT → portal),
 * 0 byte HTML e-learning được phục vụ. Rollback = đổi env + redeploy, không revert code.
 */
export function isElearningEnabled(): boolean {
  return process.env.ELEARNING_ENABLED === "true"; // mặc định OFF
}

/**
 * E-LEARNING ONLINE thương mại (ADR 0005) — cờ RIÊNG, độc lập với `ELEARNING_ENABLED` (Nội bộ). `=== "true"`, mặc định OFF.
 * OFF ⇒ mọi route `/elearning/online/**` trả 404 và menu không vẽ mục nào của khu Online. Rollback = đổi env + redeploy.
 * Cờ này KHÔNG mở bán gì ra công chúng: bán hàng (checkout/đơn) thuộc Workstream A và có cờ riêng của họ.
 */
export function isElearningOnlineEnabled(): boolean {
  return process.env.ELEARNING_ONLINE_ENABLED === "true"; // mặc định OFF
}

/**
 * Video HỌC THỬ công khai trên web (Owner 24/12/2026: «Web công khai, Mobile giữ OD06» — khách CHƯA đăng nhập xem được bài video gắn cờ học thử).
 * Công tắc RIÊNG của route `/api/public/elearning-online/khoa/[slug]/hoc-thu/[bai]/video` (endpoint media không đăng nhập ⇒ cần nút tắt nhanh khi bị lạm dụng băng thông).
 * Cần CẢ `ELEARNING_ONLINE_ENABLED`. `=== "true"`, mặc định OFF; OFF ⇒ route 404 trống, trang học thử giữ trạng thái «chưa phát được». Rollback = đổi env + restart.
 * KHÔNG áp cho Mobile: Mobile vẫn theo OD06=A (đăng nhập) — `capVeHocThuDangNhap`.
 */
export function isOnlVideoHocThuCongKhaiEnabled(): boolean {
  return process.env.ONL_VIDEO_HOC_THU_CONG_KHAI_ENABLED === "true"; // mặc định OFF
}

/**
 * EL-21 — cờ RIÊNG của màn "Mức gắn đánh giá" (đặc tả v1.4 §4.8; EL-21 mục 7).
 *
 * Màn này quyết định kết quả học có ảnh hưởng LƯƠNG hay không, nên không đi chung cờ
 * `ELEARNING_ENABLED`: bật site không được kéo theo mở màn này. `=== "true"`, mặc định
 * OFF. OFF ⇒ ẩn màn (menu + trang) VÀ chặn action — hệ về chỉ-báo-cáo, không đụng dữ
 * liệu. Ba chỗ hỏi cờ: `layout.tsx`, `muc-danh-gia/page.tsx`, `lib/elearning/eval-link.ts`
 * (lưới `tests/elearning/loi-vao-ui.test.ts`).
 */
export function isElearningEvalLinkEnabled(): boolean {
  return process.env.ELEARNING_EVAL_LINK_ENABLED === "true"; // mặc định OFF
}

/**
 * Bốn cờ riêng còn lại của đặc tả v1.4 §4.8 (dòng 2924-2938). Cùng khuôn `=== "true"`, mặc định
 * OFF, ĐỘC LẬP với `ELEARNING_ENABLED` và với nhau — rollback "mức 2 / 2b" của đặc tả:
 * tắt MỘT mảng mà không tắt cả hệ thống.
 *
 * ⚠️ Hệ quả khi triển khai: môi trường đang `ELEARNING_ENABLED=true` MÀ chưa đặt các cờ này sẽ thôi
 * đo xem video / thôi gắn cờ tự động / thôi đồng bộ tập động / thôi gửi nhắc. Đó là ý định (mặc
 * định an toàn) — người vận hành phải đặt env tường minh cho từng mảng cần chạy.
 */

/** `ELEARNING_VIDEO_ENABLED` — phát + ĐO xem video (GĐ2). OFF ⇒ không phát, không nhận nhịp xem. */
export function isElearningVideoEnabled(): boolean {
  return process.env.ELEARNING_VIDEO_ENABLED === "true"; // mặc định OFF
}

/**
 * `ELEARNING_FLAG_AUTO` — gắn cờ nghi ngờ TỰ ĐỘNG (`TrnWatchFlag`). Điều kiện bật (đặc tả): số hiệu +
 * ngày ban hành ba văn bản đã ghi vào hồ sơ nghiệm thu VÀ `TrnPolicyAcceptance` 15/15. OFF vẫn giữ
 * đo xem và báo cáo R2 (mức 2b).
 */
export function isElearningFlagAutoEnabled(): boolean {
  return process.env.ELEARNING_FLAG_AUTO === "true"; // mặc định OFF
}

/** `ELEARNING_DYNAMIC_ASSIGN_ENABLED` — tập người học ĐỘNG của EL-05 (đồng bộ mỗi đêm, SINH ghi danh). */
export function isElearningDynamicAssignEnabled(): boolean {
  return process.env.ELEARNING_DYNAMIC_ASSIGN_ENABLED === "true"; // mặc định OFF
}

/** `ELEARNING_REMINDER_ENABLED` — nhắc tự động của EL-06. OFF ⇒ cron vẫn trả 200 nhưng BỎ QUA bốn bước nhắc (kết quả báo `nhacTat`); vòng đời chứng nhận (chốt EXPIRED, giao lại vòng) vẫn chạy. */
export function isElearningReminderEnabled(): boolean {
  return process.env.ELEARNING_REMINDER_ENABLED === "true"; // mặc định OFF
}

/**
 * `ELEARNING_EXAM_AUTO_CLOSE_ENABLED` — hệ thống tự ĐÓNG lượt thi bỏ dở quá hạn (F-05, việc 6 của cron `elearning-reminders`):
 * chấm phần đã lưu, ghi audit, đạt thì ghi xong bài. Mặc định TẮT: thời gian chờ + hành vi chấm chưa được owner chốt.
 * Biên chờ: `ELEARNING_EXAM_AUTO_CLOSE_MARGIN_MIN` (mặc định 15, hợp lệ 5–1440; sai ⇒ cron từ chối chạy việc này).
 */
export function isElearningExamAutoCloseEnabled(): boolean {
  return process.env.ELEARNING_EXAM_AUTO_CLOSE_ENABLED === "true"; // mặc định OFF
}

/**
 * ZALOCRM (đợt tích hợp 06/09/2026) — trục ZaloCRM nhúng: màn `/admin/zalo-crm`
 * (iframe SSO sang `zalo.satarobo.vn`), webhook `/api/webhooks/zalocrm/<org>`, và
 * nút "Nhắn Zalo" trên phiếu lead.
 *
 * **OFF nghĩa là gì, cụ thể** — không phải "chạy nhưng rỗng":
 *  - mục sidebar "Zalo CRM" KHÔNG hiện (layout admin không truyền cờ ⇒ mục bị lọc);
 *  - `/admin/zalo-crm` trả 404 như thể route không tồn tại (`notFound()`);
 *  - `/api/webhooks/zalocrm/<org>` trả 404 — ZaloCRM đẩy tin về thì rơi vào outbox
 *    retry của nó, KHÔNG mất tin, KHÔNG ghi gì vào hộp thư Sata;
 *  - 0 byte iframe được phục vụ, nên không có SSO token nào được ký.
 *
 * **Vì sao `=== "true"` chứ không `!== "false"`** — hai khuôn tồn tại song song
 * trong file này và chúng KHÔNG thay thế nhau được. `!== "false"` (mặc định BẬT)
 * chỉ đúng cho cờ đã qua kỳ flip, tức hành vi mặc định của hệ thống hôm nay đã là
 * BẬT (`isTeacherSiteEnabled` — flip 10/07/2026). ZaloCRM thì ngược lại: máy chủ
 * fork còn chưa dựng xong, secret webhook/SSO còn chưa phát, ánh xạ cơ sở ↔
 * `orgCode` còn rỗng. Chép khuôn `!== "false"` sang đây là cờ **tự bật ngay lúc
 * merge** trên mọi môi trường chưa khai env — ngược hẳn ý định 2 pha. Hệ quả của
 * so-khớp-đúng-bằng: `"1"` · `"TRUE"` · `"True"` · `"yes"` · `" true "` đều là
 * **TẮT**. Đây là cố ý (nhất quán toàn file, khoá bằng `lib/flags.test.ts`):
 * người bật cờ phải gõ chính xác, chứ không phải "gõ gần đúng rồi tưởng đã bật".
 *
 * **Rollback** = đặt env `ZALOCRM_ENABLED="false"` (hoặc xoá biến) + redeploy.
 * KHÔNG revert code, KHÔNG rollback migration: chữ đã nhận nằm ở bảng `Inbox*`
 * nên tắt trục ZaloCRM không mất lịch sử hội thoại.
 *
 * ⚠️ Cờ này là công tắc 2-phase của CẢ tính năng, không phải công tắc VẬN HÀNH.
 * Thứ cần tắt GẤP mà không kịp deploy là `SystemSetting inbox.zaloCaNhanLive`
 * (gửi thật hay mô phỏng): công tắc trong DB tắt được ngay, env thì phải deploy lại.
 */
export function isZalocrmEnabled(): boolean {
  return process.env.ZALOCRM_ENABLED === "true"; // mặc định OFF
}

/**
 * INBOX (S9-B4) — hộp thư đa kênh (`lib/inbox/*`).
 *
 * ⚠️ Màn hộp thư (`app/(sale)/sale/hop-thu`) đã GỠ cùng site Sale 22/09/2026.
 * ĐỘNG CƠ thì còn và đang chạy thật: webhook ZaloCRM nạp tin qua
 * `lib/integrations/zalocrm/nap-su-kien.ts` → `lib/inbox/*`, và báo cáo phản hồi
 * ở `/admin/bao-cao/phan-hoi-hop-thu` đọc từ đó. Cờ này vẫn là đường lùi cho
 * phần động cơ ấy.
 *
 * ⚠️ **Cờ này đã được NHẮC TỚI trước khi tồn tại.** `lib/settings/registry.ts`
 * ghi "cờ 2-phase bật/tắt cả tính năng (`INBOX_ENABLED` trong lib/flags.ts)" từ
 * đợt hộp thư, trong khi `grep INBOX_ENABLED` toàn repo chỉ ra đúng dòng chú
 * thích đó — không một dòng code nào đọc biến này. Đúng vết đã dính với
 * `AUTH_PHONE_PROVISIONING`: đường lùi chỉ tồn tại trên giấy, tới lúc sự cố mới
 * biết là kéo cờ không có tác dụng gì. Hàm này đóng khoảng cách đó.
 *
 * **Trạng thái hôm nay: cờ MỚI KHAI, CHƯA NỐI vào màn nào** — bật hay tắt lúc
 * này đều KHÔNG đổi hành vi. Cố ý (khuôn `isPaymentLedgerV2Enabled`): khai cờ
 * trước, nối sau, để đường lùi nằm trong code từ đầu.
 *
 * OFF (mặc định) sẽ nghĩa là: adapter kênh không được nạp, webhook kênh ngoài
 * không ghi vào `Inbox*`. Dữ liệu đã có giữ nguyên.
 *
 * Dùng `=== "true"` cùng lý do như `isZalocrmEnabled` ngay trên.
 *
 * 🔴 **Lưu ý cho người NỐI cờ này về sau**: trước 22/09/2026 hộp thư còn nấp sau
 * `SALE_SITE_ENABLED` nên cờ này chỉ là tầng khoá thứ hai. Cờ kia đã GỠ cùng site
 * Sale ⇒ từ nay `INBOX_ENABLED` là khoá DUY NHẤT. Nối nó vào đường nạp webhook mà
 * quên khai `INBOX_ENABLED="true"` cho prod là **đóng luôn đường ghi tin đang chạy
 * thật**, không còn tầng nào đỡ.
 */
export function isInboxEnabled(): boolean {
  return process.env.INBOX_ENABLED === "true"; // mặc định OFF
}

/**
 * AI LEAD GATEWAY (07/11/2026) — cổng máy `/api/ai-lead-agent/v1/*` nhận hồ sơ khách từ AI Agent Messenger.
 *
 * OFF (mặc định) ⇒ MỌI route của cổng trả 404 JSON (khung lỗi chuẩn, không HTML) — kể cả `/heartbeats`: cổng chưa bật thì không có gì để báo sống.
 * Các màn quản trị `/ai-lead/*` KHÔNG nấp sau cờ này (HO phải cấu hình Page/catalog TRƯỚC khi bật cổng) ⇒ không có `flag:` ở sidebar, không dây nối
 * layout → shell → sidebar (luật 11).
 *
 * KHÁC với cổng PROD (`ai.prodEnabled` + `ai.consentPolicyStatus`, `lib/ai-lead/cai-dat.ts`): cờ env này là công tắc TỔNG theo MÔI TRƯỜNG TRIỂN KHAI
 * (bật trên test.satarobo.vn trước, prod sau), còn cổng PROD là quyết định nghiệp vụ/pháp lý trong DB, chỉ áp cho agent `environment = PROD`.
 *
 * Dùng `=== "true"` (cùng lý do `isZalocrmEnabled`): "TRUE"/"1"/"yes" KHÔNG bật — cổng nhận dữ liệu khách không được mở bằng một giá trị "gần đúng".
 */
export function isAiLeadGatewayEnabled(): boolean {
  return process.env.AI_LEAD_GATEWAY_ENABLED === "true"; // mặc định OFF
}

/**
 * DISC × SataRobo (PRD v2.0, 31/10/2026) — công tắc TỔNG của khu "Khám phá DISC":
 * mục menu (header + drawer mobile), nút nổi và route `/disc`. Mặc định TẮT.
 *
 * `=== "true"` (cùng lý do `isAiLeadGatewayEnabled`): "TRUE"/"1" KHÔNG bật — khu thu
 * dữ liệu của trẻ không được mở bằng một giá trị "gần đúng".
 * Cờ TẮT ⇒ `/disc` trả 404 và KHÔNG có lối vào nào hiện ra (không để link chết).
 * Việc lưu server dữ liệu thật của trẻ còn bị chặn bởi phê duyệt pháp chế/chuyên môn
 * (docs/disc-tich-hop/00-audit-p0.md) — cờ này KHÔNG thay cho các phê duyệt đó.
 */
export function isDiscEnabled(): boolean {
  return process.env.DISC_ENABLED === "true"; // mặc định OFF
}

/**
 * DISC — BỘ 16 CÂU mỗi người (Owner 19/12/2026: «44–48 câu quá nhiều, mỗi thành viên khoảng 15–18 câu»). Mặc định TẮT; `=== "true"`.
 * BẬT ⇒ bộ MN/TH (20 câu) và THCS/PH (24 câu) phát ra 16 câu: 4 câu mỗi trục (3 thuận + 1 đảo chiều), lấy theo VÒNG của thứ tự gốc —
 * xem `cauRutGon()` ở `lib/disc/engine-that.ts`. Engine gốc (`engine-goc/**`) không đổi một byte; kết quả ghi phiên bản `1.1-r16`
 * nên KHÔNG đối chiếu với bài 20/24 câu (luật `KHAC_PHIEN_BAN`). Bài đã mở trước khi bật/tắt vẫn chấm được (máy chủ nhận cả hai dạng).
 */
export function isDiscBoDe16Enabled(): boolean {
  return process.env.DISC_BO_DE_16_ENABLED === "true"; // mặc định OFF
}

/**
 * DISC «Hiểu nhau trong nhà» (thiết kế V3 Owner duyệt 30/12/2026): làm một người vẫn có kết quả, phân tích từng cặp theo câu trả lời thật, bản đồ gia
 * đình, trợ lý tình huống, gợi ý khám phá trong Cổng phụ huynh. Mặc định TẮT; `=== "true"`.
 * Bật trên PROD cần Owner: bảng `DiscCanCu`/`DiscDauVet`, văn bản đồng ý lưu câu trả lời, và nội dung cặp chờ chuyên gia tâm lý duyệt.
 */
export function isDiscGiaDinhV3Enabled(): boolean {
  return isDiscEnabled() && isGocGiaDinhV2Enabled() && process.env.DISC_GIA_DINH_V3_ENABLED === "true";
}

/**
 * Tủ sách gia đình (07/11/2026) — trang `/tu-sach` + mục menu + trang cổng `/portal/tu-sach`. Mặc định TẮT; `=== "true"` (như `isDiscEnabled`).
 * ⚠️ Mọi trang đọc cờ này PHẢI là trang ĐỘNG (`export const dynamic = "force-dynamic"`): cờ đọc từ env lúc CHẠY, không bake vào bản dựng
 * (sự cố 08/11/2026: `/kich-hoat` dựng tĩnh lúc cờ tắt rồi chạy lúc cờ bật ⇒ DYNAMIC_SERVER_USAGE).
 */
export function isTuSachEnabled(): boolean {
  return process.env.TU_SACH_ENABLED === "true"; // mặc định OFF
}

/** Sức khỏe cả nhà (07/11/2026) — trang `/suc-khoe` + `/portal/suc-khoe`. Mặc định TẮT; cùng lưu ý "trang phải động" như `isTuSachEnabled`. */
export function isSucKhoeEnabled(): boolean {
  return process.env.SUC_KHOE_ENABLED === "true"; // mặc định OFF
}

/**
 * Sổ sức khỏe trong cổng LƯU TRONG TÀI KHOẢN + biểu đồ, lịch sử, nhắc trên màn (Owner 27/12/2026). Mặc định TẮT ⇒ `/portal/suc-khoe` y như trước
 * (chỉ localStorage) và API 404 với người chưa từng lưu. Cờ bật cũng KHÔNG tự lưu gì: từng phụ huynh phải tự bật và đồng ý. Cần cả `SUC_KHOE_ENABLED`.
 * Tắt cờ khi đã có người lưu ⇒ TẠM DỪNG LƯU MỚI: người còn sổ vẫn xem, tải bản sao, xoá, rút đồng ý được (API chạy cả khi `SUC_KHOE_ENABLED` tắt).
 * Vì thế cờ tắt thì trang Sức khỏe vẫn có MỘT truy vấn nhẹ «còn sổ không» ⇒ migration `20261231230000_*` phải chạy trước khi deploy mã.
 */
export function isSucKhoeLuuMayChuEnabled(): boolean {
  return process.env.SUC_KHOE_LUU_MAY_CHU_ENABLED === "true" && isSucKhoeEnabled(); // mặc định OFF
}

/**
 * Báo cáo sức khỏe cá nhân bản MỚI ở `/suc-khoe` và `/portal/suc-khoe` (Owner 31/12/2026: cờ riêng để phát hành và lùi độc lập). Mặc định TẮT; `=== "true"`.
 * TẮT ⇒ dựng nguyên bản cũ (thư mục `ban-cu` cạnh từng màn), không cần dựng lại ảnh. Cờ này KHÔNG mở việc lưu lên máy chủ:
 * lưu một báo cáo cần CẢ cờ này và `SUC_KHOE_LUU_MAY_CHU_ENABLED`. Báo cáo đã lưu trước khi tắt vẫn tải và xoá được.
 */
export function isSucKhoeBaoCaoMoiEnabled(): boolean {
  return process.env.SUC_KHOE_BAO_CAO_MOI_ENABLED === "true" && isSucKhoeEnabled() && isGocGiaDinhV2Enabled();
}

/** Hộp «để lại thông tin» dùng chung của Tủ sách + Sức khỏe: mở khi MỘT trong hai tính năng bật. */
export function isCongThongTinEnabled(): boolean {
  return isTuSachEnabled() || isSucKhoeEnabled();
}

/**
 * «Góc gia đình» bản MỚI (29/11/2026) — trải nghiệm DISC / Sức khỏe / Tủ sách mới, trung tâm quà tặng, phiếu nhận quà tách ba lựa chọn đồng ý và
 * cổng «chưa đồng ý tư vấn thì không chia Sale». Mặc định TẮT; `=== "true"`. TẮT ⇒ mọi trang và đường tạo lead chạy Y NHƯ TRƯỚC đợt này
 * (ba trang đang sống trên PROD — nội dung quà và luật chia lead mới chỉ lên PROD khi Owner bật cờ).
 * Cờ này KHÔNG bật tính năng: DISC_ENABLED / TU_SACH_ENABLED / SUC_KHOE_ENABLED vẫn quyết trang có tồn tại hay không.
 * Trang đọc cờ phải là trang ĐỘNG (như `isTuSachEnabled`).
 */
export function isGocGiaDinhV2Enabled(): boolean {
  return process.env.GOC_GIA_DINH_V2_ENABLED === "true"; // mặc định OFF
}

/**
 * DISC MỚI (Progressive Lead Capture, Owner 01/12; tách cờ riêng theo lệnh Owner 06/12) — luồng SĐT → vai → lớp → khảo sát → kết quả → email:
 * trang `/disc` + `/disc/bat-dau` bản mới, `/disc/xem`, `/api/disc/{bat-dau,tien-trinh,ket-qua,gui-ho-so,xem}`, cookie tiến trình `sr_disc_tt`.
 * Mặc định TẮT; `=== "true"` ("TRUE"/"1" KHÔNG bật). Cần `DISC_ENABLED`.
 * ĐỘC LẬP với `GOC_GIA_DINH_V2_ENABLED`: V2 bật KHÔNG mở DISC MỚI; DISC MỚI bật KHÔNG mở nghiệp vụ Góc gia đình V2 (kho quà, xác minh SĐT, tài khoản gia đình).
 * TẮT ⇒ DISC chạy bản V1 đúng hành vi `origin/main` (`/api/disc/luu` trả `tokenTai`, `/api/disc/tai` đổi token lấy báo cáo).
 * Chỉ đọc ở route/trang ĐỘNG (`force-dynamic`) — không trang ISR/tĩnh nào được đọc cờ này (lưới `tests/disc/co-disc-moi.test.ts`).
 */
export function isDiscMoiEnabled(): boolean {
  return isDiscEnabled() && process.env.DISC_MOI_ENABLED === "true"; // mặc định OFF
}

/**
 * GỬI EMAIL THẬT của luồng DISC MỚI (thư E01 hồ sơ/kết quả ở `/api/disc/gui-ho-so`) — quyết định Owner 06/12 (W15 D-2).
 * Mặc định TẮT, fail-closed; `=== "true"`. Bật vẫn chưa đủ: cần thêm `RESEND_API_KEY` và `GGD_EMAIL_ALLOWLIST` liệt kê ĐỊA CHỈ CỤ THỂ do Owner duyệt
 * (mục `@miền` / ký tự đại diện KHÔNG được tính cho thư DISC MỚI) — xem `kiemTraDuocGuiDiscMoi` (`lib/disc/email-cho-phep-gui.ts`).
 * ĐỘC LẬP cờ V2. KHÔNG áp cho thư V1 (liên kết xác minh email + báo cáo sau xác minh — y như `origin/main`) và KHÔNG áp cho E02/E03 của Góc gia đình.
 * `env` được tiêm để lõi cổng thư vẫn THUẦN.
 */
export function isDiscEmailSendEnabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return env.DISC_EMAIL_SEND_ENABLED === "true"; // mặc định OFF
}

/**
 * HF6 W4 §1 — PHỤ HUYNH TỰ ĐĂNG KÝ ở `/kich-hoat?dang-ky=1` (Owner 02/12: PH chưa có con học tại Sata Robo tự tạo tài khoản để vào kho quà).
 * Đi CÙNG cờ Góc gia đình V2 (một nguồn: kho quà Cổng PH và lối tự đăng ký mở/đóng cùng nhau). Mặc định TẮT ⇒ `/kich-hoat` y như cũ,
 * hai action đăng ký trả «chưa mở». Muốn tách cờ riêng = đổi MỘT dòng này. Trang đọc cờ phải ĐỘNG (`/kich-hoat` đã động vì `await searchParams`).
 */
export function isPhTuDangKyEnabled(): boolean {
  return isGocGiaDinhV2Enabled();
}

/**
 * Đăng nhập bằng Google cho PHỤ HUYNH (ADR `docs/tai-khoan/adr/0001-dang-nhap-google.md`, Owner duyệt 27/12/2026). Mặc định TẮT: không đăng ký
 * provider, không vẽ nút, không thêm truy vấn. Bật mà thiếu `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` ⇒ vẫn TẮT (fail-closed, không lỗi 500).
 */
export function isPhDangNhapGoogleEnabled(): boolean {
  return process.env.PH_DANG_NHAP_GOOGLE_ENABLED === "true" && !!process.env.AUTH_GOOGLE_ID?.trim() && !!process.env.AUTH_GOOGLE_SECRET?.trim();
}

/**
 * HF6 W4 — trang «Xác minh SĐT để nhận quà» (`/portal/xac-minh-sdt`, gửi OTP Zalo + ghi `User.phone`/`phoneVerifiedAt`) là phần của KHO QUÀ Góc gia đình V2:
 * mở ĐÚNG khi kho quà mở = cờ V2 BẬT **và** một trong DISC / Sức khỏe / Tủ sách bật (cùng điều kiện `CO_TINH_NANG_QUA` của `lib/portal/kho-qua/quyen.ts`).
 * Cờ V2 TẮT ⇒ trang + 2 Server Action đều từ chối TRƯỚC khi gửi OTP / ghi dữ liệu (Owner 06/12 — FLAG-AUDIT-0512 L4). Trang này KHÔNG có trên `origin/main` (PROD):
 * không luồng Tủ sách/Sức khỏe/DISC V1 nào đang dùng nó; link tới nó chỉ nằm trong kho quà (đã gác V2 qua `duongXacMinhSdt(isGocGiaDinhV2Enabled())`).
 */
export function isXacMinhSdtQuaEnabled(): boolean {
  return isGocGiaDinhV2Enabled() && (isDiscEnabled() || isSucKhoeEnabled() || isTuSachEnabled());
}

/**
 * Public site V3 (PS-v3, ADR-PS-02 §4.1 + ADR-PS-03) — DANH SÁCH khoá route đã chuyển sang thân trang V3, ngăn bằng dấu phẩy (`tin-tuc,lien-he`; `*` = mọi route).
 * Trả chuỗi THÔ của env, không mặc định, không cắt gọt: việc tách + so khoá là của `daChuyenV3` (`lib/public-site/cutover.ts`, hàm thuần).
 * Mỗi trang gọi đúng MỘT lần `daChuyenV3("<khoá>", danhSachRouteV3())` trong thân hàm trang. Vắng / rỗng ⇒ TẮT mọi route.
 * Đọc env LÚC CHẠY (VPS: `.env.test` / `.env`). Trang đọc cờ này PHẢI là ISR (`export const revalidate = <số>`), KHÔNG tĩnh thuần, KHÔNG `force-dynamic` — xem ADR-PS-03.
 * Bật trên PROD là việc phát hành của Owner.
 */
export function danhSachRouteV3(): string | undefined {
  return process.env.PUBLIC_V3_ROUTES; // mặc định TẮT (vắng/rỗng)
}

/**
 * Route PHẢI được gọi tên: `*` KHÔNG bật. Dùng cho route đang ẩn vì lý do pháp lý (`hoc-cu`: hồ sơ Bộ Công Thương mục 4) — bật cả site V3 bằng `*` không được làm lộ nó.
 * Đi kèm `daChuyenV3(khoa, danhSachRouteV3())` (hàm này chỉ siết THÊM, không thay). Vắng / rỗng ⇒ false.
 */
export function routeV3DuocGoiTen(khoa: string): boolean {
  return (process.env.PUBLIC_V3_ROUTES ?? "").split(",").some((muc) => muc.trim() === khoa);
}

/**
 * Public site V3 — khung (header/footer/menu mobile/thanh nổi) bản V3. Mặc định TẮT; `=== "true"` (như `isDiscEnabled`: "TRUE"/"1" KHÔNG bật).
 * Đọc env LÚC CHẠY; chỉ được gọi ở hai tệp layout (làn KHUNG, sau bàn giao Góc gia đình — rào GGD-KC-04/05), mỗi tệp một lần;
 * điều kiện: không còn trang tĩnh thuần dưới layout đó (lưới `[PS3-CO-04]`). Xem ADR-PS-03. CHƯA nối vào layout nào.
 */
export function isPublicV3KhungEnabled(): boolean {
  return process.env.PUBLIC_V3_KHUNG === "true"; // mặc định OFF
}

/**
 * Cổng phụ huynh + Cổng học sinh (03/11/2026) — mục «Bài tập & bài thi». Chủ dự án: TẠM ẨN vì hệ thống chưa có bài tập, bài thi.
 * Mặc định TẮT (mục ẩn khỏi menu, thẻ, đếm, tin; các route `bai-tap`/`bai-thi` trả 404; hai hành động nộp bài / làm bài thi từ chối).
 * Bật lại: đặt `PORTAL_BAI_TAP_BAI_THI_ENABLED="true"` — MỘT chỗ này, không sửa mã. Mọi nơi trong cổng hỏi qua
 * `mucBaiTapBaiThiDangHien()` (`lib/portal/muc-tam-an.ts`), đừng đọc env trực tiếp.
 * `=== "true"` (cùng lý do `isDiscEnabled`): "TRUE"/"1" KHÔNG bật.
 */
export function isPortalBaiTapBaiThiEnabled(): boolean {
  return process.env.PORTAL_BAI_TAP_BAI_THI_ENABLED === "true"; // mặc định OFF
}

/**
 * Cổng phụ huynh + Cổng học sinh (04/11/2026) — mục «SataCoin». Chủ dự án: ẨN HẾT, sẽ tự làm và mở lại sau.
 * Mặc định TẮT: số dư + chip coin ở menu/thanh trên, ô SataCoin ở «Hôm nay», thẻ «SataCoin của em» ở «Hành trình», dòng «SataCoin & huy hiệu»
 * ở «Thêm», tin «Em nhận +N coin», mục «SataCoin» của menu phụ huynh và route `/portal/satacoin` (404).
 * Bật lại: đặt `PORTAL_SATACOIN_ENABLED="true"` — MỘT chỗ này, không sửa mã. Mọi nơi hỏi qua `mucSataCoinDangHien()`
 * (`lib/portal/muc-tam-an.ts`), đừng đọc env trực tiếp. `=== "true"`: "TRUE"/"1" KHÔNG bật.
 */
export function isPortalSataCoinEnabled(): boolean {
  return process.env.PORTAL_SATACOIN_ENABLED === "true"; // mặc định OFF
}

/**
 * Nhắc nợ gửi PHỤ HUYNH (cron `debt-reminder` + `order-debt-reminder`): email / ZNS "nhắc đóng học phí", chuông "Công nợ quá hạn".
 * Chủ dự án 04/11/2026: TẮT — phụ huynh chỉ nhận «thanh toán thành công» + «có hoá đơn», KHÔNG nhận «học phí cần đóng».
 * Mặc định TẮT: hai route cron vẫn có lịch (crontab VPS + vercel.json giữ nguyên để lưới đăng ký cron xanh) nhưng trả ngay
 * `{ ok: true, skipped }` sau khi qua cổng xác thực, KHÔNG đọc/ghi DB, KHÔNG gửi gì. Bật lại: `PARENT_DEBT_REMINDER_ENABLED="true"`
 * (`=== "true"`: "TRUE"/"1" KHÔNG bật) rồi khởi động lại — không cần cài lại crontab.
 */
export function isParentDebtReminderEnabled(): boolean {
  return process.env.PARENT_DEBT_REMINDER_ENABLED === "true"; // mặc định OFF
}

/**
 * «Thu nhập thêm» của phụ huynh (12/11/2026) — trang `/portal/thu-nhap`: số lead mang về, số chốt, tỉ lệ chốt và danh sách lead (SĐT che) cho PH là đối tác giới thiệu.
 * Mặc định TẮT (chủ dự án: «tạm thời ẩn vì chưa đưa vào sử dụng»); `=== "true"` (cùng lý do `isDiscEnabled`). Cờ TẮT ⇒ route 404 và KHÔNG có lối vào nào hiện ra.
 * ⚠️ BẬT cờ này là đảo chốt R10·D1 (18/10/2026) ở một khía cạnh: màn này cho đối tác thấy tên/SĐT che/trạng thái khách mình mang về. Chủ dự án đã yêu cầu
 * rõ 12/11/2026, nhưng việc BẬT trên môi trường thật vẫn là quyết định riêng. Không kích hoạt chính sách hoa hồng nào qua cờ này.
 */
export function isThuNhapThemEnabled(): boolean {
  return process.env.THU_NHAP_THEM_ENABLED === "true"; // mặc định OFF
}

/**
 * V9.4 P0 — chỉ làm mới cookie phiên (Set-Cookie) trên yêu cầu ĐIỀU HƯỚNG cấp cao; yêu cầu nền (fetch/RSC/prefetch/SSE) không được ghi đè cookie.
 * Chữa "đăng xuất bị huỷ bởi phản hồi nền" và "tab cũ bật lại phiên người cũ". THAY ĐỔI CHÍNH SÁCH XÁC THỰC ⇒ mặc định TẮT cho tới khi Owner duyệt.
 * Chi tiết + số đo: docs/elearning/thiet-ke-lai-2611/implementation/XUYEN-PHIEN-V9.4.md · quyết định: lib/auth/cookie-phien-nen.ts
 */
export function isSessionCookieRefreshNavOnly(): boolean {
  return process.env.SESSION_COOKIE_REFRESH_NAV_ONLY === "true"; // mặc định OFF
}
