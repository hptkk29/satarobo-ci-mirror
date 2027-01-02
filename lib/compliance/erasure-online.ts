// =============================================================================
// C6 / NĐ13 — phần ONLINE (`Onl*`) của luồng xoá (ẩn danh) học viên. HÀM THUẦN + SỔ PHÂN LOẠI CỘT.
//
// Cùng mô hình với `erasure.ts`: GIỮ bản ghi (Student + mọi dòng Onl* còn nguyên) → các khoá ngoại
// `ON DELETE RESTRICT` (OnlEntitlement/Attempt/Submission/Certificate/FreeLessonProgress → Student)
// KHÔNG BAO GIỜ bị chạm vì không có dòng nào bị xoá; chỉ cắt PII trong cột. Không có đường xoá mới.
//
// Tệp này là SỔ ĐĂNG KÝ: mỗi cột chuỗi/JSON của 21 bảng `Onl*` thuộc ĐÚNG MỘT trong bốn nhóm
//   · AN_DANH   — `applyStudentErasure` GHI đè (giá trị trung tính / null);
//   · GIU       — giữ có lý do; `choOwner: true` = CHƯA quyết, cần Owner/pháp lý (xem W8-F2-ONL-PII.md);
//   · KHONG_PII — không chứa dữ liệu học viên (mã, nhãn, chụp đề…);
//   · cột id/khoá ngoại/số/ngày/enum — tự miễn (xem `laCotTuMien` ở test lưới).
// `erasure-online.test.ts` đọc `prisma/schema.prisma` và ĐỎ khi một cột mới chưa được phân loại, khi
// sổ nhắc cột không tồn tại, hoặc khi mã ghi khác với sổ (lưới chống trôi — thêm cột PII mà quên luồng xoá).
// =============================================================================

/** Cách ghi đè một cột AN_DANH. */
export type CachAnDanh =
  /** Chuỗi tên ẩn danh của học viên (cùng giá trị `buildErasureData(...).name`). */
  | "TEN_TRUNG_TINH"
  /** Ghi đè riêng `texts.hoTen` trong bản chụp dựng PDF; giữ nguyên phôi/mã băm/bố cục. */
  | "SNAPSHOT_HO_TEN"
  /** Tên tệp do người dùng đặt → nhãn trung tính. */
  | "TEN_TEP"
  /** Mã thiết bị → NULL. */
  | "NULL";

export type CotAnDanh = { cach: CachAnDanh; ghiChu: string };
export type CotGiu = { lyDo: string; choOwner: boolean };

/** Nhãn thay tên tệp bài nộp (cùng văn phong với nội dung tin nhắn đã xoá trong `erasure.ts`). */
export const TEN_TEP_DA_XOA = "[Đã xoá theo yêu cầu]";

/** Khoá sổ: `"<Model>.<cột>"`. */
export const ONL_AN_DANH: Record<string, CotAnDanh> = {
  "OnlCertificate.studentName": { cach: "TEN_TRUNG_TINH", ghiChu: "Bản chụp tên học viên lúc cấp (migration 20261203160000:116); tra cứu công khai + màn quản trị đọc cột này." },
  "OnlCertificate.renderSnapshotJson": { cach: "SNAPSHOT_HO_TEN", ghiChu: "`texts.hoTen` chứa tên thật; `dungPdfTheoMa` ưu tiên bản chụp hơn cột `studentName` ⇒ chỉ ẩn cột thì PDF vẫn in tên." },
  "OnlSubmission.fileName": { cach: "TEN_TEP", ghiChu: "Tên tệp do học viên/phụ huynh đặt, có thể chứa tên em." },
  "OnlAttemptDraft.deviceId": { cach: "NULL", ghiChu: "Mã thiết bị do máy khách gửi; chỉ phục vụ chống ghi chồng khi đang làm bài." },
};

