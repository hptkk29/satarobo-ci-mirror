import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { formatDateVN } from "@/lib/format/date";
import { NEWS_STATUSES, type NewsStatusValue } from "@/lib/news/state-machine";
import { PhanTrangBang } from "@/components/ui/phan-trang-bang";
import { NutQuyTrinh } from "./_components/nut-quy-trinh";
import { layQuyenTinTuc } from "./_components/quyen";
import { HuyHieuTrangThai, NHAN_TRANG_THAI } from "./_components/trang-thai";

export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<{ tt?: string }>;
}

export default async function NewsAdminPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const q = await layQuyenTinTuc();
  if (!q.view) redirect("/dashboard?error=unauthorized");
  // News là nội dung global (∉ SCOPED_MODELS) → sdb pass-through.
  const sdb = scopedDb(await resolveActor(session.user.id));

  const { tt } = await searchParams;
  const loc = (NEWS_STATUSES as readonly string[]).includes(tt ?? "") ? (tt as NewsStatusValue) : null;

  const [news, dem] = await Promise.all([
    sdb.news.findMany({
      // "Tất cả" ẩn bài đã xoá mềm; tab Lưu trữ hiện cả bài đã xoá (có nhãn).
      where: loc ? { status: loc } : { deletedAt: null },
      orderBy: [{ updatedAt: "desc" }],
      take: 200,
      select: {
        id: true, slug: true, title: true, category: true, status: true, isFeatured: true,
        publishedAt: true, currentVersion: true, deletedAt: true, createdById: true, nguonTao: true,
      },
    }),
    sdb.news.groupBy({ by: ["status"], where: { deletedAt: null }, _count: { _all: true } }),
  ]);
  const soTheo = new Map(dem.map((d) => [d.status as NewsStatusValue, d._count._all]));
  const tong = [...soTheo.values()].reduce((a, b) => a + b, 0);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-foreground">Tin Tức</h1>
          <p className="mt-1 text-muted-foreground">
            Quy trình nháp → duyệt → đăng · {tong} bài
            {(soTheo.get("IN_REVIEW") ?? 0) > 0 && (
              <>
                {" · "}
                <Link href="/news/duyet" className="font-bold text-primary hover:underline">
                  {soTheo.get("IN_REVIEW")} bài chờ duyệt
                </Link>
              </>
            )}
          </p>
        </div>
        {q.agentsManage && (
          <Link href="/news/agent" className="mr-2 inline-flex items-center rounded-xl border border-border px-4 py-2 font-bold text-foreground hover:bg-muted">
            Agent đăng tin
          </Link>
        )}
        {q.create && (
          <Link href="/news/new" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 font-bold text-white shadow-md hover:bg-primary-dark">
            <Plus className="h-5 w-5" />
            Thêm bài viết
          </Link>
        )}
      </div>

      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href="/news" className={`rounded-full border px-3 py-1 ${!loc ? "border-primary bg-primary-soft font-bold text-primary" : "border-border"}`}>
          Tất cả ({tong})
        </Link>
        {NEWS_STATUSES.map((s) => (
          <Link key={s} href={`/news?tt=${s}`} className={`rounded-full border px-3 py-1 ${loc === s ? "border-primary bg-primary-soft font-bold text-primary" : "border-border"}`}>
            {NHAN_TRANG_THAI[s]} ({soTheo.get(s) ?? 0})
          </Link>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <PhanTrangBang cuonNgang>
          <table className="w-full">
            <thead className="border-b border-border bg-muted text-left">
              <tr>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-foreground">Tiêu đề</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-foreground">Danh mục</th>
                <th className="p-4 text-center text-xs font-bold uppercase tracking-wider text-foreground">Trạng thái</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-foreground">Ngày đăng</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-foreground">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {news.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-muted-foreground">
                    Không có bài viết nào ở mục này.
                  </td>
                </tr>
              ) : (
                news.map((n) => {
                  const status = n.status as NewsStatusValue;
                  return (
                    <tr key={n.id} className="border-b border-border align-top hover:bg-muted">
                      <td className="p-4">
                        <Link href={`/news/${n.id}/edit`} className="font-bold text-foreground hover:underline">
                          {n.title}
                        </Link>
                        <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                          /tin-tuc/{n.slug}
                          {n.nguonTao === "AGENT_CEO"
                            ? " · do Agent-CEO soạn (SQL)"
                            : n.createdById?.startsWith("agent:") ? " · do agent soạn" : ""}
                        </div>
                      </td>
                      <td className="p-4 text-sm">{n.category ?? "—"}</td>
                      <td className="p-4 text-center">
                        <HuyHieuTrangThai status={status} daXoa={n.deletedAt !== null} />
                        {n.isFeatured && <span className="ml-1 text-xs font-bold text-state-warning-ink">★</span>}
                      </td>
                      <td className="p-4 text-sm text-muted-foreground">{n.publishedAt ? formatDateVN(n.publishedAt) : "—"}</td>
                      <td className="p-4">
                        <NutQuyTrinh id={n.id} status={status} version={n.currentVersion} quyen={q} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </PhanTrangBang>
      </div>
    </div>
  );
}
