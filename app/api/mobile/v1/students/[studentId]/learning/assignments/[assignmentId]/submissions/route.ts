import { fail } from "@/lib/api/response";
import { chayTheoHocVien, chayTheoHocVienCoThan, traThanhCong } from "@/lib/mobile-api/cong";
import { nopBaiTap, nopBaiTapSchema, trangThaiBaiNop, trangThaiBaiNopQuerySchema } from "@/lib/mobile-api/dich-vu/hoc-tap-nop";

export const dynamic = "force-dynamic";

/**
 * POST /api/mobile/v1/students/:studentId/learning/assignments/:assignmentId/submissions { khoaGuiLai, vanBan?, tepIds?, baseRevision? } → { trangThaiNop, nopLuc, trungLap, phienBan, revision, laBanHienTai }.
 * Nộp / nộp lại bài tập (văn bản). Idempotent theo `khoaGuiLai` (cùng khoá + nội dung khác ⇒ 409 IDEMPOTENCY_CONFLICT); đè bản đang lưu phải kèm `baseRevision` (409 BASE_REVISION_REQUIRED / REVISION_CONFLICT); ghi lịch sử phiên bản; cửa nộp do MÁY CHỦ (422 DA_DONG); đã chấm ⇒ 409 DA_CHAM; tệp/video ⇒ 422 TEP_CHUA_HO_TRO.
 * Cờ `PORTAL_BAI_TAP_BAI_THI_ENABLED` TẮT ⇒ 404 phong bì. Cổng C. Phiên chế độ học sinh nộp được bài của CHÍNH mình.
 */
export async function POST(req: Request, ctx: { params: Promise<{ studentId: string; assignmentId: string }> }) {
  const { studentId, assignmentId } = await ctx.params;
  return chayTheoHocVienCoThan(req, studentId, nopBaiTapSchema, async (hs, nguoi, c, thanDl) => traThanhCong(await nopBaiTap(hs, assignmentId, nguoi.userId, thanDl, c.now)));
}

/** GET …/submissions[?khoaGuiLai=] — BẢN ĐANG LƯU + khoá đã được ghi nhận chưa; app gọi sau timeout TRƯỚC khi gửi lại. Cùng quyền với POST, chỉ đọc. */
export async function GET(req: Request, ctx: { params: Promise<{ studentId: string; assignmentId: string }> }) {
  const { studentId, assignmentId } = await ctx.params;
  const loc = trangThaiBaiNopQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  return chayTheoHocVien(req, studentId, async (hs) => {
    if (!loc.success) {
      const dau = loc.error.issues[0];
      return fail("VALIDATION", dau?.message || "Tham số không hợp lệ.", { status: 400, field: dau?.path.join(".") || undefined, headers: { "Cache-Control": "no-store" } });
    }
    return traThanhCong(await trangThaiBaiNop(hs, assignmentId, loc.data.khoaGuiLai));
  });
}
