// lib/assignments/huy-bai-giao.ts — GV huỷ bài ĐÃ GIAO NHẦM cho lớp (chủ dự án, 02/01/2027: "giáo viên giao lộn không xoá được").
//
//  · chưa em nào nộp ⇒ XOÁ hẳn bài giao (câu hỏi bản sao, tệp đính kèm, dòng "chưa nộp" đi theo). Đầu bài trong kho không đụng tới.
//  · đã có em nộp    ⇒ HUỶ GIAO (ARCHIVED): cổng phụ huynh và danh sách của GV không hiện nữa, bài làm + điểm GIỮ NGUYÊN.
//    Gỡ `templateId` vì unique [classId, templateId] — giữ lại thì không bao giờ giao lại được đúng đề đó; đề gốc nằm trong AuditLog.
//    Xoá các dòng "chưa nộp": bài đã huỷ mà còn nằm đó là em bị tính thiếu bài ở học bạ.
//
// ⚠️ Chỉ là tác dụng DB — nơi gọi PHẢI gác quyền + lớp trước.
import type { Prisma } from "@prisma/client";
import { writeAudit } from "@/lib/audit/audit-log";

/** Bài lớp đang thấy. DRAFT chưa giao cho ai, ARCHIVED đã huỷ rồi. */
export const TRANG_THAI_HUY_DUOC = ["PUBLISHED", "CLOSED"] as const;
export const huyGiaoDuoc = (status: string): boolean => (TRANG_THAI_HUY_DUOC as readonly string[]).includes(status);

export type KetQuaHuy = { ket: "DA_XOA" } | { ket: "DA_HUY"; soBaiNop: number };

export class LoiHuyBai extends Error {}

/** Chạy TRONG giao dịch: lệch ⇒ ném ⇒ lùi cả lượt. */
export async function huyBaiDaGiao(
  tx: Prisma.TransactionClient,
  p: { assignmentId: string; actor: { id: string | null; name: string } },
): Promise<KetQuaHuy> {
  const a = await tx.assignment.findUnique({
    where: { id: p.assignmentId },
    select: { title: true, classId: true, templateId: true, classSessionId: true, status: true, dueAt: true },
  });
  if (!a || !huyGiaoDuoc(a.status)) throw new LoiHuyBai("Bài này đã được huỷ rồi — tải lại trang");
  const dieuKien = { id: p.assignmentId, status: { in: [...TRANG_THAI_HUY_DUOC] } };

  await tx.assignmentSubmission.deleteMany({ where: { assignmentId: p.assignmentId, status: "NOT_SUBMITTED" } });
  const soBaiNop = await tx.assignmentSubmission.count({ where: { assignmentId: p.assignmentId } });
  // Em nộp đúng lúc đang xoá: khoá ngoại bài nộp → bài giao là RESTRICT ⇒ lệnh xoá ném, không mất bài của em.
  const { count } =
    soBaiNop === 0
      ? await tx.assignment.deleteMany({ where: dieuKien })
      : await tx.assignment.updateMany({ where: dieuKien, data: { status: "ARCHIVED", templateId: null } });
  if (count !== 1) throw new LoiHuyBai("Bài này vừa được người khác xử lý — tải lại trang");

  await writeAudit({
    actor: p.actor,
    module: "assignments",
    entityType: "Assignment",
    entityId: p.assignmentId,
    action: soBaiNop === 0 ? "assignment.deleted-by-teacher" : "assignment.cancelled-by-teacher",
    oldValues: { ...a, dueAt: a.dueAt?.toISOString() ?? null },
    newValues: { soBaiNopGiuLai: soBaiNop },
    tx,
  });
  return soBaiNop === 0 ? { ket: "DA_XOA" } : { ket: "DA_HUY", soBaiNop };
}
