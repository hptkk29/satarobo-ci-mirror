import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkPermission } from "@/lib/auth/check-permission";
import { scopedDb } from "@/lib/db-scope";
import { formatDateOrDash } from "@/lib/format/date";
import { PhanTrangBang } from "@/components/ui/phan-trang-bang";
import { getAssignableTeachers } from "@/lib/teachers/assignable";
import { getCenterOptions } from "@/lib/org/center-options";
import { parseClassListFilters, toClassListQuery } from "@/lib/classes/list-filter";
import { ClassFilters } from "../classes/_components/class-filters";
import { loadLopTheoBoLoc, loadTheoDoiLop, type BaiCuaBuoi, type DongBuoi } from "./_data";

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const TH = "px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground";

function NhanGiao({ b }: { b: DongBuoi }) {
  if (b.giao === "da-giao")
    return <span className="rounded-full bg-state-success-soft px-2.5 py-0.5 text-xs font-semibold text-state-success-ink">Đã giao</span>;
  if (b.giao === "dang-soan")
    return <span className="rounded-full bg-state-warning-soft px-2.5 py-0.5 text-xs font-semibold text-state-warning-ink">Đang soạn (HV chưa thấy)</span>;
  if (b.status === "CANCELLED") return <span className="text-xs text-muted-foreground">Buổi huỷ</span>;
  if (b.status === "SCHEDULED") return <span className="text-xs text-muted-foreground">Chưa tới buổi</span>;
  return <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">Chưa giao BTVN</span>;
}

function TienDo({ b }: { b: BaiCuaBuoi }) {
  const t = b.tongHop;
  return (
    <div className="text-xs tabular-nums">
      <span className="font-semibold text-foreground">
        Nộp {t.daNop}/{t.tong}
      </span>
      <span className="text-muted-foreground"> · chấm {t.daCham}/{t.daNop}</span>
      {t.choCham > 0 && <span className="ml-1 text-state-warning-ink">({t.choCham} chờ chấm)</span>}
      {t.diemTB != null && (
        <span className="ml-1 text-muted-foreground">
          · TB {t.diemTB}/{b.totalPoints}
        </span>
      )}
    </div>
  );
}

