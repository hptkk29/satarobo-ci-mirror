// lib/hoc-bu/ghep-lop.ts — bé học bù bằng cách GHÉP vào một buổi của lớp khác (31/12/2026).
//
// Khác "case học bù": không có giáo viên riêng, không có công bù — giáo viên lớp đó chỉ tính công dạy lớp. Dấu hiệu duy nhất: `MakeupNeed.makeupSessionId` = buổi ghép.
// Owner chốt đây là TRƯỜNG HỢP ĐẶC BIỆT của một bé ⇒ không có nút nào trên màn hình tạo ra nó; chỉ `scripts/hoc-bu/doi-buoi-diem-danh.ts` (owner ký) ghi cột đó.
// File này lo phần sau khi đã ghép: giáo viên lớp chấm bé ở buổi ghép ⇒ buổi vắng gốc được tính đã bù, nhận xét về đúng buổi gốc.
import { Prisma } from "@prisma/client";
import { chuyenTrangThaiDong } from "@/lib/hoc-bu/dong-service";

type Tx = Prisma.TransactionClient;

/**
 * Dòng cần bù đang ghép vào buổi này. Gồm cả COMPLETED và PENDING (bé vắng buổi ghép): chấm xong mà bé biến khỏi danh sách thì giáo viên không sửa lại được,
 * không viết nhận xét được. Dòng đã sang case thì theo luật case, không theo luật ở đây.
 */
export const dieuKienKhachGhepLop = (sessionId: string | { in: string[] }) =>
  ({ makeupSessionId: sessionId, status: { in: ["SCHEDULED", "COMPLETED", "PENDING"] }, caseStudents: { none: {} } }) satisfies Prisma.MakeupNeedWhereInput;

const CO_MAT = new Set(["PRESENT", "LATE"]);

/**
 * Buổi `sessionId` vừa điểm danh ⇒ cập nhật buổi vắng GỐC của các bé ghép. Trả về tập bé đã xử lý: nơi gọi KHÔNG áp luật "vắng ⇒ sinh dòng cần bù" cho các bé
 * này nữa — bé vẫn còn nợ buổi gốc, thêm một dòng cho buổi ghép là nợ đôi.
 */
export async function dongBoKhachGhepLop(
  tx: Tx,
  p: { sessionId: string; ghi: readonly { studentId: string; attendanceId: string; status: string }[]; now?: Date },
): Promise<Set<string>> {
  const xong = new Set<string>();
  if (p.ghi.length === 0) return xong;
  const dong = await tx.makeupNeed.findMany({
    where: { ...dieuKienKhachGhepLop(p.sessionId), studentId: { in: p.ghi.map((g) => g.studentId) } },
    select: { id: true, studentId: true, missedSessionId: true, status: true },
  });
  const theoBe = new Map(p.ghi.map((g) => [g.studentId, g]));
  for (const d of dong) {
    const g = theoBe.get(d.studentId)!;
    xong.add(d.studentId);
    const goc = { studentId: d.studentId, sessionId: d.missedSessionId, status: { notIn: ["PRESENT" as const, "LATE" as const] } };
    if (CO_MAT.has(g.status)) {
      const them = { completedAt: p.now ?? new Date() };
      if (d.status === "SCHEDULED") await chuyenTrangThaiDong(tx, { ids: [d.id], tu: "SCHEDULED", sang: "COMPLETED", lyDo: "BE_CO_MAT_HOAN_THANH", them });
      if (d.status === "PENDING") await chuyenTrangThaiDong(tx, { ids: [d.id], tu: "PENDING", sang: "COMPLETED", lyDo: "SUA_DIEM_DANH_HOAN_THANH", them });
      await tx.attendance.updateMany({ where: goc, data: { makeupStatus: "MADE_UP", makeupSessionId: p.sessionId } });
    } else {
      // Vắng buổi ghép: dòng về chờ xếp lại, GIỮ `makeupSessionId` để giáo viên còn sửa được nếu chấm nhầm.
      const them = { completedAt: null };
      if (d.status === "SCHEDULED") await chuyenTrangThaiDong(tx, { ids: [d.id], tu: "SCHEDULED", sang: "PENDING", lyDo: "BE_VANG_CASE", them });
      if (d.status === "COMPLETED") await chuyenTrangThaiDong(tx, { ids: [d.id], tu: "COMPLETED", sang: "PENDING", lyDo: "SUA_DIEM_DANH_DAO_NGUOC", them });
      await tx.attendance.updateMany({ where: goc, data: { makeupStatus: "NEEDS_MAKEUP", makeupSessionId: null } });
      await tx.attendance.updateMany({ where: { id: g.attendanceId }, data: { makeupStatus: "NONE" } });
    }
  }
  return xong;
}

