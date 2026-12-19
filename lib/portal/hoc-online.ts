import "server-only";
import { notFound } from "next/navigation";
import type { PrismaClient } from "@prisma/client";
import { isElearningOnlineEnabled } from "@/lib/flags";
import { portalDb } from "@/lib/portal/db";
import { requireActiveStudent } from "@/lib/portal/session";
import { docChungNhanCuaHocVien } from "@/lib/elearning-online/chung-nhan";
import { docKetQuaCacLuot } from "@/lib/elearning-online/danh-gia-db";
import { docKhoaOnlineCuaHocVien, docMucLucKhoaCuaHocVien, ghiTienDoBai } from "@/lib/elearning-online/hoc-tap";
import { docNoiDungBaiChoHocVien } from "@/lib/elearning-online/noi-dung-hoc-vien";
import { ghiTienDoVideo, kyLinkXemVideo, moPhienXem } from "@/lib/elearning-online/phat-video";

/**
 * «HỌC ONLINE» CỦA CỔNG PHỤ HUYNH — CỬA DUY NHẤT từ trang/action portal vào lõi `lib/elearning-online`.
 *
 * Bất biến (đã có test `hoc-online.test.ts`):
 *  1. `parentUserId` và `studentId` chỉ đến từ PHIÊN (`requireActiveStudent`) — không hàm nào ở đây nhận chúng từ nơi gọi, nên trang/action không có cách đưa một `studentId`
 *     từ URL hay từ client vào lõi. Lõi vẫn TỰ kiểm sở hữu (`SAI_PHU_HUYNH`/`null` ⇒ nơi gọi trả 404).
 *  2. Cờ `ELEARNING_ONLINE_ENABLED` tắt ⇒ `notFound()` TRƯỚC khi đọc phiên hay chạm DB (layout không chạy lại khi điều hướng mềm, Server Action là endpoint riêng ⇒ mỗi nơi gọi hàm này).
 *  3. Mặc định `requireActiveStudent()` KHÔNG tham số = fail-closed: con đang ở chế độ học sinh bị đá về Cổng học sinh (HVC-01). Mở cho Cổng học sinh là quyết định riêng, chưa làm.
 *  4. Không gọi `can()`: PARENT là vai quan hệ, chưa có khoá quyền nào cho miền Online ở phía phụ huynh, và thêm khoá là đổi seed vai (cần Owner). Quyền ở đây = phiên PARENT + sở hữu con
 *     (cùng mẫu `bai-tap/actions.ts`), sở hữu do lõi kiểm trong từng hàm.
 */

/**
 * Hàm lõi nhận `PrismaClient`; `portalDb` là CHÍNH client đó cộng phần mở rộng `query` (tự AND điều kiện sở hữu khi ĐỌC bảng `Student`) — cùng API model. Ép kiểu ở MỘT chỗ này
 * (không có `tsc` ở máy dev để xác nhận kiểu mở rộng gán thẳng được; ép qua `unknown` luôn biên dịch). Không dùng `@/lib/db` trần trong portal (AUTH-01).
 */
const dungDb = (parentUserId: string, childIds: string[]): PrismaClient => portalDb({ parentUserId, childIds }) as unknown as PrismaClient;

export type HocOnline = Awaited<ReturnType<typeof vaoHocOnline>>;

/** Cổng cờ: dùng riêng ở layout (cờ tắt ⇒ cả nhánh `hoc-online` trả 404). */
export function chanKhiOnlineTat(): void {
  if (!isElearningOnlineEnabled()) notFound();
}

export async function vaoHocOnline() {
  chanKhiOnlineTat();
  const { ctx, studentId } = await requireActiveStudent();
  const { parentUserId } = ctx;
  const db = dungDb(
    parentUserId,
    ctx.children.map((c) => c.id),
  );
  const chu = { parentUserId, studentId };
  return {
    tenCon: ctx.activeStudent?.name ?? "",
    soCon: ctx.children.length,
    khoaCuaCon: () => docKhoaOnlineCuaHocVien(db, { ...chu, now: new Date() }),
    mucLuc: (courseId: string) => docMucLucKhoaCuaHocVien(db, { courseId, ...chu, now: new Date() }),
    noiDungBai: (courseId: string, lessonStableId: string) => docNoiDungBaiChoHocVien(db, { courseId, lessonStableId, ...chu, now: new Date() }),
    ghiTienDo: (i: { courseId: string; lessonStableId: string; percent?: number; daDoc?: boolean }) => ghiTienDoBai(db, { ...i, ...chu, now: new Date() }),
    /** Bài VIDEO: phiên xem ký (trần tiến độ theo thời gian thật) — trang bài truyền xuống trình phát. */
    moPhienXem: (courseId: string, lessonStableId: string) => moPhienXem(db, { courseId, lessonStableId, ...chu, now: new Date() }),
    /** Route phát: URL ký ngắn hạn của video (qua cổng truy cập). */
    linkXemVideo: (courseId: string, lessonStableId: string) => kyLinkXemVideo(db, { courseId, lessonStableId, ...chu, now: new Date() }),
    /** % xem video do trình duyệt báo, máy chủ kẹp theo phiên xem. */
    ghiTienDoVideo: (i: { courseId: string; lessonStableId: string; percent: number; phienXem: string }) => ghiTienDoVideo(db, { ...i, ...chu, now: new Date() }),
    ketQuaCacLuot: (courseId: string, lessonStableId: string) => docKetQuaCacLuot(db, { courseId, lessonStableId, ...chu, now: new Date() }),
    chungNhan: () => docChungNhanCuaHocVien(db, chu),
  };
}
