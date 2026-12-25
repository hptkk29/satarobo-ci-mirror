"use client";

// Editor tin tức dạng KHỐI (OD-10). Nội dung gửi lên là JSON theo Content Schema v1 — server kiểm lại bằng Zod strict.
// Form KHÔNG có trường `status`/`isPublished`: trạng thái chỉ đổi qua các nút quy trình (NutQuyTrinh).
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { luuBai } from "../_actions";
import { NewsBlocksRenderer } from "@/components/blog/news-blocks-renderer";
import { inlineMd } from "@/lib/news/blocks-to-text";
import { NEWS_CONTENT_SCHEMA_VERSION, type NewsBlock, type NewsContent, type NewsInline } from "@/lib/news/content-schema";
import { parseInline } from "@/lib/news/markdown-to-blocks";

/** Dạng soạn của một khối: chữ tự do dùng cú pháp nhẹ (**đậm**, *nghiêng*, `mã`, [chữ](link)). */
type KhoiSoan =
  | { k: "paragraph"; text: string }
  | { k: "heading"; level: 2 | 3 | 4; text: string }
  | { k: "image"; src: string; alt: string; caption: string }
  | { k: "quote"; text: string; cite: string }
  | { k: "list"; ordered: boolean; text: string }
  | { k: "embed"; video: string; title: string }
  | { k: "legacy"; markdown: string };

export type NewsEditorInitial = {
  id: string | null;
  version: number;
  editable: boolean;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  tags: string;
  coverImage: string;
  seoTitle: string;
  seoDescription: string;
  isFeatured: boolean;
  displayOrder: number;
  content: NewsContent | null;
  /** Bài Markdown cũ được chuyển sang khối khi mở — chưa lưu cho tới khi bấm Lưu. */
  tuMarkdownCu: boolean;
};

const inlineText = (nodes: readonly NewsInline[]) => inlineMd(nodes);
const inlineTuChu = (s: string): NewsInline[] => parseInline(s) ?? (s ? [{ type: "text", text: s }] : []);

function tuKhoi(b: NewsBlock): KhoiSoan {
  switch (b.type) {
    case "paragraph":
      return { k: "paragraph", text: inlineText(b.children) };
    case "heading":
      return { k: "heading", level: b.level, text: b.text };
    case "image":
      return { k: "image", src: b.src, alt: b.alt, caption: b.caption ?? "" };
    case "quote":
      return { k: "quote", text: inlineText(b.children), cite: b.cite ?? "" };
    case "list":
      return { k: "list", ordered: b.ordered, text: b.items.map(inlineText).join("\n") };
    case "embed":
      return { k: "embed", video: b.videoId, title: b.title };
    case "legacy_markdown":
      return { k: "legacy", markdown: b.markdown };
  }
}

function layVideoId(v: string): string {
  const m = /(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{11})/.exec(v);
  return m ? m[1]! : v.trim();
}

function sangKhoi(k: KhoiSoan): NewsBlock | null {
  switch (k.k) {
    case "paragraph":
      return k.text.trim() ? { type: "paragraph", children: inlineTuChu(k.text.trim()) } : null;
    case "heading":
      return k.text.trim() ? { type: "heading", level: k.level, text: k.text.trim() } : null;
    case "image":
      return k.src.trim()
        ? { type: "image", src: k.src.trim(), alt: k.alt.trim(), ...(k.caption.trim() ? { caption: k.caption.trim() } : {}) }
        : null;
    case "quote":
      return k.text.trim()
        ? { type: "quote", children: inlineTuChu(k.text.trim()), ...(k.cite.trim() ? { cite: k.cite.trim() } : {}) }
        : null;
    case "list": {
      const items = k.text
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map(inlineTuChu);
      return items.length ? { type: "list", ordered: k.ordered, items } : null;
    }
    case "embed":
      return k.video.trim() ? { type: "embed", provider: "youtube", videoId: layVideoId(k.video), title: k.title.trim() || "Video" } : null;
    case "legacy":
      return k.markdown.trim() ? { type: "legacy_markdown", markdown: k.markdown } : null;
  }
}

const oNhap = "w-full rounded-lg border border-border bg-card p-2 text-sm text-foreground";
const NHAN_KHOI: Record<KhoiSoan["k"], string> = {
  paragraph: "Đoạn văn",
  heading: "Tiêu đề",
  image: "Ảnh",
  quote: "Trích dẫn",
  list: "Danh sách",
  embed: "Video YouTube",
  legacy: "Markdown cũ",
};

const KIEU_ANH = "image/jpeg,image/png,image/webp,image/avif";

