// app/(portal)/portal/hoc-online/[courseId]/bai/[baiId]/page.tsx — W8-2 xem MỘT bài của con đang chọn.
// Mọi nhánh đi qua `noiDungBai` ⇒ cổng lõi (sở hữu + quyền + hạn + thu hồi + bài ẩn + thứ tự mở + không xem lại). Chưa qua cổng ⇒ KHÔNG có nội dung.
//  · READ  ⇒ thân bài (markdown đã lọc) + nút «Đã đọc xong» (máy chủ ghi hoàn thành).
//  · VIDEO ⇒ trình phát (Owner 13/12/2026): `<video>` trỏ route `/api/portal/hoc-online/video` (route hỏi lại cổng rồi 302 sang URL ký ngắn hạn của kho riêng);
//    tiến độ do trình duyệt báo kèm PHIÊN XEM ký ở trang này, máy chủ kẹp theo thời gian thật. Trang KHÔNG cầm khoá media hay URL kho.
//  · QUIZ/ASSIGNMENT/FINAL_EXAM ⇒ không trả đề/đáp án; làm bài trên web chưa mở ở bản này, chỉ dẫn tới mục Kết quả.
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";
import { MarkdownRenderer } from "@/components/blog/markdown-renderer";
import { vaoHocOnline } from "@/lib/portal/hoc-online";
import { NHAN_LOAI_BAI, xuLyMaLoi } from "@/lib/portal/hoc-online-thuan";
import { DanhSachBaiBenCanh } from "../../_components/danh-sach-bai-ben-canh";
import { ThanhDieuHuongBai } from "../../_components/thanh-dieu-huong-bai";
import { NutDaDoc } from "../../../_components/nut-da-doc";
import { TrinhPhatVideo } from "../../../_components/trinh-phat-video";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Bài học online | Sata Robo",
  robots: { index: false },
};

const id = z.string().trim().min(1).max(100);

const phut = (giay: number | null) => (giay && giay > 0 ? `${Math.max(1, Math.round(giay / 60))} phút` : null);

