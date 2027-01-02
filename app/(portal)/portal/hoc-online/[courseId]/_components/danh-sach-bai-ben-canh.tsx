import Link from "next/link";
import { ListChecks } from "lucide-react";
import type { BaiTrongKhoaHocVien } from "@/lib/elearning-online/hoc-tap";
import { nhanBaiKhongMo, nhomTheoChuong } from "@/lib/portal/hoc-online-thuan";
import { TrangThaiBai } from "./muc-luc";

/**
 * Danh sách bài của khoá đặt CẠNH nội dung bài đang xem — để chuyển bài ngay tại chỗ, không phải lùi ra mục lục.
 * Desktop: cột sticky bên phải. Điện thoại: một mục gập ở cuối trang (không chiếm màn hình trước nội dung).
 * Chỉ nhận dữ liệu đã qua cổng lõi (cùng nguồn với mục lục): không `studentId`, không nội dung bài. Bài khoá ⇒ dòng không bấm được kèm lý do thật.
 */
function Danh({ courseId, bai, hienTai, hetHan }: { courseId: string; bai: readonly BaiTrongKhoaHocVien[]; hienTai: string; hetHan: boolean }) {
  const chuong = nhomTheoChuong(bai);
  return (
    <div className="flex flex-col gap-4">
      {chuong.map((c) => (
        <section key={c.tieuDe} className="flex flex-col gap-1.5" aria-label={c.tieuDe}>
          <h3 className="m-0 text-[12px] font-bold uppercase tracking-[0.06em] text-muted-foreground">{c.tieuDe}</h3>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {c.bai.map((b) => {
              const laHienTai = b.stableId === hienTai;
              const noi = (
                <>
                  <TrangThaiBai b={b} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="break-words text-[14px] font-semibold leading-5">{b.title}</span>
                    {!b.mo.mo && !hetHan ? <span className="text-[12px] text-[var(--sr-ink-muted)]">{nhanBaiKhongMo(b.mo.lyDo)}</span> : null}
                  </span>
                </>
              );
              return (
                <li key={b.stableId}>
                  {b.mo.mo ? (
                    <Link
                      href={`/portal/hoc-online/${courseId}/bai/${encodeURIComponent(b.stableId)}`}
                      aria-current={laHienTai ? "page" : undefined}
                      data-testid={laHienTai ? "ds-bai-hien-tai" : "ds-bai-mo"}
                      className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-foreground no-underline hover:bg-muted ${laHienTai ? "bg-muted ring-1 ring-[var(--sr-orange)]" : ""}`}
                    >
                      {noi}
                    </Link>
                  ) : (
                    <div data-testid="ds-bai-khoa" className="flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 opacity-70">
                      {noi}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function DanhSachBaiBenCanh({ courseId, bai, hienTai, hetHan }: { courseId: string; bai: readonly BaiTrongKhoaHocVien[]; hienTai: string; hetHan: boolean }) {
  if (bai.length === 0) return null;
  return (
    <>
      <aside
        aria-label="Các bài trong khoá"
        data-testid="ds-bai-desktop"
        className="hidden rounded-2xl border border-border bg-card p-3 lg:sticky lg:top-4 lg:block lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto"
      >
        <h2 className="m-0 mb-3 px-3 text-[14px] font-extrabold">Các bài trong khoá</h2>
        <Danh courseId={courseId} bai={bai} hienTai={hienTai} hetHan={hetHan} />
      </aside>
      <details data-testid="ds-bai-mobile" className="rounded-2xl border border-border bg-card p-3 lg:hidden">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-2 text-[14px] font-extrabold">
          <ListChecks className="size-5" aria-hidden="true" />
          Các bài trong khoá ({bai.length})
        </summary>
        <div className="mt-3">
          <Danh courseId={courseId} bai={bai} hienTai={hienTai} hetHan={hetHan} />
        </div>
      </details>
    </>
  );
}
