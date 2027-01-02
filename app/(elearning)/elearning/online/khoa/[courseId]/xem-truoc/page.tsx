import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/admin/ui/states";
import { MarkdownRenderer } from "@/components/blog/markdown-renderer";
import { TieuDeTrang as PageHeader } from "@/app/(elearning)/elearning/_components/ui/tieu-de-trang";
import { GhiChu, QuayLai, TrangQuanTri } from "../../../../_components/ui/trang";
import { TrangThaiBadge } from "../../../../_components/ui/trang-thai-badge";
import { NUT_PHU } from "../../../../_components/ui/dieu-khien";
import { docCay, docChiTietKhoa, docDeThiKhoa } from "@/lib/elearning-online/doc";
import { NHAN_LOAI_BAI } from "@/lib/elearning-online/hien-thi";
import { baiLienKe, dungXemTruoc, type BaiXemTruoc } from "@/lib/elearning-online/xem-truoc";
import { vaoTrangOnline } from "../../../_lib/vao";
import { VideoXemTruoc } from "../../../_components/video-xem-truoc";

/**
 * XEM TRƯỚC NHƯ HỌC VIÊN (Owner 22/12/2026) — người soạn khoá đi qua từng bài của bản NHÁP (không có nháp thì bản ĐANG CHẠY) đúng như học viên thấy,
 * kèm ghi chú kiểm tra từng bài (chỉ nhân viên thấy). Quyền `onl:course:manage` (Đào tạo/Quản trị) — Marketing chỉ có `view`, không xem nội dung trả phí.
 *
 * CHỈ ĐỌC: không ghi tiến độ, không cấp quyền học, không tạo học viên/phụ huynh giả. Khác học viên ở ba điểm (màn nói rõ): mở được mọi bài (không khoá thứ tự,
 * không chặn xem lại), không ghi tiến độ, bài kiểm tra chỉ hiện trạng thái đề (đề + đáp án ở tab Kiểm tra, cần quyền soạn đề).
 */
export const dynamic = "force-dynamic";
export const metadata = { title: "Xem trước như học viên | Sata Robo", robots: { index: false, follow: false } };

type SP = Record<string, string | string[] | undefined>;
const mot = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const phut = (giay: number | null) => (giay && giay > 0 ? `${Math.max(1, Math.round(giay / 60))} phút` : null);

