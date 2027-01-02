// lib/hoc-bu/go-vang-truoc-vao-lop.ts — DỌN dữ liệu cũ: buổi lớp đã học TRƯỚC ngày bé vào lớp bị di trú ghi thành «vắng có phép» + sinh nhu cầu bù
// (nguồn SYSTEM_MIGRATION). Owner chốt 22/12/2026: «không phải vắng, không cần bù».
// Dùng bởi `scripts/hoc-bu/go-vang-truoc-vao-lop.ts` (chạy tay, owner ký — cổng ghi Wave 1).
//
// Phạm vi KHAI TƯỜNG MINH theo bộ ba `idHocVien:idLop:soDong` (đo trên prod rồi khai), không quét. «Trước ngày vào lớp» = trước buổi ĐẦU TIÊN bé có mặt/đi trễ ở lớp đó.
// Chỉ đụng dòng thoả TẤT CẢ: nhu cầu SYSTEM_MIGRATION ở trạng thái PENDING/CANCELLED, chưa dùng lượt, chưa thu phí, chưa xếp buổi bù; điểm danh gốc đang
// ABSENT_EXCUSED + NEEDS_MAKEUP/NONE (không phải MADE_UP). Nhu cầu COMPLETED (đã học bù thật) và mọi dòng trạng thái lạ KHÔNG được đụng — dòng lạ ⇒ dừng cả lượt.
import type { Prisma } from "@prisma/client";

const RE_ID = /^[a-z0-9]{20,32}$/;

export type PhamViHocVien = { studentId: string; classId: string; soDong: number };

/** `idHocVien:idLop:soDong,…` → danh sách. Từ chối id sai khuôn cuid, số dòng không nguyên dương, cặp trùng. */
export function docPhamVi(raw: string): { ok: true; phamVi: PhamViHocVien[] } | { ok: false; loi: string } {
  const phan = raw.split(/[\s,;]+/).filter(Boolean);
  if (phan.length === 0) return { ok: false, loi: "Thiếu phạm vi (--pham-vi=<idHocVien:idLop:soDong,…>)." };
  const phamVi: PhamViHocVien[] = [];
  const daThay = new Set<string>();
  for (const p of phan) {
    const [studentId, classId, n, thua] = p.split(":");
    if (thua !== undefined || !studentId || !classId || !n) return { ok: false, loi: `«${p}» không đúng khuôn idHocVien:idLop:soDong.` };
    const hong = [studentId, classId].find((x) => !RE_ID.test(x));
    if (hong) return { ok: false, loi: `id «${hong}» không đúng khuôn cuid.` };
    if (!/^[1-9][0-9]{0,2}$/.test(n)) return { ok: false, loi: `soDong «${n}» phải là số nguyên dương.` };
    const khoa = `${studentId}:${classId}`;
    if (daThay.has(khoa)) return { ok: false, loi: `${khoa} khai hai lần.` };
    daThay.add(khoa);
    phamVi.push({ studentId, classId, soDong: Number(n) });
  }
  return { ok: true, phamVi };
}

/** Một dòng đầu ra để owner ký / đối khớp. Chỉ id — không tên. */
export function dongDauRaGoVang(phamVi: readonly PhamViHocVien[]): string[] {
  return phamVi.map((p) => ["go-vang-truoc-vao-lop/v1", p.studentId, p.classId, String(p.soDong)].join("|"));
}

export type DongGo = { needId: string; attendanceId: string; needStatus: "PENDING" | "CANCELLED"; ngay: Date };
export type KeHoachGo = { ok: true; studentId: string; classId: string; dong: DongGo[]; daBuThat: number } | { ok: false; studentId: string; classId: string; loi: string };

/** Kiểm MỘT bé/lớp: tập dòng sẽ gỡ phải TRÙNG SỐ đã khai. CHỈ ĐỌC. */
export async function lapKeHoachGo(tx: Prisma.TransactionClient, p: PhamViHocVien): Promise<KeHoachGo> {
  const loi = (l: string): KeHoachGo => ({ ok: false, studentId: p.studentId, classId: p.classId, loi: l });
  const dau = await tx.attendance.findFirst({
    where: { studentId: p.studentId, status: { in: ["PRESENT", "LATE"] }, session: { classId: p.classId } },
    orderBy: { session: { date: "asc" } },
    select: { session: { select: { date: true } } },
  });
  if (!dau) return loi("bé chưa có buổi nào có mặt ở lớp này — không xác định được ngày vào lớp");

  const needs = await tx.makeupNeed.findMany({
    where: { studentId: p.studentId, classId: p.classId, sourceType: "SYSTEM_MIGRATION" },
    select: {
      id: true, status: true, usedQuota: true, feeOrderItemId: true, makeupSessionId: true, missedSessionId: true,
    },
  });
  const buoi = await tx.classSession.findMany({ where: { id: { in: needs.map((n) => n.missedSessionId) } }, select: { id: true, date: true } });
  const ngayBuoi = new Map(buoi.map((b) => [b.id, b.date]));
  const truoc = needs.filter((n) => {
    const d = ngayBuoi.get(n.missedSessionId);
    return d !== undefined && d.getTime() < dau.session.date.getTime();
  });
  const daBuThat = truoc.filter((n) => n.status === "COMPLETED").length;
  const cuaTa = truoc.filter((n) => n.status !== "COMPLETED");

  for (const n of cuaTa) {
    if (n.status !== "PENDING" && n.status !== "CANCELLED") return loi(`nhu cầu ${n.id} đang ở trạng thái ${n.status} — chỉ gỡ PENDING/CANCELLED, dòng khác xử lý tay`);
    if (n.usedQuota || n.feeOrderItemId || n.makeupSessionId) return loi(`nhu cầu ${n.id} đã dùng lượt/thu phí/xếp buổi bù — không gỡ`);
  }
  const att = await tx.attendance.findMany({
    where: { studentId: p.studentId, sessionId: { in: cuaTa.map((n) => n.missedSessionId) } },
    select: { id: true, sessionId: true, status: true, makeupStatus: true },
  });
  const theoBuoi = new Map(att.map((a) => [a.sessionId, a]));
  const dong: DongGo[] = [];
  for (const n of cuaTa) {
    const a = theoBuoi.get(n.missedSessionId);
    if (!a) return loi(`nhu cầu ${n.id} không còn dòng điểm danh gốc`);
    if (a.status !== "ABSENT_EXCUSED" || a.makeupStatus === "MADE_UP") return loi(`điểm danh gốc của ${n.id} là ${a.status}/${a.makeupStatus} — không phải vắng do di trú`);
    dong.push({ needId: n.id, attendanceId: a.id, needStatus: n.status as "PENDING" | "CANCELLED", ngay: ngayBuoi.get(n.missedSessionId)! });
  }
  if (dong.length !== p.soDong) return loi(`số dòng sẽ gỡ (${dong.length}) ≠ số đã khai (${p.soDong}) — dữ liệu đã đổi giữa lúc đo và lúc ghi`);
  return { ok: true, studentId: p.studentId, classId: p.classId, dong, daBuThat };
}
