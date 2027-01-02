/**
 * lib/classes/lui-lich.ts — LÙI LỊCH MỘT LỚP MỘT NHỊP quanh những ngày lớp không học.
 *
 * Hai thao tác (chủ dự án 27/09/2026):
 *   · `luiLichLop` — Ngày NGHỈ TRUNG TÂM (`Holiday`, `lib/holidays/apply.ts`): cả trung tâm
 *     nghỉ, chấm công đọc nó. Chỉ buổi TƯƠNG LAI ⇒ dời NGÀY (chính dòng Holiday giữ ngày đó).
 *   · `nghiBuoiLop` — Nghỉ RIÊNG MỘT LỚP (nút "Nghỉ & lùi lịch"): trung tâm vẫn làm, chỉ lớp
 *     này nghỉ. Áp được cả buổi ĐÃ QUA ⇒ KHÔNG dời ngày (buổi sau có thể đã điểm danh — ngày
 *     điểm danh là sự thật) mà LÙI NỘI DUNG BÀI một buổi (`./lui-bai.ts`). Buổi nghỉ thành
 *     "Đã huỷ" ghi lý do — bộ xếp lại buổi coi nó là đã khoá, rà lịch coi ngày đó là ngày
 *     không học ⇒ lần sửa lịch sau không kéo buổi về. KHÔNG tạo Holiday.
 *
 * Phần tính ngày là hàm thuần `cuonChieuBuoi` (`lib/holidays/cuon-chieu.ts`): buổi chưa khoá
 * lấy ngày của buổi kế tiếp, buổi cuối nhận ngày học mới; buổi đã có dữ liệu giữ ngày; bài
 * đi theo buổi nên thứ tự giáo trình không đổi.
 */
import "server-only";
import { doiBuoiGhepTheoBai } from "@/lib/hoc-bu/ghep-lop";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { SchedulePhase } from "@/lib/classes/phases";
import { findLockedForReschedule, findLockedSessions } from "@/lib/classes/phases-service";
import { LoiLichLop, dichLoiTrungBuoi, dichNgayBuoi, khoaLopBuoi, themBuoi } from "@/lib/classes/buoi-ghi";
import { expandHolidaySet } from "@/lib/classes/schedule";
import { logClassAudit } from "@/lib/audit/log";
import { publishEvent } from "@/lib/events/publish";
import { cuonChieuBuoi, ngayHocMoi, type DoiBuoi } from "@/lib/holidays/cuon-chieu";
import { keHoachLuiBai } from "./lui-bai";
import { CO_MAT, khongAiDen } from "./buoi-khong-ai-den";
import { duLieuBamVaoBuoi } from "./du-lieu-bam-buoi";
import { huyDongKhongCanBu } from "@/lib/hoc-bu/dong-service";
import { docSoCaiDiemDanh, dongBoSoCaiNeuBat } from "@/lib/entitlements/dong-bo-bai-db";
import { suyThuHopLe } from "@/lib/holidays/thu-hop-le";
import { vnDateOnly, vnStartOfDay, vnWeekday, vnYmd } from "@/lib/time/vn";
import { khiHuyBuoiTheoDon } from "@/lib/parttime/tich-hop";
import { guiThongBaoPhanCong } from "@/lib/parttime/thong-bao";
import type { ThongBaoPhanCong } from "@/lib/parttime/phan-cong-db";

export type KetQuaLuiLich = {
  moves: DoiBuoi[];
  /** Ngày buổi cuối mới (null khi không dời gì). */
  cuoiMoi: Date | null;
  /**
   * Lớp này KHÔNG dời được vì một lý do nói được với người dùng (trùng giờ buổi khác, lịch vừa bị người khác sửa, dời vào
   * kỳ công đã chốt). Có `loi` ⇒ `moves` rỗng và KHÔNG ghi gì. Trước T03 các lỗi này chỉ là `console.error` ở nơi gọi.
   */
  loi?: string;
  /** Số buổi trùng ngày nghỉ nhưng được GIỮ NGUYÊN: đã có dữ liệu / do người chỉnh tay / nằm trong kỳ công đã chốt. */
  giuNguyen?: number;
};

