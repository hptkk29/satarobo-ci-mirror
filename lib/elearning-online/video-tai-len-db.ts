import type { PrismaClient } from "@prisma/client";
import { banNhapHopLe } from "./noi-dung";

/**
 * E-LEARNING ONLINE — bài nào được TẢI VIDEO lên (Owner 13/12/2026, luật ở `video-tai-len.ts`).
 * Cùng điều kiện với việc lưu nội dung bài (`suaBai`): bài tồn tại, thuộc bản NHÁP (bản đã phát hành là bất biến), và là bài VIDEO.
 * Mỗi bước của lượt tải gọi LẠI hàm này: bản nháp có thể đã được phát hành giữa chừng.
 */
export type KetQuaBaiTaiVideo =
  | { ok: true; courseId: string; lessonStableId: string }
  | { ok: false; ma: "BAI_KHONG_TON_TAI" | "BAI_KHONG_PHAI_VIDEO" | "BAN_KHONG_TON_TAI" | "BAN_KHONG_PHAI_NHAP"; thongBao: string };

export async function baiNhapDeTaiVideo(db: PrismaClient, lessonId: string): Promise<KetQuaBaiTaiVideo> {
  const b = await db.onlLesson.findUnique({ where: { id: lessonId }, select: { versionId: true, kind: true, stableId: true } });
  if (!b) return { ok: false, ma: "BAI_KHONG_TON_TAI", thongBao: "Bài không tồn tại" };
  if (b.kind !== "VIDEO") return { ok: false, ma: "BAI_KHONG_PHAI_VIDEO", thongBao: "Chỉ bài loại Video mới tải video lên" };
  const h = await banNhapHopLe(db, b.versionId);
  if (!h.ok) return { ok: false, ma: h.ma as "BAN_KHONG_TON_TAI" | "BAN_KHONG_PHAI_NHAP", thongBao: h.thongBao };
  return { ok: true, courseId: h.courseId, lessonStableId: b.stableId };
}

/**
 * Khoá video này còn được bài Online NÀO (bản nào cũng tính — nháp, đang phát hành, cũ) trỏ tới không. Có ⇒ KHÔNG được xoá đối tượng.
 * Vì `stableId` giữ nguyên qua các bản, bài nháp chung vùng khoá với bài đang phát hành: `khoaThuocBai` cho qua cả `mediaRef` đang chạy,
 * nên bước xác minh/hoàn tất chỉ được xoá tệp KHÔNG ai dùng (tệp vừa tải, chưa lưu vào bài).
 */
export async function khoaDangDuocDung(db: PrismaClient, khoa: string): Promise<boolean> {
  const n = await db.onlLesson.count({ where: { contentJson: { path: ["mediaRef"], equals: khoa } } });
  return n > 0;
}
