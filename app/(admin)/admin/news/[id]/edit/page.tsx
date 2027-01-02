import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveActor } from "@/lib/auth/actor";
import { scopedDb } from "@/lib/db-scope";
import { formatDateVN } from "@/lib/format/date";
import { parseNewsContent } from "@/lib/news/content-schema";
import { markdownToBlocks } from "@/lib/news/markdown-to-blocks";
import { TRANG_THAI_SUA_DUOC, type NewsStatusValue } from "@/lib/news/state-machine";
import { isNewsMediaLocalEnabled } from "@/lib/media/co";
import { NewsEditor } from "../../_components/news-editor";
import { NutQuyTrinh } from "../../_components/nut-quy-trinh";
import { LichSuPhienBan } from "../../_components/lich-su-phien-ban";
import { HuyHieuTrangThai } from "../../_components/trang-thai";
import { layQuyenTinTuc } from "../../_components/quyen";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditNewsPage({ params }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const q = await layQuyenTinTuc();
  if (!q.view) redirect("/dashboard?error=unauthorized");
  // News là nội dung global (∉ SCOPED_MODELS) → sdb pass-through.
  const sdb = scopedDb(await resolveActor(session.user.id));

  const { id } = await params;
  const news = await sdb.news.findUnique({
    where: { id },
    include: {
      notes: { orderBy: { createdAt: "desc" }, take: 20 },
      versions: { orderBy: { version: "desc" }, take: 30, select: { version: true, title: true, changeNote: true, createdAt: true, createdById: true } },
    },
  });
  if (!news) notFound();

  const status = news.status as NewsStatusValue;
  const kq = news.blocks !== null ? parseNewsContent(news.blocks, "admin") : null;
  const tuMarkdownCu = !kq?.ok;
  const content = kq?.ok ? kq.content : markdownToBlocks(news.content);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black text-foreground">
          Sửa bài viết: <span className="font-bold text-primary">{news.title}</span>
        </h1>
        <HuyHieuTrangThai status={status} daXoa={news.deletedAt !== null} />
      </div>

      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          Phiên bản hiện tại <b>v{news.currentVersion}</b>
          {news.approvedVersion !== null ? ` · đã duyệt v${news.approvedVersion}` : " · chưa có bản được duyệt"}
          {news.publishedAt ? ` · đăng lần đầu ${formatDateVN(news.publishedAt)}` : ""}
        </p>
        <NutQuyTrinh id={news.id} status={status} version={news.currentVersion} quyen={q} />
        {news.notes.length > 0 && (
          <ul className="space-y-2 border-t border-border pt-3 text-sm">
            {news.notes.map((n) => (
              <li key={n.id}>
                <b>{n.authorName}</b> · {n.kind === "REQUEST_CHANGES" ? "yêu cầu sửa" : n.kind === "APPROVE" ? "duyệt" : "ghi chú"} (v{n.version}) · {formatDateVN(n.createdAt)}
                <div className="whitespace-pre-wrap text-foreground">{n.body}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <NewsEditor
        key={news.currentVersion}
        mediaBaseUrl={process.env.MEDIA_PUBLIC_URL}
        mediaLocal={isNewsMediaLocalEnabled()}
        initial={{
          id: news.id,
          version: news.currentVersion,
          editable: q.edit && TRANG_THAI_SUA_DUOC.includes(status),
          title: news.title,
          slug: news.slug,
          excerpt: news.excerpt,
          category: news.category ?? "",
          tags: news.tags.join(", "),
          coverImage: news.coverImage ?? "",
          seoTitle: news.seoTitle ?? "",
          seoDescription: news.seoDescription ?? "",
          isFeatured: news.isFeatured,
          displayOrder: news.displayOrder,
          content,
          tuMarkdownCu,
        }}
      />

      <section className="space-y-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">Lịch sử phiên bản</h2>
        <LichSuPhienBan
          id={news.id}
          current={news.currentVersion}
          duocKhoiPhuc={q.edit && TRANG_THAI_SUA_DUOC.includes(status)}
          rows={news.versions.map((v) => ({
            version: v.version,
            title: v.title,
            changeNote: v.changeNote,
            createdAt: formatDateVN(v.createdAt),
            by: v.createdById?.startsWith("agent:") ? v.createdById : v.createdById ? "người dùng" : "hệ thống",
          }))}
        />
      </section>
    </div>
  );
}