export async function luiLichLop(input: {
  classId: string;
  /** Khoá "YYYY-MM-DD" (lịch VN) — ngày lớp này KHÔNG học lần này. */
  ngayNghi: ReadonlySet<string>;
  actor: { id: string | null; name: string };
  lyDo: string;
  /** "Hôm nay" — BẮT BUỘC (luật 19): chỉ buổi từ hôm nay trở đi mới cuốn theo; test truyền mốc cố định. */
  now: Date;
}): Promise<KetQuaLuiLich> {
  const rong: KetQuaLuiLich = { moves: [], cuoiMoi: null };
  const lop = await db.class.findFirst({
    where: { id: input.classId, deletedAt: null },
    select: {
      id: true,
      centerId: true,
      scheduleDays: true,
      schedulePhases: {
        orderBy: { effectiveFrom: "asc" },
        select: {
          effectiveFrom: true,
          effectiveTo: true,
          slots: { select: { weekday: true, startTime: true, endTime: true } },
        },
      },
    },
  });
  if (!lop) return rong;

  const phases: SchedulePhase[] = lop.schedulePhases
    .map((p) => ({ effectiveFrom: p.effectiveFrom, effectiveTo: p.effectiveTo, slots: p.slots }))
    .filter((p) => p.slots.length > 0);

  // Ngày lớp không học = ngày nghỉ lần này + ngày nghỉ trung tâm (toàn hệ thống + cùng cơ sở)
  // + ngày đã có buổi huỷ — buổi dời không được rơi vào đó.
  const [holidayRows, tatCaBuoi] = await Promise.all([
    db.holiday.findMany({
      where: { OR: [{ centerId: null }, ...(lop.centerId ? [{ centerId: lop.centerId }] : [])] },
      select: { date: true, endDate: true },
    }),
    db.classSession.findMany({
      where: { classId: input.classId },
      select: { id: true, date: true, status: true, manualOverride: true },
    }),
  ]);
  const ngayNghi = new Set<string>([...input.ngayNghi, ...expandHolidaySet(holidayRows)]);

  // Chỉ xét từ HÔM NAY: buổi đã qua là lịch sử, không cuốn theo.
  const homNay = vnStartOfDay(input.now);
  const tuHomNay = tatCaBuoi.filter((b) => b.date >= homNay);
  // T03: ngoài buổi đã dùng/huỷ/hoàn tất, buổi do NGƯỜI đặt tay và buổi trong kỳ công đã chốt cũng là buổi KHOÁ —
  // ngày nghỉ trung tâm không được tự cuốn chúng đi.
  const { locked: khoa, kyChot } = await findLockedForReschedule({
    sessions: tuHomNay.map((b) => ({ id: b.id, date: b.date, status: b.status as string, manualOverride: b.manualOverride })),
    centerId: lop.centerId,
    ghiDeSuaTay: false,
  });
  const buoiTrenNgayNghi = tuHomNay.filter(
    (b) => !khoa.has(b.id) && input.ngayNghi.has(vnYmd(b.date)),
  );
  const giuNguyen = tuHomNay.filter((b) => khoa.has(b.id) && b.status === "SCHEDULED" && input.ngayNghi.has(vnYmd(b.date))).length;
  if (buoiTrenNgayNghi.length === 0) return giuNguyen > 0 ? { ...rong, giuNguyen } : rong;

  const moves = cuonChieuBuoi({
    buoi: tuHomNay.map((b) => ({ id: b.id, date: b.date, khoa: khoa.has(b.id) })),
    ngayNghi,
    thuHopLe: suyThuHopLe(
      lop.scheduleDays,
      tatCaBuoi.filter((b) => b.status !== "CANCELLED").map((b) => vnWeekday(b.date)),
      vnWeekday(buoiTrenNgayNghi[0]!.date),
    ),
    phases,
  });
  if (moves.length === 0) return giuNguyen > 0 ? { ...rong, giuNguyen } : rong;

  // Không dời buổi VÀO một tháng công đã chốt (dời RA đã bị khoá ở trên).
  const vaoKyChot = moves.find((m) => kyChot.has(vnYmd(m.newDate).slice(0, 7)));
  if (vaoKyChot) {
    return {
      ...rong,
      giuNguyen,
      loi: `Dời buổi ngày ${vnYmd(vaoKyChot.oldDate)} sang ${vnYmd(vaoKyChot.newDate)} rơi vào kỳ công ${vnYmd(vaoKyChot.newDate).slice(0, 7)} đã CHỐT — lớp giữ nguyên lịch. Mở lại kỳ công rồi dời tay.`,
    };
  }

  const cuoiMoi = moves.reduce((a, m) => (m.newDate > a ? m.newDate : a), moves[0]!.newDate);
  try {
    await db.$transaction(async (txRaw) => {
      const tx = txRaw as unknown as Prisma.TransactionClient;
      // T03: khoá lớp, kiểm lại ngày cũ dưới khoá, dời theo thứ tự không đụng nhau.
      await khoaLopBuoi(tx, input.classId);
      await dichNgayBuoi(tx, { classId: input.classId, moves, xoaSuaTay: false });
      const hienTai = await tx.class.findUnique({
        where: { id: input.classId },
        select: { endDate: true },
      });
      if (hienTai?.endDate && vnYmd(cuoiMoi) > vnYmd(hienTai.endDate)) {
        await tx.class.update({ where: { id: input.classId }, data: { endDate: vnDateOnly(cuoiMoi) } });
      }
      await logClassAudit({
        classId: input.classId,
        action: "UPDATE",
        actorId: input.actor.id,
        actorName: input.actor.name,
        oldValues: { sessions: moves.map((m) => ({ id: m.id, date: vnYmd(m.oldDate) })) },
        newValues: {
          sessions: moves.map((m) => ({ id: m.id, date: vnYmd(m.newDate) })),
          ngayNghi: [...input.ngayNghi],
        },
        changedFields: ["sessions.date", "endDate"],
        reason: `${input.lyDo} — lùi lịch một nhịp`,
        tx,
      });
      // Một event cho cả lô — đừng bắn mỗi buổi một tin cho phụ huynh.
      await publishEvent(
        "class.session_changed",
        { classId: input.classId, change: "RESCHEDULED", count: moves.length },
        { tx },
      );
    });
  } catch (err) {
    const loi = dichLoiTrungBuoi(err);
    if (loi) return { ...rong, giuNguyen, loi: loi.message };
    throw err;
  }

  return { moves, cuoiMoi, ...(giuNguyen > 0 ? { giuNguyen } : {}) };
}

