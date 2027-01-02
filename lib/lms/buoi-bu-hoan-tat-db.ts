// lib/lms/buoi-bu-hoan-tat-db.ts — buổi HỌC VƯỢT / HỌC BÙ đã hoàn tất là BUỔI ĐÃ HỌC, dù có dòng điểm danh hay không.
//
// Lỗi 17/12/2026: bé vào lớp giữa chừng học vượt các buổi lớp đã dạy trước đó. Những buổi ấy không có dòng `Attendance` (bé chưa ở trong
// lớp) nên `MakeupNeed` COMPLETED không đổi được dấu nào ⇒ hồ sơ ghi "Đã học 4/48" trong khi bé đã học 11 buổi.
// MỌI phép đếm "em đã học bao nhiêu buổi" đọc điểm danh đều phải đi qua `themBuoiBu`.
import type { Prisma } from "@prisma/client";
import type { db } from "@/lib/db";
import { laDaHoc } from "./diem-danh-hoc-vien";

export interface DongCoBuoiBu {
  studentId: string;
  sessionId: string;
  status: string;
  makeupStatus: string | null;
  session: { classId: string; date: Date; plan: { order: number } | null; lesson: { order: number | null } | null };
}

/**
 * Trộn buổi đã bù xong vào `dong` (dòng điểm danh của `studentIds` trong `classIds`):
 * buổi chưa có dòng thì THÊM một dòng "vắng · đã bù"; dòng đang tính là vắng thì đổi thành đã bù. Không đếm đôi.
 * `denNgay` = chỉ lấy buổi diễn ra tới mốc đó.
 */
export async function themBuoiBu(
  client: typeof db | Prisma.TransactionClient,
  p: { studentIds: string[]; classIds: string[]; denNgay?: Date },
  dong: readonly DongCoBuoiBu[],
): Promise<DongCoBuoiBu[]> {
  const bu = await client.makeupNeed.findMany({
    where: { studentId: { in: p.studentIds }, status: "COMPLETED" },
    select: { studentId: true, missedSessionId: true },
  });
  if (bu.length === 0) return [...dong];

  // `missedSessionId` không có quan hệ trong schema ⇒ đọc buổi riêng.
  const buoi = await client.classSession.findMany({
    where: {
      id: { in: bu.map((b) => b.missedSessionId) },
      classId: { in: p.classIds },
      status: { not: "CANCELLED" },
      ...(p.denNgay ? { date: { lte: p.denNgay } } : {}),
    },
    select: { id: true, classId: true, date: true, plan: { select: { order: true } }, lesson: { select: { order: true } } },
  });
  const theoId = new Map(buoi.map((b) => [b.id, b]));

  const khoa = (studentId: string, sessionId: string) => `${studentId}:${sessionId}`;
  const ra = new Map(dong.map((d) => [khoa(d.studentId, d.sessionId), d]));
  for (const b of bu) {
    const s = theoId.get(b.missedSessionId);
    if (!s) continue;
    const k = khoa(b.studentId, s.id);
    const cu = ra.get(k);
    if (cu && laDaHoc(cu)) continue;
    ra.set(k, {
      studentId: b.studentId,
      sessionId: s.id,
      status: cu?.status ?? "ABSENT",
      makeupStatus: "MADE_UP",
      session: { classId: s.classId, date: s.date, plan: s.plan, lesson: s.lesson },
    });
  }
  return [...ra.values()];
}
