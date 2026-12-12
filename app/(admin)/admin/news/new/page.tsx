import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isNewsMediaLocalEnabled } from "@/lib/media/co";
import { NewsEditor } from "../_components/news-editor";
import { layQuyenTinTuc } from "../_components/quyen";

export const dynamic = "force-dynamic";

export default async function NewNewsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const q = await layQuyenTinTuc();
  if (!q.create) redirect("/dashboard?error=unauthorized");
  return (
    <div>
      <h1 className="mb-6 text-3xl font-black text-foreground">Thêm bài viết mới</h1>
      <NewsEditor
        mediaBaseUrl={process.env.MEDIA_PUBLIC_URL}
        mediaLocal={isNewsMediaLocalEnabled()}
        initial={{
          id: null, version: 1, editable: true, title: "", slug: "", excerpt: "", category: "", tags: "", coverImage: "",
          seoTitle: "", seoDescription: "", isFeatured: false, displayOrder: 0, content: null, tuMarkdownCu: false,
        }}
      />
    </div>
  );
}
