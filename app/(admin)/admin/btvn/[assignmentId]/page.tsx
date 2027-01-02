import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { checkPermission } from "@/lib/auth/check-permission";
import { scopedDb } from "@/lib/db-scope";
import { formatDateOrDash } from "@/lib/format/date";
import { PhanTrangBang } from "@/components/ui/phan-trang-bang";
import type { TrangThaiNop } from "@/lib/lms/btvn-theo-doi";
import { parseClassListFilters, toClassListQuery } from "@/lib/classes/list-filter";
import { loadChiTietBai } from "../_data";
import { giaoVienBiEp } from "../_quyen";

export const dynamic = "force-dynamic";

const TRANG_THAI: Record<TrangThaiNop, { label: string; color: string }> = {
  NOT_SUBMITTED: { label: "Chưa nộp", color: "bg-muted text-foreground" },
  SUBMITTED: { label: "Đã nộp · chờ chấm", color: "bg-state-info-soft text-state-info-ink" },
  LATE: { label: "Nộp muộn · chờ chấm", color: "bg-state-warning-soft text-state-warning-ink" },
  GRADED: { label: "Đã chấm", color: "bg-state-success-soft text-state-success-ink" },
};

const TH = "px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground";

function gio(d: Date | null) {
  return d
    ? new Date(d).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Ho_Chi_Minh",
      })
    : "—";
}

export default async function ChiTietBtvnPage({
  params,
  searchParams,
}: {
  params: Promise<{ assignmentId: string }>;
  /** Bộ lọc lớp của màn trước — chỉ để nút quay lại giữ nguyên lọc. */
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await checkPermission("assignments:grade"))) redirect("/dashboard?error=unauthorized");

  const { assignmentId } = await params;
  const actor = await resolveActor(session.user.id);
  const data = await loadChiTietBai(scopedDb(actor), actor, assignmentId, await giaoVienBiEp(session.user.id));
  if (!data) notFound();

  const { bai, dong, tongHop: t } = data;
  const loc = toClassListQuery(parseClassListFilters(await searchParams));
  return (
    <div>
      <Link
        href={`/btvn?classId=${bai.classId}${loc ? `&${loc}` : ""}`}
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" />
        Về lớp {bai.className}
      </Link>

      <h1 className="text-2xl font-bold text-foreground">{bai.title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {bai.buoiNhan ? `${bai.buoiNhan} · ` : "Không gắn buổi · "}
        Hạn nộp {formatDateOrDash(bai.dueAt)} · thang {bai.totalPoints} điểm
      </p>

      <div className="my-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Đã nộp", `${t.daNop}/${t.tong}`],
          ["Chưa nộp", String(t.chuaNop)],
          ["Nộp muộn", String(t.nopTre)],
          ["Chờ chấm", String(t.choCham)],
          ["Điểm TB", t.diemTB != null ? `${t.diemTB}/${bai.totalPoints}` : "—"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-border bg-card p-3">
            <div className="text-xs text-muted-foreground">{k}</div>
            <div className="text-lg font-bold tabular-nums text-foreground">{v}</div>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <PhanTrangBang cuonNgang>
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted">
              <tr>
                <th className={TH}>Học viên</th>
                <th className={TH}>Trạng thái</th>
                <th className={TH}>Nộp lúc</th>
                <th className={`${TH} text-right`}>Điểm</th>
                <th className={TH}>Nhận xét</th>
                <th className={TH}>Người chấm</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {dong.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Lớp chưa có học viên.
                  </td>
                </tr>
              )}
              {dong.map((d) => {
                const tt = TRANG_THAI[d.status];
                return (
                  <tr key={d.studentId} className="hover:bg-muted/60">
                    <td className="px-3 py-3">
                      <div className="text-sm font-medium text-foreground">{d.name}</div>
                      {d.studentCode && <div className="text-xs tabular-nums text-muted-foreground">{d.studentCode}</div>}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${tt.color}`}>{tt.label}</span>
                    </td>
                    <td className="px-3 py-3 text-sm tabular-nums text-muted-foreground">{gio(d.submittedAt)}</td>
                    <td className="px-3 py-3 text-right text-sm font-semibold tabular-nums text-foreground">
                      {d.status === "GRADED" && d.score != null ? `${d.score}/${bai.totalPoints}` : "—"}
                    </td>
                    <td className="max-w-xs px-3 py-3 text-sm text-muted-foreground">
                      <span className="line-clamp-2">{d.feedback ?? "—"}</span>
                    </td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">
                      {d.gradedByName ? `${d.gradedByName} · ${gio(d.gradedAt)}` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </PhanTrangBang>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Màn này chỉ để theo dõi. Việc chấm điểm do giáo viên của lớp thực hiện.
      </p>
    </div>
  );
}
