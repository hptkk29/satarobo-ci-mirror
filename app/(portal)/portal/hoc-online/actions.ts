"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { z } from "zod";
import { chanKhiOnlineTat, vaoHocOnline } from "@/lib/portal/hoc-online";
import { requireActiveStudent } from "@/lib/portal/session";
import { xuLyMaLoi } from "@/lib/portal/hoc-online-thuan";

/**
 * W8-2 — ghi tiến độ bài ĐỌC của con đang chọn (nút «Đã đọc xong»).
 *
 * Cổng (theo thứ tự): cờ ELEARNING_ONLINE_ENABLED ⇒ 404 → `requireActiveStudent()` (phiên PARENT, con đang chọn, chế độ học sinh bị đá về cổng học sinh) → Zod `.strict()`
 * → hàm lõi `ghiTienDoBai` (sở hữu + quyền + hạn + bài mở + thứ tự — một cổng). `studentId`/`parentUserId` KHÔNG nằm trong đầu vào: lấy từ phiên.
 *
 * KHÔNG có đường ghi tiến độ VIDEO ở đây: chưa có lớp phát video Online (BLOCKED), nên không có % «đã xem» thật để báo — không cho client tự khai.
 * Không `can()`: xem ghi chú ở `lib/portal/hoc-online.ts` (PARENT là vai quan hệ; thêm khoá quyền là đổi seed ⇒ Owner).
 */

const id = z.string().trim().min(1).max(100);
const daDocInput = z.object({ courseId: id, lessonStableId: id }).strict();

type KetQuaDanhDauDaDoc =
  | { ok: true; phanTramKhoa: number; vuaHoanThanhKhoa: boolean }
  | { ok: false; loai: "chan" | "loi-he-thong" | "khong-hop-le"; thongBao: string };

export async function danhDauDaDocAction(input: unknown): Promise<KetQuaDanhDauDaDoc> {
  chanKhiOnlineTat(); // cờ tắt ⇒ 404 TRƯỚC khi đọc phiên
  await requireActiveStudent(); // cổng phiên ngay đầu action (lưới FA-W5-GATE đòi lời gọi cổng nằm TRONG tệp "use server"); `getPortalContext` có cache() nên lần gọi lại trong `vaoHocOnline` không tốn thêm truy vấn
  const hv = await vaoHocOnline();
  const p = daDocInput.safeParse(input);
  if (!p.success) return { ok: false, loai: "khong-hop-le", thongBao: "Yêu cầu không hợp lệ." };
  const r = await hv.ghiTienDo({ courseId: p.data.courseId, lessonStableId: p.data.lessonStableId, daDoc: true });
  if (!r.ok) {
    const x = xuLyMaLoi(r.ma);
    if (x.loai === "khong-thay") notFound(); // sai phụ huynh / bài không có / bài đã ẩn — không phân biệt
    return { ok: false, loai: x.loai, thongBao: x.thongBao };
  }
  revalidatePath("/portal/hoc-online", "layout");
  return { ok: true, phanTramKhoa: r.tienDo.phanTram, vuaHoanThanhKhoa: r.vuaHoanThanhKhoa };
}
