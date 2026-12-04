import { chayTheoHocVien, traThanhCong } from "@/lib/mobile-api/cong";
import { lienKetTaiLieuBaiTap } from "@/lib/mobile-api/dich-vu/tai-lieu-bai-tap";

export const dynamic = "force-dynamic";

/** GET /api/mobile/v1/students/:studentId/learning/assignments/:assignmentId/files/:fileId/link — URL KÝ 300 giây tới MỘT tài liệu của bài tập + danh sách origin app được phép tải. Cổng C; học sinh mở được tài liệu của CHÍNH MÌNH. Liên kết ngoài ⇒ 409 (không trả địa chỉ). */
export async function GET(req: Request, ctx: { params: Promise<{ studentId: string; assignmentId: string; fileId: string }> }) {
  const { studentId, assignmentId, fileId } = await ctx.params;
  return chayTheoHocVien(req, studentId, async (hs, nguoi) => traThanhCong(await lienKetTaiLieuBaiTap(hs, nguoi, assignmentId, fileId)));
}
