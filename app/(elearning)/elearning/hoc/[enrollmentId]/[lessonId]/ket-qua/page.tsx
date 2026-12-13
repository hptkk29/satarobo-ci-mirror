import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { napKetQuaThi } from "@/lib/elearning/exam-result-view";
import { KetQuaBaiThi } from "../../../_components/ket-qua-bai-thi";
import { EmptyState } from "@/components/admin/ui/states";

/**
 * XEM LẠI BÀI KIỂM TRA — kết quả lượt ĐÃ NỘP gần nhất của CHÍNH người thi.
 *
 * ⚠️ Đáp án đúng / lời giải / cờ đúng-sai chỉ có trong dữ liệu KHI chính sách của đề cho xem (`exam-result-view.ts` quyết ở tầng dữ liệu);
 * trang này chỉ vẽ cái được trả về, không tự ẩn/hiện. Lượt đang làm hoặc của người khác ⇒ cùng câu "không mở được".
 */
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Kết quả bài kiểm tra | Sata Robo",
  robots: { index: false, follow: false },
};

export default async function KetQuaPage({ params }: { params: Promise<{ enrollmentId: string; lessonId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return <main className="mx-auto max-w-lg px-6 py-16 text-center text-sm">Đăng nhập rồi mở lại trang này.</main>;
  }
  const { enrollmentId, lessonId } = await params;
  const actor = await resolveActor(session.user.id);
  const db = scopedDb(actor);
  // Lượt học phải là CỦA người này và chưa thu hồi (cùng cổng với trang bài).
  const gd = await db.trnEnrollment.findFirst({
    where: { id: enrollmentId, userId: session.user.id, status: { not: "REVOKED" } },
    select: { id: true },
  });
  const kq = gd ? await napKetQuaThi(db, { enrollmentId, lessonId, userId: session.user.id }) : null;

  if (!kq) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
        <EmptyState
          title="Chưa có kết quả để xem"
          description="Bạn chưa nộp lượt nào của bài kiểm tra này, hoặc đường dẫn không đúng."
          action={
            <Link
              href={`/elearning/hoc/${enrollmentId}`}
              className="inline-flex min-h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              Về đề cương khoá
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6">
      <nav aria-label="Vị trí" className="text-sm">
        <Link
          href={`/elearning/hoc/${enrollmentId}/${lessonId}`}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-md text-primary-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Bài kiểm tra
        </Link>
      </nav>

      <KetQuaBaiThi kq={kq} />
    </main>
  );
}