/** Tải ảnh lên kho cục bộ (server mã hoá lại + gỡ EXIF). Trả `src` dạng `media:<khoá>`. */
async function taiAnhLen(file: File): Promise<{ src: string; cho?: string } | { loi: string }> {
  const fd = new FormData();
  fd.append("file", file);
  try {
    const res = await fetch("/api/admin/news/media", { method: "POST", body: fd });
    const j = (await res.json().catch(() => null)) as { ok?: boolean; src?: string; error?: string; kho?: { warn?: boolean }; pending?: boolean; message?: string } | null;
    if (!res.ok || !j?.ok || !j.src) return { loi: j?.error ?? "Tải ảnh thất bại" };
    return { src: j.src, ...(j.pending ? { cho: j.message ?? "Ảnh đang được xử lý, xem trước có thể chưa hiện ngay." } : {}) };
  } catch {
    return { loi: "Không kết nối được máy chủ" };
  }
}

export function NewsEditor({ initial, mediaBaseUrl, mediaLocal }: { initial: NewsEditorInitial; mediaBaseUrl?: string; mediaLocal?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState({
    title: initial.title,
    slug: initial.slug,
    excerpt: initial.excerpt,
    category: initial.category,
    tags: initial.tags,
    coverImage: initial.coverImage,
    seoTitle: initial.seoTitle,
    seoDescription: initial.seoDescription,
    isFeatured: initial.isFeatured,
    displayOrder: initial.displayOrder,
  });
  const [khoi, setKhoi] = useState<KhoiSoan[]>(() => (initial.content?.blocks ?? []).map(tuKhoi));
  const [loi, setLoi] = useState<string | null>(null);
  const [xemTruoc, setXemTruoc] = useState(false);
  const [dangTai, setDangTai] = useState(false);
  async function chonAnh(file: File | undefined, dat: (src: string) => void) {
    if (!file) return;
    setLoi(null);
    setDangTai(true);
    const r = await taiAnhLen(file);
    setDangTai(false);
    if ("loi" in r) setLoi(r.loi);
    else {
      dat(r.src);
      if (r.cho) setLoi(r.cho); // 202 «đang xử lý»: ảnh đã ghi nhận, vẫn dùng được src; báo để biên tập viên không tưởng là lỗi/đã xong
    }
  }
  const khoa = !initial.editable || pending;

  const noiDung = useMemo<NewsContent>(
    () => ({ version: NEWS_CONTENT_SCHEMA_VERSION, blocks: khoi.map(sangKhoi).filter((b): b is NewsBlock => b !== null) }),
    [khoi],
  );

  const setK = (i: number, patch: Partial<KhoiSoan>) =>
    setKhoi((ds) => ds.map((d, j) => (j === i ? ({ ...d, ...patch } as KhoiSoan) : d)));
  const them = (k: KhoiSoan) => setKhoi((ds) => [...ds, k]);
  const doi = (i: number, d: -1 | 1) =>
    setKhoi((ds) => {
      const j = i + d;
      if (j < 0 || j >= ds.length) return ds;
      const c = [...ds];
      [c[i], c[j]] = [c[j]!, c[i]!];
      return c;
    });

  function luu() {
    setLoi(null);
    if (noiDung.blocks.length === 0) {
      setLoi("Bài cần ít nhất một khối có nội dung");
      return;
    }
    const payload = {
      title: f.title,
      ...(f.slug.trim() ? { slug: f.slug.trim() } : {}),
      excerpt: f.excerpt,
      content: noiDung,
      coverImage: f.coverImage,
      category: f.category,
      tags: f.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      seoTitle: f.seoTitle,
      seoDescription: f.seoDescription,
      isFeatured: f.isFeatured,
      displayOrder: f.displayOrder,
    };
    start(async () => {
      const r = await luuBai(initial.id, payload, initial.id ? initial.version : undefined);
      if (!r.ok) {
        setLoi(r.error);
        return;
      }
      if (initial.id) router.refresh();
      else router.push(`/news/${r.id}/edit`);
    });
  }

  return (
    <div className="max-w-5xl space-y-6">
      {initial.tuMarkdownCu && (
        <p className="rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
          Bài này viết bằng Markdown cũ. Nội dung đã được chuyển sang khối để sửa; phần không chuyển được (bảng, mã, HTML…) giữ nguyên trong khối
          “Markdown cũ”. Chưa lưu gì cho tới khi bạn bấm <b>Lưu</b>.
        </p>
      )}
      {!initial.editable && (
        <p className="rounded-lg border border-state-warning-soft bg-state-warning-soft px-4 py-3 text-sm text-state-warning-ink">
          Bài đang ở trạng thái không cho sửa nội dung (đã đăng hoặc lưu trữ). Gỡ bài / khôi phục trước, sau đó sửa và gửi duyệt lại.
        </p>
      )}
      {loi && (
        <p role="alert" className="rounded-lg border border-state-danger-soft bg-state-danger-soft px-4 py-3 text-sm text-state-danger-ink">
          {loi}
        </p>
      )}

      <section className="space-y-4 rounded-xl border border-border bg-card p-6">
        <label className="block text-sm font-semibold">
          Tiêu đề *
          <input className={oNhap} value={f.title} maxLength={200} disabled={khoa} onChange={(e) => setF({ ...f, title: e.target.value })} />
        </label>
        <label className="block text-sm font-semibold">
          Tóm tắt *
          <textarea className={oNhap} rows={2} maxLength={600} value={f.excerpt} disabled={khoa} onChange={(e) => setF({ ...f, excerpt: e.target.value })} />
        </label>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm font-semibold">
            Slug (để trống = tự tạo từ tiêu đề)
            <input className={`${oNhap} font-mono`} value={f.slug} maxLength={120} disabled={khoa} onChange={(e) => setF({ ...f, slug: e.target.value })} />
          </label>
          <label className="block text-sm font-semibold">
            Danh mục
            <input className={oNhap} value={f.category} maxLength={60} disabled={khoa} onChange={(e) => setF({ ...f, category: e.target.value })} />
          </label>
          <label className="block text-sm font-semibold">
            Thẻ (phân cách bằng dấu phẩy)
            <input className={oNhap} value={f.tags} disabled={khoa} onChange={(e) => setF({ ...f, tags: e.target.value })} />
          </label>
          <label className="block text-sm font-semibold">
            Ảnh bìa (https://… hoặc media:khoá)
            <input className={`${oNhap} font-mono`} value={f.coverImage} disabled={khoa} onChange={(e) => setF({ ...f, coverImage: e.target.value })} />
            {mediaLocal && (
              <input type="file" accept={KIEU_ANH} disabled={khoa || dangTai} className="mt-1 text-xs" onChange={(e) => chonAnh(e.target.files?.[0], (src) => setF({ ...f, coverImage: src }))} />
            )}
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">Nội dung ({noiDung.blocks.length} khối)</h2>
          <button type="button" onClick={() => setXemTruoc((v) => !v)} className="rounded-lg border border-border px-3 py-1 text-sm">
            {xemTruoc ? "Quay lại soạn" : "Xem trước"}
          </button>
        </div>

        {xemTruoc ? (
          <div className="rounded-lg border border-border p-4">
            {noiDung.blocks.length ? <NewsBlocksRenderer content={noiDung} mediaBaseUrl={mediaLocal ? "/api/admin/news/media" : mediaBaseUrl} xemTruoc /> : <p className="text-sm text-muted-foreground">Chưa có nội dung.</p>}
          </div>
        ) : (
          <>
            {khoi.map((d, i) => (
              <div key={i} className="space-y-2 rounded-lg border border-border p-3">
                <div className="flex items-center justify-between text-xs font-bold uppercase text-muted-foreground">
                  <span>{NHAN_KHOI[d.k]}</span>
                  <span className="flex gap-1">
                    <button type="button" aria-label="Lên" disabled={khoa} onClick={() => doi(i, -1)} className="rounded p-1 hover:bg-muted"><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" aria-label="Xuống" disabled={khoa} onClick={() => doi(i, 1)} className="rounded p-1 hover:bg-muted"><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" aria-label="Xoá khối" disabled={khoa} onClick={() => setKhoi((ds) => ds.filter((_, j) => j !== i))} className="rounded p-1 text-state-danger-ink hover:bg-state-danger-soft"><Trash2 className="h-4 w-4" /></button>
                  </span>
                </div>
                {d.k === "paragraph" && (
                  <textarea className={oNhap} rows={3} disabled={khoa} value={d.text} placeholder="Đoạn văn — hỗ trợ **đậm**, *nghiêng*, `mã`, [chữ](https://…)" onChange={(e) => setK(i, { text: e.target.value })} />
                )}
                {d.k === "heading" && (
                  <div className="flex gap-2">
                    <select className="rounded-lg border border-border bg-card p-2 text-sm" disabled={khoa} value={d.level} onChange={(e) => setK(i, { level: Number(e.target.value) as 2 | 3 | 4 })}>
                      <option value={2}>H2</option>
                      <option value={3}>H3</option>
                      <option value={4}>H4</option>
                    </select>
                    <input className={oNhap} disabled={khoa} value={d.text} maxLength={300} onChange={(e) => setK(i, { text: e.target.value })} />
                  </div>
                )}
                {d.k === "image" && (
                  <div className="space-y-2">
                    <input className={`${oNhap} font-mono`} disabled={khoa} value={d.src} placeholder="https://cdn.satarobo.vn/… hoặc media:khoá" onChange={(e) => setK(i, { src: e.target.value })} />
                    {mediaLocal && (
                      <input type="file" accept={KIEU_ANH} disabled={khoa || dangTai} className="text-xs" onChange={(e) => chonAnh(e.target.files?.[0], (src) => setK(i, { src }))} />
                    )}
                    <input className={oNhap} disabled={khoa} value={d.alt} maxLength={300} placeholder="Mô tả ảnh (alt) — BẮT BUỘC" onChange={(e) => setK(i, { alt: e.target.value })} />
                    <input className={oNhap} disabled={khoa} value={d.caption} maxLength={300} placeholder="Chú thích (tuỳ chọn)" onChange={(e) => setK(i, { caption: e.target.value })} />
                  </div>
                )}
                {d.k === "quote" && (
                  <div className="space-y-2">
                    <textarea className={oNhap} rows={2} disabled={khoa} value={d.text} onChange={(e) => setK(i, { text: e.target.value })} />
                    <input className={oNhap} disabled={khoa} value={d.cite} maxLength={200} placeholder="Nguồn trích dẫn (tuỳ chọn)" onChange={(e) => setK(i, { cite: e.target.value })} />
                  </div>
                )}
                {d.k === "list" && (
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" disabled={khoa} checked={d.ordered} onChange={(e) => setK(i, { ordered: e.target.checked })} /> Đánh số
                    </label>
                    <textarea className={oNhap} rows={4} disabled={khoa} value={d.text} placeholder="Mỗi dòng một mục" onChange={(e) => setK(i, { text: e.target.value })} />
                  </div>
                )}
                {d.k === "embed" && (
                  <div className="space-y-2">
                    <input className={oNhap} disabled={khoa} value={d.video} placeholder="Link hoặc ID YouTube" onChange={(e) => setK(i, { video: e.target.value })} />
                    <input className={oNhap} disabled={khoa} value={d.title} maxLength={200} placeholder="Tiêu đề video" onChange={(e) => setK(i, { title: e.target.value })} />
                  </div>
                )}
                {d.k === "legacy" && (
                  <textarea className={`${oNhap} font-mono`} rows={8} disabled={khoa} value={d.markdown} onChange={(e) => setK(i, { markdown: e.target.value })} />
                )}
              </div>
            ))}
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              {(["paragraph", "heading", "image", "quote", "list", "embed"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={khoa}
                  onClick={() =>
                    them(
                      k === "paragraph" ? { k, text: "" }
                      : k === "heading" ? { k, level: 2, text: "" }
                      : k === "image" ? { k, src: "", alt: "", caption: "" }
                      : k === "quote" ? { k, text: "", cite: "" }
                      : k === "list" ? { k, ordered: false, text: "" }
                      : { k, video: "", title: "" },
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted"
                >
                  <Plus className="h-4 w-4" /> {NHAN_KHOI[k]}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-6">
        <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">SEO & hiển thị</h2>
        <label className="block text-sm font-semibold">
          Tiêu đề SEO (≤ 60 ký tự khuyến nghị)
          <input className={oNhap} value={f.seoTitle} maxLength={120} disabled={khoa} onChange={(e) => setF({ ...f, seoTitle: e.target.value })} />
        </label>
        <label className="block text-sm font-semibold">
          Mô tả SEO (≤ 160 ký tự khuyến nghị)
          <textarea className={oNhap} rows={2} value={f.seoDescription} maxLength={320} disabled={khoa} onChange={(e) => setF({ ...f, seoDescription: e.target.value })} />
        </label>
        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.isFeatured} disabled={khoa} onChange={(e) => setF({ ...f, isFeatured: e.target.checked })} /> Nổi bật
          </label>
          <label className="flex items-center gap-2 text-sm">
            Thứ tự
            <input type="number" className="w-24 rounded-lg border border-border bg-card p-2 text-sm" value={f.displayOrder} disabled={khoa} onChange={(e) => setF({ ...f, displayOrder: Number(e.target.value) || 0 })} />
          </label>
        </div>
      </section>

      <div className="flex gap-3 border-t border-border pt-6">
        <button type="button" onClick={luu} disabled={khoa} className="rounded-xl bg-primary px-6 py-3 font-bold text-white shadow-md hover:bg-primary-dark disabled:opacity-60">
          {pending ? "Đang lưu…" : "Lưu"}
        </button>
        <button type="button" onClick={() => router.push("/news")} className="rounded-xl border-2 border-border bg-card px-6 py-3 font-bold text-foreground hover:bg-muted">
          Quay lại danh sách
        </button>
      </div>
    </div>
  );
}
