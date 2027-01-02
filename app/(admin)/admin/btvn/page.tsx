import Link from "next/link";
import { ChevronLeft, NotebookPen } from "lucide-react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkPermission } from "@/lib/auth/check-permission";
import { scopedDb } from "@/lib/db-scope";
import { getAssignableTeachers } from "@/lib/teachers/assignable";
import { getCenterOptions } from "@/lib/org/center-options";
import { parseClassListFilters, toClassListQuery } from "@/lib/classes/list-filter";
import { ClassFilters } from "../classes/_components/class-filters";
import { BangLop } from "./_components/bang-lop";
import { ChiTietLop } from "./_components/chi-tiet-lop";
import { loadLopTheoBoLoc, loadTheoDoiLop } from "./_data";
import { giaoVienBiEp } from "./_quyen";

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function TheoDoiBtvnPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  // QLCS không có `assignments:view` (trang Bài tập) nhưng có `assignments:grade` — dùng
  // quyền sẵn có để khỏi phải chạy lại seed vai trên prod. Màn này CHỈ ĐỌC.
  if (!(await checkPermission("assignments:grade"))) redirect("/dashboard?error=unauthorized");

  const actor = await resolveActor(session.user.id);
  const sdb = scopedDb(actor);
  const sp = await searchParams;
  const classId = (Array.isArray(sp.classId) ? sp.classId[0] : sp.classId)?.trim() || undefined;
  const filters = parseClassListFilters(sp);
  const loc = toClassListQuery(filters);
  const epGv = await giaoVienBiEp(session.user.id);
  const now = new Date();

  if (classId) {
    const data = await loadTheoDoiLop(sdb, classId, epGv, now);
    return (
      <div>
        <Link
          href={loc ? `/btvn?${loc}` : "/btvn"}
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
          Về danh sách lớp
        </Link>
        {data ? (
          <ChiTietLop data={data} loc={loc} now={now} />
        ) : (
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            Không tìm thấy lớp này trong phạm vi bạn được xem.
          </p>
        )}
      </div>
    );
  }

  const [{ lops, statusCounts }, centers, courses, teachers] = await Promise.all([
    loadLopTheoBoLoc(sdb, filters, epGv, now),
    getCenterOptions(actor),
    sdb.course.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getAssignableTeachers({}),
  ]);

  return (
    <div>
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <NotebookPen className="h-6 w-6 text-primary" />
          Theo dõi bài tập về nhà
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Lớp nào đã giao bài, học viên nộp và giáo viên chấm tới đâu. Bấm vào một lớp để xem từng buổi và điểm từng bạn.
        </p>
      </div>

      <ClassFilters
        initial={filters}
        statusCounts={statusCounts}
        showTeacher={!epGv}
        storageKey="satarobo:btvn:loc"
        centers={centers.map((c) => ({ value: c.id, label: c.name }))}
        courses={courses.map((c) => ({ value: c.id, label: c.name }))}
        teachers={teachers.map((t) => ({ value: t.id, label: t.name ?? "(chưa đặt tên)" }))}
      />

      <BangLop lops={lops} loc={loc} />
    </div>
  );
}