export default async function BaiHocOnlinePage({ params }: { params: Promise<{ courseId: string; baiId: string }> }) {
  const hv = await vaoHocOnline();
  const t = await params;
  const pc = id.safeParse(t.courseId);
  const pb = id.safeParse(safeDecode(t.baiId));
  if (!pc.success || !pb.success) notFound();
  const courseId = pc.data;
  const baiId = pb.data;
  const veMucLuc = `/portal/hoc-online/${courseId}`;

  const nd = await hv.noiDungBai(courseId, baiId);
  if (!nd.ok) {
    const x = xuLyMaLoi(nd.ma);
    if (x.loai === "khong-thay") notFound();
    return (
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-3" data-testid="bai-bi-chan">
        <Link href={veMucLuc} className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-[var(--sr-purple-text)] hover:underline">
          <ChevronLeft className="size-4" aria-hidden="true" />
          Mục lục khoá
        </Link>
        <h1 className="font-display text-[24px] font-extrabold">Chưa mở được bài này</h1>
        <p className="m-0 text-[15px] leading-6">{x.thongBao}</p>
        <div className="flex flex-wrap gap-3">
          <Link href={`${veMucLuc}/ket-qua`} className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-bold no-underline hover:bg-muted">
            Xem kết quả
          </Link>
        </div>
      </div>
    );
  }

  // Ngữ cảnh điều hướng: trạng thái bài này + bài kế tiếp mở được. Lỗi đọc mục lục KHÔNG làm mất nội dung đã qua cổng.
  const mucLuc = await hv.mucLuc(courseId);
  const dong = mucLuc.ok ? mucLuc.bai.find((b) => b.stableId === baiId) : undefined;
  const daXong = dong?.trangThai === "COMPLETED";
  const b = nd.bai;
  // Bài VIDEO: mở phiên xem (mốc thời gian + % đã ghi) ⇒ máy chủ kẹp tiến độ theo thời gian thật. `null` ⇒ không vẽ trình phát.
  const phienXem = b.kind === "VIDEO" && b.coVideo ? await hv.moPhienXem(courseId, baiId) : null;
  const meta = [NHAN_LOAI_BAI[b.kind] ?? b.kind, phut(b.durationSec), dong?.required ? "Bắt buộc" : null].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4">
      <Link href={veMucLuc} className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-[var(--sr-purple-text)] hover:underline">
        <ChevronLeft className="size-4" aria-hidden="true" />
        Mục lục khoá
      </Link>
      {/* Desktop: nội dung rộng + danh sách bài cạnh bên (chuyển bài tại chỗ). Điện thoại: một cột, danh sách gập ở cuối. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <header className="flex flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--sr-orange-text)]">{dong?.chapterTitle ?? meta}</span>
            <h1 className="break-words font-display text-[26px] font-extrabold leading-[32px]">{b.title}</h1>
            <span className="text-[13px] text-[var(--sr-ink-muted)]">
              {meta}
              {daXong ? " · Đã xong" : ""}
            </span>
            {b.description ? <p className="m-0 text-[15px] leading-6 text-[var(--sr-ink-muted)]">{b.description}</p> : null}
          </header>

          {b.kind === "READ" ? (
            <>
              {/* Nền sáng cố định: kiểu chữ của MarkdownRenderer dùng màu cứng cho nền sáng, nên không để nó trôi theo giao diện tối của cổng. */}
              <div className="rounded-2xl bg-white p-4 text-neutral-800 sm:p-6" data-testid="bai-doc-noi-dung">
                {b.body.trim() ? <MarkdownRenderer content={b.body} /> : <p className="m-0 text-[15px]">Bài này chưa có nội dung.</p>}
              </div>
              {daXong ? (
                <p role="status" className="m-0 text-[14px] font-semibold text-[var(--sr-success,#15803d)]" data-testid="bai-da-xong">
                  Con đã hoàn thành bài này.
                </p>
              ) : (
                <NutDaDoc courseId={courseId} lessonStableId={baiId} />
              )}
            </>
          ) : b.kind === "VIDEO" ? (
            b.coVideo && phienXem ? (
              <TrinhPhatVideo courseId={courseId} lessonStableId={baiId} phienXem={phienXem} daXong={daXong} phanTramDaGhi={dong?.percent ?? 0} />
            ) : (
              <div className="flex flex-col gap-2 rounded-[18px] border-2 border-dashed border-border px-5 py-6" data-testid="bai-video-chua-phat">
                <div className="text-base font-bold">{b.coVideo ? "Video của bài này chưa xem được lúc này" : "Bài này chưa có video"}</div>
                <p className="m-0 text-[14px] leading-[21px] text-[var(--sr-ink-muted)]">
                  {b.coVideo ? "Ba mẹ tải lại trang sau ít phút. Tiến độ của con được giữ nguyên." : "Trung tâm chưa tải video lên cho bài này."}
                </p>
              </div>
            )
          ) : (
            <div className="flex flex-col gap-3 rounded-[18px] border border-border bg-card px-5 py-5" data-testid="bai-danh-gia">
              <div className="text-base font-bold">{NHAN_LOAI_BAI[b.kind] ?? "Bài kiểm tra"}</div>
              <p className="m-0 text-[14px] leading-[21px] text-[var(--sr-ink-muted)]">
                {b.coDe ? "Làm bài kiểm tra trên web chưa mở ở bản này." : "Bài này chưa được gắn đề."}
                {b.passPercent != null ? ` Điểm đạt: ${b.passPercent}%.` : ""} Ba mẹ xem kết quả các lượt con đã làm ở mục Kết quả.
              </p>
              <Link href={`${veMucLuc}/ket-qua`} className="inline-flex min-h-11 w-fit items-center rounded-xl border border-border bg-card px-4 text-sm font-bold no-underline hover:bg-muted">
                Xem kết quả
              </Link>
            </div>
          )}

        {mucLuc.ok ? <ThanhDieuHuongBai courseId={courseId} bai={mucLuc.bai} hienTai={baiId} daXong={daXong} /> : null}
        </div>
        {mucLuc.ok ? <DanhSachBaiBenCanh courseId={courseId} bai={mucLuc.bai} hienTai={baiId} hetHan={mucLuc.hetHan} /> : null}
      </div>
    </div>
  );
}

/** `%E1%BB…`/`%2F` trong đoạn URL → chuỗi; hỏng ⇒ giữ nguyên (sẽ trượt cổng lõi ⇒ 404). */
function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