/** Lỗi nghiệp vụ của "Nghỉ & lùi lịch" — câu nói được thẳng với người dùng. */
export class LoiNghiBuoi extends Error {}

/**
 * "Nghỉ & lùi lịch" theo LỚP — buổi `sessionId` thành "Đã huỷ", NỘI DUNG BÀI của nó và mọi
 * buổi sau lùi một buổi, cuối khoá thêm một buổi mang bài cuối. Áp được cả buổi ĐÃ QUA.
 * Ngày, điểm danh, nhận xét, giáo viên/phòng thực dạy của mọi buổi GIỮ NGUYÊN.
 *
 * Chặn: buổi nghỉ đã có dữ liệu (điểm danh / nhận xét / bài tập / ảnh / hoàn tất) — lớp đã
 * học buổi đó thì không phải buổi nghỉ. NGOẠI LỆ (31/12/2026): điểm danh TOÀN VẮNG — không bé nào
 * đến thì bài chưa được dạy ⇒ vẫn cho nghỉ, kể cả đã hoàn tất; xem `donBuoiKhongAiDen`.
 */
/**
 * Cổng của buổi đã điểm danh mà không bé nào đến. Trả các bé vắng; ném nếu buổi mang dữ liệu khác hoặc bé đã được xếp / đã học bù
 * cho buổi này. CHỈ ĐỌC — gọi trước phép ghi đầu tiên.
 */
