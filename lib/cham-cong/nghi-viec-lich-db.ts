// lib/cham-cong/nghi-viec-lich-db.ts — cho nghỉ việc thì LỊCH CA phải dừng theo.
//
// Trước 29/11/2026 cho nghỉ chỉ khoá tài khoản: khung ca tuần còn mở và ô ca đã xếp trước tới hết năm vẫn ACTIVE, nên người nghỉ còn trên
// lưới, bảng công và còn bị "Sinh lưới từ khung" xếp tiếp. KHÔNG scope có chủ đích: người làm ở nhiều khối, nhân sự bấm có thể chỉ thấy một.
// Chỉ đụng TƯƠNG LAI (sau hôm nay) — hôm nay và quá khứ là lịch sử công.
import { db } from "@/lib/db";
import { vnDateOnly } from "@/lib/time/vn";
import { markAttendanceDaysDirtyMany } from "@/lib/cham-cong/recompute";
import { khoaOTrongTx } from "@/lib/cham-cong/ghi-o";

export async function dongLichKhiNghiViec(userId: string, now: Date): Promise<{ khung: number; oCa: number }> {
  const homNay = vnDateOnly(now);
  return db.$transaction(async (tx) => {
    const khung = await tx.shiftWeeklyPattern.updateMany({ where: { userId, effectiveTo: null }, data: { effectiveTo: homNay } });
    const o = await tx.shiftAssignment.findMany({
      where: { userId, status: "ACTIVE", workDate: { gt: homNay } },
      select: { id: true, workDate: true },
    });
    if (o.length) {
      // Cùng khoá (người, tháng) với service ghi ô (T04) — thứ tự cố định (tháng ↑) chống deadlock; ngoại lệ ghim ở [GOW-01c].
      const thang = [...new Set(o.map((x) => x.workDate.toISOString().slice(0, 7)))].sort();
      for (const t of thang) await khoaOTrongTx(tx, userId, new Date(`${t}-01T00:00:00.000Z`));
      await tx.shiftAssignment.updateMany({ where: { id: { in: o.map((x) => x.id) }, status: "ACTIVE" }, data: { status: "CANCELLED" } });
      await markAttendanceDaysDirtyMany(o.map((x) => ({ userId, workDate: x.workDate })), { tx, reason: "nghi-viec" });
    }
    return { khung: khung.count, oCa: o.length };
  });
}
