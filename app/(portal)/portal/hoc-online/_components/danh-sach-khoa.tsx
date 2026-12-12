import Link from "next/link";
import { Award, BookOpenCheck, Clock } from "lucide-react";
import { SATA_ROBO_PHONE } from "@/lib/locations";
import type { KhoaView } from "@/lib/portal/hoc-online-thuan";

const MAU_HAN: Record<KhoaView["han"]["muc"], string> = {
  tot: "bg-[var(--sr-tint-green,#e8f7ee)] text-[var(--sr-success,#15803d)]",
  "vo-han": "bg-[var(--sr-tint-green,#e8f7ee)] text-[var(--sr-success,#15803d)]",
  sap: "bg-[#fff1e4] text-[#c2570c]",
  het: "bg-muted text-muted-foreground",
};

/**
 * «Khoá online của con» — danh sách khoá + trạng thái hạn. Server component (không state). Dữ liệu là `KhoaView` (đã bỏ khoá R2 của ảnh bìa).
 * Không có khoá ⇒ khối «chưa có» thật, KHÔNG dữ liệu mẫu. Mua/gia hạn thuộc luồng đơn hàng riêng: ở đây chỉ chỉ đường liên hệ trung tâm.
 */
export function DanhSachKhoa({ tenCon, soCon, khoa }: { tenCon: string; soCon: number; khoa: readonly KhoaView[] }) {
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4">
      <header className="flex flex-col gap-1.5">
        <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--sr-orange-text)]">Học online</span>
        <h1 className="font-display text-[28px] font-extrabold leading-[34px]">Khoá học online của {tenCon || "con"}</h1>
        <p className="text-sm leading-[22px] text-[var(--sr-ink-muted)]">
          Xem tiến độ và vào học từng bài.
          {soCon > 1 ? " Ba mẹ đổi con ở mục chọn con trên menu để xem khoá của bé khác." : ""}
        </p>
      </header>

      <Link
        href="/portal/hoc-online/chung-nhan"
        className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground hover:bg-muted"
      >
        <Award className="size-4" aria-hidden="true" />
        Chứng nhận của con
      </Link>

      {khoa.length === 0 ? (
        <div className="rounded-[18px] border-2 border-dashed border-border px-5 py-8 text-center" data-testid="hoc-online-trong">
          <div className="text-base font-bold">Con chưa có khoá học online nào</div>
          <div className="mt-1.5 text-[13px] leading-[19px] text-[var(--sr-ink-muted)]">
            Khi trung tâm cấp quyền học một khoá online cho con, khoá sẽ hiện ở đây. Ba mẹ cần hỗ trợ xin gọi{" "}
            <a href={`tel:${SATA_ROBO_PHONE.tho}`} className="font-bold text-[var(--sr-purple-text)]">
              {SATA_ROBO_PHONE.hien}
            </a>
            .
          </div>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {khoa.map((k) => (
            <li key={k.courseId}>
              <article className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5" data-testid="hoc-online-khoa">
                <div className="flex items-start gap-3">
                  <span aria-hidden="true" className="flex size-11 flex-none items-center justify-center rounded-xl bg-[var(--sr-tint-purple)] text-[var(--sr-purple-text)]">
                    <BookOpenCheck className="size-5" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h2 className="break-words text-lg font-bold leading-6">{k.name}</h2>
                    <span className="text-xs text-[var(--sr-ink-muted)]">Mã khoá {k.code}</span>
                    <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-bold ${MAU_HAN[k.han.muc]}`} data-testid="hoc-online-han">
                      <Clock className="size-3.5" aria-hidden="true" />
                      {k.han.nhan}
                    </span>
                  </div>
                </div>

                {k.tienDo ? (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-[var(--sr-ink-muted)]">
                        {k.tienDo.tong > 0 ? `${k.tienDo.daXong}/${k.tienDo.tong} bài bắt buộc` : "Chưa có bài bắt buộc"}
                      </span>
                      <span className="font-bold tabular-nums">{k.tienDo.hoanThanh ? "Đã hoàn thành" : `${k.tienDo.phanTram}%`}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={k.tienDo.phanTram} aria-label="Tiến độ khoá">
                      <div className="h-full rounded-full bg-[var(--sr-orange)]" style={{ width: `${k.tienDo.phanTram}%` }} />
                    </div>
                  </div>
                ) : (
                  <p className="m-0 text-[13px] text-[var(--sr-ink-muted)]">Khoá chưa phát hành nội dung.</p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  {/* Khoá chưa phát hành (tienDo === null): mục lục và kết quả đều 404 ⇒ KHÔNG vẽ liên kết chết. */}
                  {k.tienDo ? (
                    <>
                      <Link
                        href={`/portal/hoc-online/${k.courseId}`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--sr-orange)] px-5 text-sm font-bold text-[var(--sr-on-orange)] no-underline hover:opacity-90"
                      >
                        {k.hetHan ? "Xem tiến độ" : "Vào học"}
                      </Link>
                      <Link
                        href={`/portal/hoc-online/${k.courseId}/ket-qua`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground no-underline hover:bg-muted"
                      >
                        Kết quả
                      </Link>
                    </>
                  ) : null}
                  {k.hetHan && k.choPhepGiaHan ? (
                    <span className="text-[13px] text-[var(--sr-ink-muted)]">Muốn học tiếp? Ba mẹ liên hệ trung tâm để gia hạn.</span>
                  ) : null}
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