async function kiemBuoiKhongAiDen(tx: Prisma.TransactionClient, sessionId: string): Promise<string[]> {
  const dd = await tx.attendance.findMany({ where: { sessionId }, select: { studentId: true, status: true } });
  if (!khongAiDen({ soDiemDanh: dd.length, soCoMat: dd.filter((d) => CO_MAT.includes(d.status)).length })) {
    throw new LoiNghiBuoi("Buổi đã có bé đi học hoặc đã hoàn tất — lớp đã học buổi này, không cho nghỉ.");
  }
  const khac = (await duLieuBamVaoBuoi(tx, sessionId)).filter((t) => t !== "điểm danh");
  if (khac.length) throw new LoiNghiBuoi(`Không bé nào đến nhưng buổi đã có ${khac.join(", ")} — gỡ các mục này rồi cho nghỉ.`);
  const daXep = await tx.makeupNeed.findMany({
    where: { missedSessionId: sessionId, status: { in: ["SCHEDULED", "COMPLETED"] } },
    select: { status: true, student: { select: { name: true } } },
  });
  if (daXep.length) {
    const ten = daXep.map((d) => `${d.student.name} (${d.status === "COMPLETED" ? "đã học bù" : "đã xếp lịch bù"})`).join(", ");
    throw new LoiNghiBuoi(`Không cho nghỉ được vì đã có bé học bù cho buổi này: ${ten}. Gỡ lịch bù trước, hoặc giữ nguyên lịch lớp.`);
  }
  return dd.map((d) => d.studentId).sort();
}

