// lib/cham-cong/nguoi-da-nghi-db.ts — đọc mốc cho `nguoi-da-nghi.ts`.
//
// KHÔNG scope có chủ đích: hồ sơ và lượt quét của người ở cơ sở khác mà không đọc được thì họ trông như "đang làm" và lại hiện lên.
// Chỉ trả userId + một ngày, không trả dữ liệu nào của hồ sơ.
import { db } from "@/lib/db";
import { TRANG_THAI_DA_NGHI } from "@/lib/hr/nghi-viec";
import { vnYmd } from "@/lib/time/vn";
import type { MocDaNghi } from "@/lib/cham-cong/nguoi-da-nghi";

export async function docMocDaNghi(userIds: readonly string[], now: Date): Promise<MocDaNghi> {
  const moc = new Map<string, string | null>();
  if (!userIds.length) return moc;
  const daNghi = await db.user.findMany({
    where: { id: { in: [...userIds] }, employee: { is: { status: { in: [...TRANG_THAI_DA_NGHI] as ("RESIGNED" | "TERMINATED")[] } } } },
    select: { id: true },
  });
  if (!daNghi.length) return moc;
  const ids = daNghi.map((u) => u.id);
  for (const id of ids) moc.set(id, null);
  const ghi = (id: string | null, ngay: string | null) => {
    if (!id || !ngay) return;
    const cu = moc.get(id);
    if (!cu || ngay > cu) moc.set(id, ngay);
  };
  const [quet, cong, day] = await Promise.all([
    db.staffTimeLog.groupBy({ by: ["userId"], where: { userId: { in: ids }, result: "ACCEPTED", loggedAt: { lte: now } }, _max: { workDate: true } }),
    db.staffAttendanceDay.groupBy({
      by: ["userId"],
      where: { userId: { in: ids }, workDate: { lte: now }, OR: [{ dayCreditEarned: { gt: 0 } }, { overrideUnits: { gt: 0 } }] },
      _max: { workDate: true },
    }),
    db.classSession.findMany({
      where: { actualTeacherId: { in: ids }, status: "COMPLETED", date: { lte: now } },
      select: { actualTeacherId: true, date: true },
    }),
  ]);
  for (const r of [...quet, ...cong]) ghi(r.userId, r._max.workDate?.toISOString().slice(0, 10) ?? null);
  for (const s of day) ghi(s.actualTeacherId, vnYmd(s.date));
  return moc;
}
