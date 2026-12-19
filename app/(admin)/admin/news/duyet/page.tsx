import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { formatDateVN } from "@/lib/format/date";
import type { NewsStatusValue } from "@/lib/news/state-machine";
import { NutQuyTrinh } from "../_components/nut-quy-trinh";
import { layQuyenTinTuc } from "../_components/quyen";
import { HuyHieuTrangThai } from "../_components/trang-thai";

export const dynamic = "force-dynamic";

/** Hàng duyệt: bài CHỜ DUYỆT (cũ nhất trước) và bài ĐÃ DUYỆT chờ đăng. Cổng: `news:approve` hoặc `news:publish`. */
export default async function HangDuyetPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const q = await layQuyenTinTuc();
  if (!q.approve && !q.publish) redirect("/dashboard?error=unauthorized");
  const sdb = scopedDb(await resolveActor(session.user.id));

  const bai = await sdb.news.findMany({
    where: { status: { in: ["IN_REVIEW", "APPROVED"] }, deletedAt: null },
    orderBy: [{ updatedAt: "asc" }],
    take: 100,
    select: { id: true, title: true, excerpt: true, status: true, currentVersion: true, updatedAt: true, createdById: true, category: true },
  });
  const choDuyet = bai.filter((b) => b.status === "IN_REVIEW");
  const choDang = bai.filter((b) => b.status === "APPROVED");

  const Muc = ({ tieuDe, ds }: { tieuDe: string; ds: typeof bai }) => (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-foreground">
        {tieuDe} ({ds.length})
      </h2>
      {ds.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">Không có bài nào.</p>
      ) : (
        ds.map((b) => (
          <article key={b.id} className="space-y-2 rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link href={`/news/${b.id}/edit`} className="font-bold text-foreground hover:underline">
                {b.title}
              </Link>
              <HuyHieuTrangThai status={b.status as NewsStatusValue} />
            </div>
            <p className="text-sm text-muted-foreground">{b.excerpt}</p>
            <p className="text-xs text-muted-foreground">
              v{b.currentVersion} · cập nhật {formatDateVN(b.updatedAt)}
              {b.createdById?.startsWith("agent:") ? " · do agent soạn" : ""}
              {b.category ? ` · ${b.category}` : ""} ·{" "}
              <Link href={`/news/${b.id}/edit`} className="text-primary hover:underline">
                Đọc nội dung
              </Link>
            </p>
            <NutQuyTrinh
              id={b.id}
              status={b.status as NewsStatusValue}
              version={b.currentVersion}
              quyen={q}
              chiHienThi={["approve", "request_changes", "publish", "withdraw_approval"]}
            />
          </article>
        ))
      )}
    </section>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-black text-foreground">Hàng duyệt tin tức</h1>
        <p className="mt-1 text-muted-foreground">
          Bài do người hoặc agent gửi duyệt. Chỉ phiên bản đã duyệt mới đăng được; sửa nội dung sau khi duyệt sẽ phải duyệt lại.
        </p>
      </div>
      <Muc tieuDe="Chờ duyệt" ds={choDuyet} />
      <Muc tieuDe="Đã duyệt — chờ đăng" ds={choDang} />
    </div>
  );
}