export default async function Page({ params, searchParams }: { params: Promise<{ courseId: string }>; searchParams: Promise<SP> }) {
  const v = await vaoTrangOnline("onl:course:manage", "Xem trước như học viên");
  if ("chan" in v) return v.chan;
  const { courseId } = await params;
  const sp = await searchParams;
  const khoa = await docChiTietKhoa(courseId);
  if (!khoa) notFound();

  const banNhap = khoa.versions.find((x) => x.status === "DRAFT") ?? null;
  const banChay = khoa.versions.find((x) => x.status === "PUBLISHED") ?? null;
  // Mặc định bản nháp (thứ đang soạn); `?ban=chay` để so với bản học viên đang học. Chỉ hai lựa chọn — không nhận id bản từ URL.
  const muonChay = mot(sp.ban) === "chay";
  const ban = (muonChay ? banChay : banNhap) ?? banNhap ?? banChay;
  const duongDan = `/elearning/online/khoa/${courseId}`;
  const goc = `${duongDan}/xem-truoc`;

  if (!ban) {
    return (
      <TrangQuanTri rong="vua">
        <QuayLai href={duongDan}>{khoa.name}</QuayLai>
        <PageHeader title="Xem trước như học viên" />
        <EmptyState title="Khoá chưa có phiên bản nào" description="Thêm chương và bài ở tab “Chương & bài” rồi quay lại đây." />
      </TrangQuanTri>
    );
  }

  const [cay, deThi] = await Promise.all([docCay(ban.id), docDeThiKhoa(courseId)]);
  if (!cay || cay.courseId !== courseId) notFound();
  const xt = dungXemTruoc(
    cay.chapters.map((c) => ({ id: c.id, title: c.title, hidden: c.hidden, lessons: c.lessons })),
    deThi.map((d) => ({ id: d.id, title: d.title, status: d.status, soCau: d._count.questions })),
  );
  const laNhap = ban.status === "DRAFT";
  const hrefBan = (chay: boolean) => (chay ? `${goc}?ban=chay` : goc);
  const hrefBai = (id: string) => `${goc}?${new URLSearchParams({ ...(laNhap ? {} : { ban: "chay" }), bai: id }).toString()}`;
  const dangXem = xt.bai.find((b) => b.id === mot(sp.bai)) ?? xt.bai[0] ?? null;
  const lienKe = dangXem ? baiLienKe(xt.bai, dangXem.id) : { truoc: null, sau: null };

  return (
    <TrangQuanTri rong="vua">
      <QuayLai href={duongDan}>{khoa.name}</QuayLai>
      <PageHeader title="Xem trước như học viên" subtitle={`Bản ${ban.number} · ${laNhap ? "bản nháp đang soạn" : "bản học viên đang học"}`} />

      <div className="mb-4 flex flex-col gap-3">
        {banNhap && banChay ? (
          <nav aria-label="Chọn phiên bản" className="flex flex-wrap gap-2 text-sm">
            <Link href={hrefBan(false)} aria-current={laNhap ? "page" : undefined} className={`rounded-full px-3 py-1.5 ${laNhap ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
              Bản nháp {banNhap.number}
            </Link>
            <Link href={hrefBan(true)} aria-current={!laNhap ? "page" : undefined} className={`rounded-full px-3 py-1.5 ${!laNhap ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
              Bản đang chạy {banChay.number}
            </Link>
          </nav>
        ) : null}
        <GhiChu sac="info" tieuDe="Chế độ xem trước — không ghi gì">
          Mở được mọi bài (học viên thật phải học theo thứ tự nếu khoá bật khoá thứ tự), không ghi tiến độ, không cấp quyền học. Bài kiểm tra chỉ hiện như học viên thấy; đề và đáp án xem ở tab Kiểm tra.
          {xt.soAn > 0 ? ` Có ${xt.soAn} chương/bài đang ẩn — học viên không thấy nên không có ở đây.` : ""}
        </GhiChu>
        {xt.bai.length > 0 ? (
          <p className="text-sm" data-testid="xem-truoc-tong">
            <strong>{xt.bai.length}</strong> bài học viên thấy ·{" "}
            {xt.soCanSua > 0 ? <span className="font-semibold text-state-danger-ink">{xt.soCanSua} bài cần sửa</span> : <span className="font-semibold text-state-success-ink">không bài nào cần sửa</span>}
          </p>
        ) : null}
      </div>

      {!dangXem ? (
        <EmptyState title="Bản này chưa có bài nào học viên thấy" description="Thêm bài (hoặc bỏ ẩn) ở tab “Chương & bài”." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <nav aria-label="Mục lục khoá" className="max-h-72 overflow-y-auto rounded-xl border border-border bg-card p-3 lg:max-h-[calc(100vh-12rem)]" data-testid="xem-truoc-muc-luc">
            <ol className="flex flex-col gap-3">
              {xt.chuong.map((c) => (
                <li key={c.id}>
                  <p className="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{c.title}</p>
                  {c.bai.length === 0 ? <p className="px-2 py-1 text-[13px] text-muted-foreground">Chưa có bài hiển thị</p> : null}
                  <ol className="mt-1 flex flex-col">
                    {c.bai.map((b) => {
                      const canSua = b.ghiChu.some((g) => g.muc === "CAN_SUA");
                      const chon = b.id === dangXem.id;
                      return (
                        <li key={b.id}>
                          <Link
                            href={hrefBai(b.id)}
                            aria-current={chon ? "page" : undefined}
                            className={`flex min-h-11 items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${chon ? "bg-muted font-semibold" : "hover:bg-muted/60"}`}
                          >
                            <span className="min-w-0 flex-1 break-words">{b.title}</span>
                            {canSua ? <TrangThaiBadge sac="danger">Cần sửa</TrangThaiBadge> : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                </li>
              ))}
            </ol>
          </nav>

          <div className="flex min-w-0 flex-col gap-4">
            <KiemTraBai bai={dangXem} />
            <article className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:p-6" aria-label="Học viên thấy" data-testid="xem-truoc-bai">
              <header className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{dangXem.chuong}</span>
                <h2 className="break-words text-xl font-bold">{dangXem.title}</h2>
                <span className="text-[13px] text-muted-foreground">
                  {[NHAN_LOAI_BAI[dangXem.hocVien.kind] ?? dangXem.hocVien.kind, phut(dangXem.durationSec), dangXem.required ? "Bắt buộc" : null, dangXem.freePreview ? "Học thử miễn phí" : null].filter(Boolean).join(" · ")}
                </span>
                {dangXem.description ? <p className="m-0 text-[15px] leading-6 text-muted-foreground">{dangXem.description}</p> : null}
              </header>
              <NoiDungHocVien bai={dangXem} courseId={courseId} />
            </article>
            <div className="flex flex-wrap justify-between gap-2">
              {lienKe.truoc ? (
                <Link href={hrefBai(lienKe.truoc.id)} className={NUT_PHU}>
                  <ChevronLeft className="h-4 w-4" aria-hidden />
                  Bài trước
                </Link>
              ) : (
                <span />
              )}
              {lienKe.sau ? (
                <Link href={hrefBai(lienKe.sau.id)} className={NUT_PHU}>
                  Bài tiếp theo: {lienKe.sau.title}
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </TrangQuanTri>
  );
}

/** Ghi chú kiểm tra của bài — CHỈ nhân viên thấy. */
function KiemTraBai({ bai }: { bai: BaiXemTruoc }) {
  if (bai.ghiChu.length === 0) {
    return (
      <GhiChu sac="success" tieuDe="Kiểm tra bài">
        Không thấy vấn đề tự động nào. Vẫn cần tự xem nội dung bên dưới.
      </GhiChu>
    );
  }
  const canSua = bai.ghiChu.some((g) => g.muc === "CAN_SUA");
  return (
    <GhiChu sac={canSua ? "danger" : "warning"} tieuDe={canSua ? "Bài này cần sửa" : "Lưu ý"}>
      <ul className="list-disc pl-5" data-testid="xem-truoc-ghi-chu">
        {bai.ghiChu.map((g) => (
          <li key={g.thongBao}>{g.thongBao}</li>
        ))}
      </ul>
      {bai.de ? (
        <p className="mt-1">
          Đề đang gắn: <strong>{bai.de.title}</strong> · {bai.de.soCau} câu
        </p>
      ) : null}
    </GhiChu>
  );
}

/** Phần HỌC VIÊN thấy — cùng nhánh với trang bài của cổng phụ huynh. */
function NoiDungHocVien({ bai, courseId }: { bai: BaiXemTruoc; courseId: string }) {
  const hv = bai.hocVien;
  if (hv.kind === "READ") {
    return (
      <div className="rounded-2xl bg-white p-4 text-neutral-800 sm:p-6" data-testid="xem-truoc-bai-doc">
        {hv.body.trim() ? <MarkdownRenderer content={hv.body} /> : <p className="m-0 text-[15px]">Bài này chưa có nội dung.</p>}
      </div>
    );
  }
  if (hv.kind === "VIDEO") {
    if (!hv.coVideo) {
      return (
        <div className="rounded-xl border-2 border-dashed border-border px-5 py-6" data-testid="xem-truoc-chua-co-video">
          <p className="font-bold">Bài này chưa có video</p>
          <p className="mt-1 text-sm text-muted-foreground">Học viên sẽ thấy: «Trung tâm chưa tải video lên cho bài này.»</p>
        </div>
      );
    }
    return <VideoXemTruoc courseId={courseId} lessonId={bai.id} />;
  }
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border px-5 py-5" data-testid="xem-truoc-danh-gia">
      <p className="font-bold">{NHAN_LOAI_BAI[hv.kind] ?? "Bài kiểm tra"}</p>
      <p className="m-0 text-sm text-muted-foreground">
        {hv.coDe ? "Làm bài kiểm tra trên web chưa mở ở bản này." : "Bài này chưa được gắn đề."}
        {hv.passPercent != null ? ` Điểm đạt: ${hv.passPercent}%.` : ""} Ba mẹ xem kết quả các lượt con đã làm ở mục Kết quả.
      </p>
      {bai.de && bai.ghiChu.length === 0 ? (
        <p className="m-0 text-[13px]">
          <TrangThaiBadge sac="info">Chỉ nhân viên thấy</TrangThaiBadge> Đề: {bai.de.title} · {bai.de.soCau} câu
        </p>
      ) : null}
    </div>
  );
}