/** Giữ có lý do. `choOwner: true` = việc CHƯA làm, đang chờ quyết định — KHÔNG phải «đã xử lý». */
export const ONL_GIU: Record<string, CotGiu> = {
  "OnlEntitlement.revokedReason": { lyDo: "Văn bản tự do của quản trị viên khi thu hồi quyền; có thể nhắc tên. Ghi đè làm mất lý do thu hồi (đối soát).", choOwner: true },
  "OnlEntitlementEvent.reason": { lyDo: "Sổ BẤT BIẾN: trigger `onl_entitlement_event_bat_bien` (migration 20261203150000:209) chặn UPDATE/DELETE — ghi vào đây sẽ ROLLBACK cả lượt xoá. Gỡ trigger cần migration mới (mốc > 20261230090000) + Owner.", choOwner: true },
  "OnlEntitlementEvent.idempotencyKey": { lyDo: "Khoá chống cấp trùng, duy nhất; sổ bất biến. Do máy khách/đơn hàng sinh, không phải tên.", choOwner: false },
  "OnlAttempt.answersJson": { lyDo: "Bài làm của học viên (SHORT_TEXT/ESSAY là văn bản tự do, có thể chứa PII). Là chứng cứ chấm điểm; luật elearning «bảo toàn lịch sử điểm, bài nộp».", choOwner: true },
  "OnlAttempt.manualJson": { lyDo: "Điểm + nhận xét chấm tay từng câu; luật «bảo toàn chấm tay đã duyệt». Nhận xét tự do có thể nhắc tên.", choOwner: true },
  "OnlAttempt.feedback": { lyDo: "Nhận xét tự do của người chấm; có thể nhắc tên em.", choOwner: true },
  "OnlCertificate.code": { lyDo: "Mã tra cứu công khai ngẫu nhiên, không suy ra từ tên; giữ để chứng nhận (đã ẩn tên) còn tra cứu/thu hồi được.", choOwner: false },
  "OnlCertificate.revokedReason": { lyDo: "Văn bản tự do (≥10 ký tự) khi thu hồi chứng nhận; có thể nhắc tên.", choOwner: true },
  "OnlSubmission.fileKey": { lyDo: "Khoá đối tượng R2 `online/sp/<khoá>/<học viên>/…` — chứa studentId (cuid, không phải tên) và TRỎ TỚI TỆP sản phẩm của em (ảnh/video/giọng nói). Xoá tệp = bất khả hồi, đụng luật «bảo toàn bài nộp»; đường xoá sẵn có: `deleteR2Prefix` + `tienToKhoaSanPham`.", choOwner: true },
  "OnlSubmission.feedback": { lyDo: "Nhận xét tự do của người chấm sản phẩm; có thể nhắc tên em.", choOwner: true },
  "OnlAttemptDraft.answerJson": { lyDo: "Nháp câu trả lời của học viên (văn bản tự do). Sau chốt lượt, `OnlAttempt.answersJson` là bản chính.", choOwner: true },
  "OnlAttemptDraftOp.resultJson": { lyDo: "Kết quả lưu nháp được PHÁT LẠI khi gọi trùng; mục CONFLICT mang `serverAnswer` = câu trả lời của học viên (luot-nhap-db.ts:157-159).", choOwner: true },
  "OnlAttemptInterruption.reviewReason": { lyDo: "Lý do tự do của quản trị viên khi xét bồi hoàn lượt gián đoạn; có thể nhắc tên.", choOwner: true },
};

/** Cột chuỗi/JSON của bảng gắn học viên NHƯNG không chứa dữ liệu học viên. */
export const ONL_KHONG_PII: Record<string, string> = {
  "OnlAttempt.snapshotJson": "Đề + đáp án đúng + điểm + ngưỡng đạt chụp lúc bắt đầu — chỉ nội dung đề, không có dữ liệu học viên.",
  "OnlAttempt.finalizeReason": "Mã lý do chốt lượt: SUBMIT | DEADLINE_AUTO | NO_DRAFT_EXPIRED.",
  "OnlCertificate.courseName": "Tên khoá học (danh mục).",
  "OnlCertificate.courseCode": "Mã khoá học (danh mục).",
  "OnlSubmission.mimeType": "Kiểu tệp.",
  "OnlSubmission.rubricSnapshotJson": "Khung chấm chụp lúc nộp — nội dung rubric, không có dữ liệu học viên.",
  "OnlSubmission.scoresJson": "Điểm theo tiêu chí (số).",
  "OnlAttemptDraftOp.requestId": "Khoá idempotency do máy khách sinh (chuỗi ngẫu nhiên).",
  "OnlAttemptInterruption.reasonCode": "Mã lý do gián đoạn (hệ thống đặt).",
};

