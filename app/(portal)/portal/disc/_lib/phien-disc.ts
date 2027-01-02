import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { docPhaiDoiMatKhau, duongDoiMatKhau } from "@/lib/auth/phai-doi-mat-khau";
import { isDiscEnabled } from "@/lib/flags";
import { DUONG_MAN_BE } from "@/lib/portal/khoa-be-duong";
import { docKhoaBe } from "@/lib/portal/khoa-be-may-chu";

/**
 * Cổng vào MỌI trang / route của `/portal/disc`. Thứ tự cố định:
 *   1. cờ `DISC_ENABLED` tắt ⇒ 404 (không phân biệt với "không có trang") — kiểm TRƯỚC khi chạm phiên/DB;
 *   2. chưa đăng nhập hoặc không phải PARENT ⇒ về /login (layout portal đã gác, đây là lớp thứ hai — luật 5);
 *   3. `userId` lấy từ PHIÊN, KHÔNG BAO GIỜ từ URL / form / query.
 * Không cần `assertCan`: cổng này dùng vai quan hệ PARENT đã có (không đẻ permission mới); quyền đọc là
 * QUYỀN SỞ HỮU (`claimedUserId = userId`) và nằm trong `lib/disc/portal-doc.ts`.
 */
export type PhienDisc = { ok: true; userId: string } | { ok: false; loai: "CO_TAT" | "CHUA_DANG_NHAP" | "PHAI_DOI_MAT_KHAU" | "DANG_KHOA_BE" };

/** `choBe`: CHỈ màn của bé và API của bé truyền `true`. Mặc định từ chối khi máy đang khoá chế độ trẻ em — lớp thứ hai sau `proxy.ts`. */
export async function docPhienDisc(opts?: { choBe?: boolean }): Promise<PhienDisc> {
  if (!isDiscEnabled()) return { ok: false, loai: "CO_TAT" };
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "PARENT") return { ok: false, loai: "CHUA_DANG_NHAP" };
  if (await docPhaiDoiMatKhau(session.user.id)) return { ok: false, loai: "PHAI_DOI_MAT_KHAU" }; // FA W5 — route/action rẽ nhánh «không phải CO_TAT» ⇒ 401/lỗi chung; trang ⇒ /doi-mat-khau
  if (!opts?.choBe && (await docKhoaBe(session.user.id))) return { ok: false, loai: "DANG_KHOA_BE" };
  return { ok: true, userId: session.user.id };
}

/** Dùng trong `page.tsx`: cờ tắt ⇒ `notFound()`, chưa đăng nhập ⇒ `/login`. */
export async function yeuCauPhienDisc(): Promise<{ userId: string }> {
  const p = await docPhienDisc();
  if (!p.ok) {
    if (p.loai === "CO_TAT") notFound();
    if (p.loai === "PHAI_DOI_MAT_KHAU") redirect(duongDoiMatKhau()); // FA W5: KHÔNG về /login (host portal đá /login+PARENT về / ⇒ vòng lặp)
    if (p.loai === "DANG_KHOA_BE") redirect(DUONG_MAN_BE);
    redirect("/login");
  }
  return { userId: p.userId };
}