/**
 * Lịch lớp vừa đổi (huỷ buổi sinh buổi thay · nghỉ & lùi bài · mở lại buổi) ⇒ bé ghép đi theo BÀI, không đứng lại ở buổi đã huỷ hay buổi nay dạy bài khác.
 * Gọi ở CUỐI giao dịch đổi lịch. Không có đúng một buổi sắp tới dạy bài đó ⇒ giữ nguyên (không đoán). Lớp không có bé ghép: một câu đọc rồi thôi.
 */
export async function doiBuoiGhepTheoBai(tx: Tx, classId: string): Promise<number> {
  const buoi = await tx.classSession.findMany({ where: { classId }, select: { id: true, lessonId: true, status: true } });
  const dong = await tx.makeupNeed.findMany({
    where: { ...dieuKienKhachGhepLop({ in: buoi.map((b) => b.id) }), status: "SCHEDULED" },
    select: { id: true, missedLessonId: true, makeupSessionId: true },
  });
  let n = 0;
  for (const d of dong) {
    const dich = d.missedLessonId ? buoi.filter((b) => b.status === "SCHEDULED" && b.lessonId === d.missedLessonId) : [];
    if (dich.length !== 1 || dich[0]!.id === d.makeupSessionId) continue;
    n += (await tx.makeupNeed.updateMany({ where: { id: d.id, status: "SCHEDULED", makeupSessionId: d.makeupSessionId }, data: { makeupSessionId: dich[0]!.id } })).count;
  }
  return n;
}

/** Chép nhận xét ở buổi ghép về phiếu của buổi vắng gốc (cùng luật "nhận xét của bài nào nằm ở buổi bài đó" với `dong-bo-nhan-xet-buoi-goc.ts`). */
export async function dongBoNhanXetGhepLop(tx: Tx, p: { sessionId: string; studentIds: readonly string[] }): Promise<number> {
  if (p.studentIds.length === 0) return 0;
  const dong = await tx.makeupNeed.findMany({
    where: { ...dieuKienKhachGhepLop(p.sessionId), studentId: { in: [...p.studentIds] } },
    select: { studentId: true, missedSessionId: true },
  });
  let n = 0;
  for (const d of dong) {
    const f = await tx.studentSessionFeedback.findUnique({ where: { classSessionId_studentId: { classSessionId: p.sessionId, studentId: d.studentId } } });
    if (!f) continue;
    const noiDung = {
      comment: f.comment,
      rating: f.rating,
      projectName: f.projectName,
      notes: f.notes === null ? Prisma.DbNull : (f.notes as Prisma.InputJsonValue),
      rubric: f.rubric === null ? Prisma.DbNull : (f.rubric as Prisma.InputJsonValue),
    };
    await tx.studentSessionFeedback.upsert({
      where: { classSessionId_studentId: { classSessionId: d.missedSessionId, studentId: d.studentId } },
      create: { classSessionId: d.missedSessionId, studentId: d.studentId, createdById: f.createdById, ...noiDung },
      update: noiDung,
    });
    n++;
  }
  return n;
}
