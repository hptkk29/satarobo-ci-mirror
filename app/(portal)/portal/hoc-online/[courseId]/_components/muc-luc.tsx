import Link from "next/link";
import { ChevronLeft, CheckCircle2, Circle, CircleDot, Lock } from "lucide-react";
import type { BaiTrongKhoaHocVien } from "@/lib/elearning-online/hoc-tap";
import type { TienDoKhoa } from "@/lib/elearning-online/tien-do";
import { NHAN_LOAI_BAI, nhanBaiKhongMo, nhomTheoChuong } from "@/lib/portal/hoc-online-thuan";

const phut = (giay: number | null) => (giay && giay > 0 ? `${Math.max(1, Math.round(giay / 60))} phút` : null);

export function TrangThaiBai({ b }: { b: BaiTrongKhoaHocVien }) {
  if (b.trangThai === "COMPLETED") return <CheckCircle2 className="size-5 flex-none text-[var(--sr-success,#15803d)]" aria-label="Đã xong" />;
  if (b.trangThai === "IN_PROGRESS") return <CircleDot className="size-5 flex-none text-[var(--sr-orange-text)]" aria-label="Đang học" />;
  if (!b.mo.mo) return <Lock className="size-5 flex-none text-muted-foreground" aria-label="Chưa mở" />;
  return <Circle className="size-5 flex-none text-muted-foreground" aria-label="Chưa học" />;
}

/**
 * Mục lục khoá của con. Bài mở được ⇒ liên kết; bài khoá (tuần tự / hết hạn) ⇒ dòng không bấm được kèm lý do thật. Khoá hết hạn: chỉ tiến độ, KHÔNG liên kết bài nào.
 * Chỉ nhận dữ liệu đã qua cổng lõi; không có `studentId`, không có nội dung bài.
 */
export function MucLuc({
  courseId,
  tenKhoa,
  tenCon,
  hetHan,
  tienDo,
  bai,
  tiepTuc,
}: {
  courseId: string;
  tenKhoa: string;
  tenCon: string;
  hetHan: boolean;
  tienDo: TienDoKhoa;
  bai: readonly BaiTrongKhoaHocVien[];
  tiepTuc: { stableId: string; dangHoc: boolean } | null;
}) {
  const chuong = nhomTheoChuong(bai);
  const lienKet = (stableId: string) => `/portal/hoc-online/${courseId}/bai/${encodeURIComponent(stableId)}`;
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4">
      <Link href="/portal/hoc-online" className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-[var(--sr-purple-text)] hover:underline">
        <ChevronLeft className="size-4" aria-hidden="true" />
        Khoá học online
      </Link>
      <header className="flex flex-col gap-1.5">
        <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--sr-orange-text)]">Khoá của {tenCon || "con"}</span>
        <h1 className="break-words font-display text-[26px] font-extrabold leading-[32px]">{tenKhoa}</h1>
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-[var(--sr-ink-muted)]">
            {tienDo.tongBaiBatBuoc > 0 ? `${tienDo.daXongBatBuoc}/${tienDo.tongBaiBatBuoc} bài bắt buộc` : "Chưa có bài bắt buộc"}
          </span>
          <span className="font-bold tabular-nums">{tienDo.hoanThanh ? "Đã hoàn thành khoá" : `${tienDo.phanTram}%`}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={tienDo.phanTram} aria-label="Tiến độ khoá">
          <div className="h-full rounded-full bg-[var(--sr-orange)]" style={{ width: `${tienDo.phanTram}%` }} />
        </div>
      </header>

      {hetHan ? (
        <p role="status" className="m-0 rounded-xl bg-muted px-4 py-3 text-[14px] leading-[21px]" data-testid="muc-luc-het-han">
          Khoá đã hết hạn: ba mẹ chỉ xem được tiến độ và kết quả, chưa mở được nội dung bài. Ba mẹ liên hệ trung tâm nếu muốn gia hạn.
        </p>
      ) : tiepTuc ? (
        <Link
          href={lienKet(tiepTuc.stableId)}
          data-testid="muc-luc-tiep-tuc"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--sr-orange)] px-5 text-[15px] font-bold text-[var(--sr-on-orange)] no-underline hover:opacity-90 sm:w-fit"
        >
          {tiepTuc.dangHoc ? "Tiếp tục bài đang học" : "Bắt đầu học"}
        </Link>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Link href={`/portal/hoc-online/${courseId}/ket-qua`} className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground no-underline hover:bg-muted">
          Kết quả các bài kiểm tra
        </Link>
        <Link href="/portal/hoc-online/chung-nhan" className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground no-underline hover:bg-muted">
          Chứng nhận
        </Link>
      </div>

      {bai.length === 0 ? (
        <div className="rounded-[18px] border-2 border-dashed border-border px-5 py-8 text-center text-[15px] font-bold" data-testid="muc-luc-trong">
          Khoá chưa có bài học nào.
        </div>
      ) : (
        chuong.map((c) => (
          <section key={c.tieuDe} className="flex flex-col gap-2" aria-label={c.tieuDe}>
            <h2 className="m-0 text-[13px] font-bold uppercase tracking-[0.06em] text-muted-foreground">{c.tieuDe}</h2>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {c.bai.map((b) => {
                const noi = (
                  <>
                    <TrangThaiBai b={b} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="break-words text-[15px] font-bold leading-[21px]">{b.title}</span>
                      <span className="text-[12px] text-[var(--sr-ink-muted)]">
                        {[NHAN_LOAI_BAI[b.kind] ?? b.kind, phut(b.durationSec), b.required ? "Bắt buộc" : null, b.trangThai === "IN_PROGRESS" && b.percent > 0 ? `đã học ${b.percent}%` : null].filter(Boolean).join(" · ")}
                      </span>
                      {!b.mo.mo && !hetHan ? <span className="text-[12px] font-semibold text-[var(--sr-ink-muted)]">{nhanBaiKhongMo(b.mo.lyDo)}</span> : null}
                    </span>
                  </>
                );
                return (
                  <li key={b.stableId}>
                    {b.mo.mo ? (
                      <Link href={lienKet(b.stableId)} data-testid="muc-luc-bai-mo" className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-foreground no-underline hover:bg-muted">
                        {noi}
                      </Link>
                    ) : (
                      <div data-testid="muc-luc-bai-khoa" className="flex min-h-14 items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-4 py-3 opacity-80">
                        {noi}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