export async function nghiBuoiLop(input: {
  sessionId: string;
  actor: { id: string | null; name: string };
  lyDo: string;
}): Promise<{ doiNoiDung: number; buoiMoiNgay: Date }> {
  const s0 = await db.classSession.findUnique({
    where: { id: input.sessionId },
    select: { id: true, classId: true, date: true, status: true },
  });
  if (!s0) throw new LoiNghiBuoi("Buổi học không tồn tại.");
  if (s0.status === "CANCELLED") throw new LoiNghiBuoi("Buổi này đã huỷ trước đó.");
  const khoaS0 = await findLockedSessions([s0.id], new Map([[s0.id, s0.status as string]]));
  const vi = khoaS0.get(s0.id);
  // Buổi khoá: chỉ ca "đã điểm danh, không bé nào đến" được đi tiếp (kiểm lại trong giao dịch bên dưới).
  if (vi) {
    const coDiemDanh = await db.attendance.count({ where: { sessionId: s0.id } });
    if (coDiemDanh === 0) throw new LoiNghiBuoi(`Buổi ${vi} — lớp đã học buổi này, không cho nghỉ.`);
    await kiemBuoiKhongAiDen(db, s0.id);
  }

  const lop = await db.class.findFirst({
    where: { id: s0.classId, deletedAt: null },
    select: {
      centerId: true,
      scheduleDays: true,
      schedulePhases: {
        orderBy: { effectiveFrom: "asc" },
        select: {
          effectiveFrom: true,
          effectiveTo: true,
          slots: { select: { weekday: true, startTime: true, endTime: true } },
        },
      },
    },
  });
  if (!lop) throw new LoiNghiBuoi("Lớp không tồn tại.");

  const [tatCa, holidayRows] = await Promise.all([
    db.classSession.findMany({
      where: { classId: s0.classId },
      select: {
        id: true,
        date: true,
        status: true,
        roomId: true,
        planId: true,
        lessonId: true,
        topic: true,
        lessonNotes: true,
        sessionCategoryId: true,
      },
    }),
    db.holiday.findMany({
      where: { OR: [{ centerId: null }, ...(lop.centerId ? [{ centerId: lop.centerId }] : [])] },
      select: { date: true, endDate: true },
    }),
  ]);

  const kh = keHoachLuiBai({
    buoi: tatCa.map((b) => ({
      id: b.id,
      date: b.date,
      huy: b.status === "CANCELLED",
      noiDung: {
        planId: b.planId,
        lessonId: b.lessonId,
        topic: b.topic,
        lessonNotes: b.lessonNotes,
        sessionCategoryId: b.sessionCategoryId,
      },
    })),
    buoiNghiId: s0.id,
  });

  // Ngày cho buổi mới ở cuối: né ngày nghỉ trung tâm + ngày có buổi huỷ (kể cả buổi vừa nghỉ).
  const ngayNghi = new Set<string>(expandHolidaySet(holidayRows));
  for (const b of tatCa) if (b.status === "CANCELLED") ngayNghi.add(vnYmd(b.date));
  ngayNghi.add(vnYmd(s0.date));
  const phases: SchedulePhase[] = lop.schedulePhases
    .map((p) => ({ effectiveFrom: p.effectiveFrom, effectiveTo: p.effectiveTo, slots: p.slots }))
    .filter((p) => p.slots.length > 0);
  const song = tatCa.filter((b) => b.status !== "CANCELLED");
  const [ngayMoi] = ngayHocMoi({
    lichCu: tatCa.map((b) => b.date),
    soNgay: 1,
    ngayNghi,
    thuHopLe: suyThuHopLe(lop.scheduleDays, song.map((b) => vnWeekday(b.date)), vnWeekday(s0.date)),
    phases,
  });
  if (!ngayMoi) throw new LoiNghiBuoi("Không tìm được ngày học mới ở cuối khoá trong 400 ngày tới.");
  const cuoiCu = song.reduce((a, b) => (b.date > a.date ? b : a), song[0]!);

  // Cờ sổ cái quyền học đọc NGOÀI giao dịch (cùng cách `cancelSession`).
  const soCai = vi ? await docSoCaiDiemDanh({ centerId: lop.centerId, actor: input.actor, now: new Date() }) : null;

  let thongBaoPhanCong: ThongBaoPhanCong[] = [];
  try {
    await db.$transaction(async (txRaw) => {
      const tx = txRaw as unknown as Prisma.TransactionClient;
      // T03: KHOÁ lớp trước khi đọc lại — hai buổi nghỉ khác nhau của cùng lớp tính cùng `ngayMoi` từ ảnh cũ, và (đo bằng
      // đọc mã, 07/10) mỗi lượt sinh một buổi mới ở cuối ⇒ hai buổi trùng ngày. Dưới khoá, lượt sau gặp `themBuoi` từ chối.
      await khoaLopBuoi(tx, s0.classId);
      // Cổng đứng TRƯỚC phép ghi đầu tiên (luật rollback): đọc lại khoá trong giao dịch.
      const hienTai = await tx.classSession.findUnique({ where: { id: s0.id }, select: { status: true } });
      if (hienTai?.status !== s0.status) throw new LoiNghiBuoi("Buổi vừa đổi trạng thái — tải lại trang.");
      const beVang = vi ? await kiemBuoiKhongAiDen(tx, s0.id) : [];

      await tx.classSession.update({
        where: { id: s0.id },
        data: {
          status: "CANCELLED",
          topic: `Lớp nghỉ — ${input.lyDo}`,
          planId: null,
          lessonId: null,
          lessonNotes: null,
          sessionCategoryId: null,
        },
      });
      // SR.QD.238 — buổi nghỉ ⇒ phân công của buổi bị huỷ theo (buổi nối cuối khoá được dựng phân công mặc định qua `themBuoi`).
      thongBaoPhanCong = await khiHuyBuoiTheoDon(tx, { sessionId: s0.id, actor: input.actor, lyDo: `Lớp nghỉ — ${input.lyDo}` });
      // Bài lùi sang buổi kế tiếp ⇒ bé không còn thiếu bài này: gỡ dòng cần bù còn treo. Bản ghi vắng giữ nguyên.
      const goCanBu: string[] = [];
      for (const studentId of beVang) {
        const id = await huyDongKhongCanBu(tx, { studentId, missedSessionId: s0.id });
        if (id) goCanBu.push(id);
      }
      if (beVang.length) {
        await tx.attendance.updateMany({ where: { sessionId: s0.id, makeupStatus: "NEEDS_MAKEUP" }, data: { makeupStatus: "NONE" } });
      }
      for (const d of kh.doiNoiDung) {
        await tx.classSession.update({ where: { id: d.id }, data: d.noiDung });
      }
      await themBuoi(
        tx,
        {
          classId: s0.classId,
          date: ngayMoi,
          status: "SCHEDULED",
          ...kh.noiDungBuoiMoi,
          roomId: cuoiCu.roomId,
          centerId: lop.centerId, // SCOPED_MODELS — quên là buổi vô hình với người cấp cơ sở
        },
        null, // buổi do hệ thống nối thêm ở cuối khoá — KHÔNG phải buổi chỉnh tay
      );
      // Bé lớp khác ghép vào lớp này học bù đi theo BÀI (31/12/2026).
      await doiBuoiGhepTheoBai(tx, s0.classId);
      const lopHienTai = await tx.class.findUnique({ where: { id: s0.classId }, select: { endDate: true } });
      if (lopHienTai?.endDate && vnYmd(ngayMoi) > vnYmd(lopHienTai.endDate)) {
        await tx.class.update({ where: { id: s0.classId }, data: { endDate: vnDateOnly(ngayMoi) } });
      }
      await logClassAudit({
        classId: s0.classId,
        action: "UPDATE",
        actorId: input.actor.id,
        actorName: input.actor.name,
        oldValues: { buoiNghi: { id: s0.id, date: vnYmd(s0.date), status: s0.status } },
        newValues: {
          luiBai: kh.doiNoiDung.map((d) => ({ id: d.id, topic: d.noiDung.topic })),
          buoiMoi: { date: vnYmd(ngayMoi), topic: kh.noiDungBuoiMoi.topic },
          ...(beVang.length ? { khongBeNaoDen: { hocVien: beVang, goCanBu } } : {}),
        },
        changedFields: ["sessions.status", "sessions.lesson", "endDate"],
        reason: `${input.lyDo} — lớp nghỉ, lùi bài một buổi`,
        tx,
      });
      await publishEvent(
        "class.session_changed",
        { classId: s0.classId, sessionId: s0.id, change: "CANCELLED", count: kh.doiNoiDung.length + 1 },
        { tx },
      );
      // CUỐI giao dịch — khoá quyền học đứng sau khoá lớp.
      if (soCai && beVang.length) {
        await dongBoSoCaiNeuBat(tx, { soCai, dau: beVang.map((studentId) => ({ studentId, sessionId: s0.id })) });
      }
    });
  } catch (err) {
    if (err instanceof LoiLichLop) {
      throw new LoiNghiBuoi(
        err.ma === "TRUNG_BUOI" ? "Lớp vừa có buổi mới trùng giờ với buổi sẽ nối thêm — tải lại trang rồi nghỉ lại." : err.message,
      );
    }
    const loi = dichLoiTrungBuoi(err);
    if (loi) throw new LoiNghiBuoi(loi.message);
    throw err;
  }

  await guiThongBaoPhanCong(thongBaoPhanCong, input.actor.id);
  return { doiNoiDung: kh.doiNoiDung.length, buoiMoiNgay: ngayMoi };
}
