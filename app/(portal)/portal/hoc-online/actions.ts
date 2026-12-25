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
 * Tiến độ VIDEO có đường riêng `ghiTienDoVideoAction` (dưới): % do trình duyệt báo nhưng máy chủ kẹp theo phiên xem (Owner 13/12/2026) — không nhận % tự khai trần.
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

/**
 * Tiến độ bài VIDEO (Owner 13/12/2026: «trình duyệt báo + máy chủ chặn trần thời gian»). Trình duyệt báo % vị trí xa nhất đã PHÁT tới, kèm phiên xem ký do trang
 * cấp; máy chủ kẹp % theo thời gian thật đã trôi kể từ lúc mở trang (lõi `ghiTienDoVideo`) rồi mới ghi. Cùng thứ tự cổng với nút «Đã đọc xong».
 * KHÔNG `revalidatePath`: làm mới trang giữa lúc xem sẽ gỡ trình phát khi khoá bật «không cho xem lại bài đã qua» — trình phát tự làm mới khi video kết thúc.
 */
const videoInput = z
  .object({ courseId: id, lessonStableId: id, percent: z.number().int().min(0).max(100), phienXem: z.string().min(20).max(2000) })
  .strict();

type KetQuaTienDoVideo =
  | { ok: true; daXong: boolean; vuaHoanThanhBai: boolean; phanTramDaGhi: number }
  | { ok: false; loai: "chan" | "loi-he-thong" | "khong-hop-le" | "phien-cu"; thongBao: string };

export async function ghiTienDoVideoAction(input: unknown): Promise<KetQuaTienDoVideo> {
  chanKhiOnlineTat();
  await requireActiveStudent();
  const hv = await vaoHocOnline();
  const p = videoInput.safeParse(input);
  if (!p.success) return { ok: false, loai: "khong-hop-le", thongBao: "Yêu cầu không hợp lệ." };
  const r = await hv.ghiTienDoVideo(p.data);
  if (!r.ok) {
    if (r.ma === "PHIEN_XEM_KHONG_HOP_LE") return { ok: false, loai: "phien-cu", thongBao: "Phiên xem đã cũ. Ba mẹ tải lại trang để tiếp tục ghi tiến độ." };
    const x = xuLyMaLoi(r.ma);
    if (x.loai === "khong-thay") notFound();
    return { ok: false, loai: x.loai, thongBao: x.thongBao };
  }
  return { ok: true, daXong: r.trangThai === "COMPLETED", vuaHoanThanhBai: r.vuaHoanThanhBai, phanTramDaGhi: r.percent };
}
