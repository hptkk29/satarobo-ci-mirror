import type { Prisma } from "@prisma/client";
import { kiemTraTruyCapNoiDung, type MaTuChoiTruyCap } from "./quyen-hoc";

/**
 * E-LEARNING ONLINE — KHOÁ CỦA CÁC ĐƯỜNG GHI HỌC TẬP + QUYỀN ĐỌC LẠI DƯỚI KHOÁ (MOBILE-27, chỉ thị Owner 30/11/2026 mục B).
 *
 * MỘT THỨ TỰ KHOÁ cho MỌI giao dịch Online. Hai luật:
 *   A. KHOÁ CHUNG: mọi giao dịch ghi thứ treo dưới một quyền (lượt · nháp · tiến độ · chứng nhận · gián đoạn · bồi hoàn) lấy dòng `OnlEntitlement` FOR UPDATE TRƯỚC mọi dòng đó
 *      (chỉ khoá tư vấn cặp được đứng trước). Nhờ vậy các dòng bên dưới của cùng quyền không bao giờ bị hai giao dịch giữ chéo nhau.
 *   B. Ai KHÔNG đi qua khoá chung mà vẫn đụng cùng dòng thì phải thống nhất riêng. Hiện chỉ có `phatHanh` (giữ `OnlCourse` FOR UPDATE rồi đặt lại `OnlLessonProgress`)
 *      ⇒ đường CHẤM lấy `OnlCourse` FOR KEY SHARE TRƯỚC khi đụng dòng tiến độ (sau đó INSERT chứng nhận mới cần đúng khoá đó vì khoá ngoại).
 *
 * Bậc: 0 tư vấn cặp → 1 `OnlEntitlement` → 2 `OnlAttempt` (rồi `OnlAttemptInterruption`) → 3 `OnlCourse` KEY SHARE → 4 `OnlLessonProgress` → 5 `OnlCertificate`.
 *
 * | Đường ghi | Khoá, theo thứ tự lấy |
 * |---|---|
 * | cấp quyền (`capQuyenHoc`)                    | 0 → 1 → 4 (chuyển tiến độ học thử; KHÔNG cần 3: sau đó không INSERT gì trỏ tới khoá học) → gián đoạn / bồi hoàn |
 * | thu hồi · hoàn tiền (`thuHoiQuyenHoc`)       | 0 → 1 → 2 (chỉ quản trị thu hồi, làm mất quyền) |
 * | bắt đầu lượt                                 | 1 → (chốt lượt cũ quá hạn: 2 → 3 → 4 → 5) |
 * | lưu nháp                                     | 1 → 2 → (chốt lười: 3 → 4 → 5) |
 * | nộp lượt                                     | 1 → 3 → 4 → 5 |
 * | nộp sản phẩm                                 | 1 |
 * | ghi tiến độ bài đọc / video                  | 1 → 4 |
 * | đọc lượt (chốt lười) · tác vụ hết giờ        | 1 → 2 → 3 → 4 → 5 (tác vụ: 1 và 2 đều SKIP LOCKED) |
 * | chấm tay · chấm lại                          | 1 → 2 → 3 → 4 → 5 |
 * | cấp bù lỗi hệ thống                          | 1 → 2 |
 * | duyệt bồi hoàn                               | 1 → gián đoạn |
 * | cấp chứng nhận tay                           | 1 → 5 |
 * | phát hành bản mới (`phatHanh`)               | `OnlCourse` FOR UPDATE → 4 (không lấy 1 — xem luật B) |
 * | chấm · yêu cầu nộp lại SẢN PHẨM              | chỉ `OnlSubmission` (một dòng, không INSERT con) |
 * | vé media · phát video                        | CHỈ ĐỌC, cổng truy cập hỏi lại mỗi lần dùng — không khoá |
 * | học thử (chưa có quyền)                      | khoá tư vấn riêng `onl-free:…` + `OnlFreeLessonProgress` |
 *
 * Vì sao luật A phủ cả đường «không chạm quyền»: INSERT dòng có khoá ngoại tới `OnlEntitlement` (tiến độ, chứng nhận, gián đoạn, bồi hoàn) tự lấy FOR KEY SHARE trên dòng quyền.
 * Giao dịch nào giữ lượt trước rồi mới INSERT là đi NGƯỢC chiều với nộp / lưu nháp / thu hồi ⇒ 40P01 (đo: MOBILE-24 P2-01).
 */

type Tx = Prisma.TransactionClient;

/** Bậc 1. `boQuaNeuDangKhoa` (worker): dòng đang bị giữ ⇒ trả `false` ngay, không chờ. `false` cũng là «không có dòng». */
export async function khoaDongQuyen(tx: Tx, entitlementId: string, tuyChon: { boQuaNeuDangKhoa?: boolean } = {}): Promise<boolean> {
  const r = tuyChon.boQuaNeuDangKhoa
    ? await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "OnlEntitlement" WHERE "id" = ${entitlementId} FOR UPDATE SKIP LOCKED`
    : await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "OnlEntitlement" WHERE "id" = ${entitlementId} FOR UPDATE`;
  return r.length > 0;
}

/**
 * Bậc 1 + ĐỌC LẠI quyền DƯỚI khoá. Cổng truy cập ở đầu mỗi hàm ghi đứng NGOÀI giao dịch (để trả đúng mã sớm); nó KHÔNG đủ: thu hồi / hoàn tiền commit giữa cổng đó và
 * lúc lấy khoá thì lời gọi vẫn ghi (và cấp chứng nhận) trên quyền đã mất. Gọi TRƯỚC phép ghi đầu tiên.
 *
 * Chỉ hỏi QUYỀN (thu hồi · hết hạn) trên cột HIỆU LỰC của dòng — còn kỳ khác (KC-1) thì vẫn qua. KHÔNG hỏi lại thứ tự mở bài / không-xem-lại: bài vừa hoàn thành bởi chính
 * lượt nộp song song phải còn phát lại được (idempotent).
 */
export async function khoaVaKiemQuyen(tx: Tx, entitlementId: string, now: Date): Promise<{ ok: true } | { ok: false; ma: MaTuChoiTruyCap }> {
  await khoaDongQuyen(tx, entitlementId);
  const q = await tx.onlEntitlement.findUnique({ where: { id: entitlementId }, select: { status: true, expiresAt: true } });
  return kiemTraTruyCapNoiDung({ now, quyen: q ? { trangThai: q.status, hetHan: q.expiresAt } : null, chinhSachKhongXemLai: false, baiDaHoanThanh: false });
}

/** Bậc 3 — khoá chia sẻ khoá ngoại trên khoá học: xung đột với `phatHanh` (FOR UPDATE), KHÔNG chặn nhau giữa các lượt chấm. */
export async function khoaKhoaHocChoGhiTienDo(tx: Tx, entitlementId: string): Promise<void> {
  await tx.$queryRaw`SELECT c."id" FROM "OnlCourse" c JOIN "OnlEntitlement" e ON e."courseId" = c."id" WHERE e."id" = ${entitlementId} FOR KEY SHARE OF c`;
}