function XemDiem({ id, loc }: { id: string; loc: string }) {
  return (
    <Link
      href={loc ? `/btvn/${id}?${loc}` : `/btvn/${id}`}
      className="inline-flex items-center rounded-md border border-primary-soft px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary-soft"
    >
      Điểm từng bạn
    </Link>
  );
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
  const filterQuery = toClassListQuery(filters);

  // Như màn Lớp học: người chỉ có `classes:view-own` thì danh sách ép về lớp của chính họ.
  const [hasViewAll, hasViewOwn] = await Promise.all([
    checkPermission("classes:view-all"),
    checkPermission("classes:view-own"),
  ]);
  const viewOwnOnly = !hasViewAll && hasViewOwn;

  const [{ lops, statusCounts }, data, centers, courses, teachers] = await Promise.all([
    loadLopTheoBoLoc(sdb, filters, viewOwnOnly ? session.user.id : null),
    classId ? loadTheoDoiLop(sdb, classId) : Promise.resolve(null),
    getCenterOptions(actor),
    sdb.course.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getAssignableTeachers({}),
  ]);
  // Mở thẳng bằng link một lớp không khớp bộ lọc: vẫn bày lớp đó, kẻo ô chọn nói khác bảng dưới.
  const luaChon = data && !lops.some((c) => c.id === data.lop.id) ? [data.lop, ...lops] : lops;

  return (
    <div>
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <NotebookPen className="h-6 w-6 text-primary" />
          Theo dõi bài tập về nhà
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Lọc rồi chọn lớp để xem từng buổi có giao BTVN không, bài nộp và chấm điểm tới đâu, điểm từng bạn.
        </p>
      </div>

      <ClassFilters
        initial={filters}
        statusCounts={statusCounts}
        showTeacher={!viewOwnOnly}
        storageKey="satarobo:btvn:loc"
        centers={centers.map((c) => ({ value: c.id, label: c.name }))}
        courses={courses.map((c) => ({ value: c.id, label: c.name }))}
        teachers={teachers.map((t) => ({ value: t.id, label: t.name ?? "(chưa đặt tên)" }))}
      />

      {/* key: đổi bộ lọc thì ô chọn (uncontrolled) phải dựng lại theo danh sách mới. */}
      <form key={`${filterQuery}|${classId ?? ""}`} method="GET" className="mb-6 flex flex-wrap items-center gap-3">
        {[...new URLSearchParams(filterQuery)].map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <select
          name="classId"
          aria-label="Chọn lớp"
          defaultValue={classId ?? ""}
          className="min-w-64 max-w-full rounded-lg border border-border py-2 pl-3 pr-9 text-sm focus:border-primary focus:outline-none"
        >
          <option value="">{lops.length > 0 ? `— Chọn lớp (${lops.length}) —` : "— Không có lớp nào khớp bộ lọc —"}</option>
          {luaChon.map((c) => (
            <option key={c.id} value={c.id}>
              {c.classCode ? `${c.classCode} · ` : ""}
              {c.name}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
          Xem
        </button>
      </form>

      {classId && !data && (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Không tìm thấy lớp này trong phạm vi cơ sở của bạn.
        </p>
      )}

      {data && (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            Lớp <span className="font-semibold text-foreground">{data.lop.name}</span> · {data.lop.soHv} học viên
          </p>
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <PhanTrangBang cuonNgang>
              <table className="min-w-full divide-y divide-border">
                <thead className="bg-muted">
                  <tr>
                    <th className={TH}>Buổi</th>
                    <th className={TH}>Ngày</th>
                    <th className={TH}>Giao BTVN?</th>
                    <th className={TH}>Bài tập</th>
                    <th className={TH}>Nộp / Chấm</th>
                    <th className={`${TH} text-right`}>Điểm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.buoi.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                        Lớp chưa có buổi học nào.
                      </td>
                    </tr>
                  )}
                  {data.buoi.map((b) => {
                    const ds = b.bai.length > 0 ? b.bai : [null];
                    return ds.map((bai, i) => (
                      <tr key={`${b.sessionId}:${bai?.id ?? "none"}`} className="hover:bg-muted/60">
                        <td className="px-3 py-3 text-sm font-medium text-foreground">{i === 0 ? b.nhan : ""}</td>
                        <td className="px-3 py-3 text-sm tabular-nums text-muted-foreground">
                          {i === 0 ? formatDateOrDash(b.date) : ""}
                        </td>
                        <td className="px-3 py-3">{i === 0 ? <NhanGiao b={b} /> : null}</td>
                        <td className="px-3 py-3 text-sm text-foreground">{bai?.title ?? "—"}</td>
                        <td className="px-3 py-3">{bai && bai.status !== "DRAFT" ? <TienDo b={bai} /> : null}</td>
                        <td className="px-3 py-3 text-right">{bai && bai.status !== "DRAFT" ? <XemDiem id={bai.id} loc={filterQuery} /> : null}</td>
                      </tr>
                    ));
                  })}
                </tbody>
              </table>
            </PhanTrangBang>
          </div>

          {data.baiKhongGanBuoi.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2 text-sm font-semibold text-foreground">BTVN giao cho lớp, không gắn buổi nào</h2>
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {data.baiKhongGanBuoi.map((bai) => (
                  <li key={bai.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <div className="text-sm font-medium text-foreground">{bai.title}</div>
                      {bai.status !== "DRAFT" ? <TienDo b={bai} /> : <span className="text-xs text-muted-foreground">Đang soạn</span>}
                    </div>
                    {bai.status !== "DRAFT" && <XemDiem id={bai.id} loc={filterQuery} />}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