/**
 * Bảng không có liên kết học viên (không `studentId`/`entitlementId`/`attemptId`/`interruptionId`):
 * nội dung khoá do nhân viên soạn. Lưới kiểm các bảng này vẫn KHÔNG có cột liên kết học viên.
 */
export const ONL_BANG_DANH_MUC: Record<string, string> = {
  OnlCategory: "Danh mục khoá — nội dung quản trị.",
  OnlCourse: "Khoá học — nội dung quản trị.",
  OnlCourseVersion: "Phiên bản khoá — nội dung quản trị.",
  OnlChapter: "Chương — nội dung quản trị.",
  OnlLesson: "Bài học — nội dung quản trị.",
  OnlQuestion: "Ngân hàng câu hỏi — nội dung quản trị.",
  OnlAssessment: "Bài đánh giá — nội dung quản trị.",
  OnlAssessmentQuestion: "Gắn câu hỏi vào bài đánh giá — không có dữ liệu học viên.",
  OnlRubric: "Khung chấm — nội dung quản trị.",
  OnlCertificateTemplate: "Phôi chứng nhận (ảnh nền + bố cục) — không chứa tên học viên; bất biến theo trigger.",
};

// ───────── Bản chụp chứng nhận ─────────

/**
 * THUẦN — thay `texts.hoTen` trong `OnlCertificate.renderSnapshotJson` bằng tên ẩn danh, GIỮ NGUYÊN phần còn lại
 * (phôi, mã băm, bố cục, các dòng chữ khác) để chứng nhận vẫn dựng lại đúng bản đã cấp.
 *
 * - `null` (chứng nhận cấp trước V10.0, không có bản chụp) ⇒ `{ doi: false }` — dựng PDF dùng cột `studentName` đã ẩn danh.
 * - Hình dạng lạ (không phải object / thiếu `texts.hoTen` kiểu chuỗi) ⇒ `{ doi: true, snapshot: null, hong: true }`: bỏ bản chụp để
 *   PDF rơi về khuôn mặc định dựng từ cột đã ẩn danh. Chọn FAIL-CLOSED cho PII: không để lại một blob không đọc được có thể mang tên.
 * - Không sửa đối tượng đầu vào.
 */
export type KetQuaAnDanhSnapshot =
  | { doi: false }
  | { doi: true; snapshot: Record<string, unknown> | null; hong: boolean };

export function anDanhSnapshotChungNhan(snapshot: unknown, tenAnDanh: string): KetQuaAnDanhSnapshot {
  if (snapshot === null || snapshot === undefined) return { doi: false };
  if (typeof snapshot !== "object" || Array.isArray(snapshot)) return { doi: true, snapshot: null, hong: true };
  const goc = snapshot as Record<string, unknown>;
  const texts = goc.texts;
  if (typeof texts !== "object" || texts === null || Array.isArray(texts)) return { doi: true, snapshot: null, hong: true };
  if (typeof (texts as Record<string, unknown>).hoTen !== "string") return { doi: true, snapshot: null, hong: true };
  return { doi: true, snapshot: { ...goc, texts: { ...(texts as Record<string, unknown>), hoTen: tenAnDanh } }, hong: false };
}

/** Số dòng đã ghi đè theo bảng — chỉ ĐẾM (không giá trị) để đưa vào AuditLog. */
export type DemAnDanhOnline = {
  chungNhan: number;
  banChupChungNhan: number;
  banChupHong: number;
  baiNop: number;
  nhapLuot: number;
};
