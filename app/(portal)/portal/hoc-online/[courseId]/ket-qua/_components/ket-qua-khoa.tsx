import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { NHAN_LOAI_BAI, type KetQuaBaiView } from "@/lib/portal/hoc-online-thuan";

/**
 * «Kết quả» của con ở MỘT khoá: các lượt làm từng bài kiểm tra. Chỉ vẽ đúng thứ lõi đã cho xem (bài khoá xem lại ⇒ lõi trả CHỈ điểm + đạt/không ⇒ không có dòng đúng/sai);
 * không đề, không bài làm, không đáp án. Khoá hết hạn vẫn xem được lịch sử (D23) nhưng không xem lại nội dung bài.
 */
export function KetQuaKhoa({ courseId, tenKhoa, tenCon, hetHan, bai }: { courseId: string; tenKhoa: string; tenCon: string; hetHan: boolean; bai: readonly KetQuaBaiView[] }) {
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4">
      <Link href={`/portal/hoc-online/${courseId}`} className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-[var(--sr-purple-text)] hover:underline">
        <ChevronLeft className="size-4" aria-hidden="true" />
        Mục lục khoá
      </Link>
      <header className="flex flex-col gap-1.5">
        <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--sr-orange-text)]">Kết quả của {tenCon || "con"}</span>
        <h1 className="break-words font-display text-[26px] font-extrabold leading-[32px]">{tenKhoa}</h1>
      </header>

      {hetHan ? (
        <p role="status" className="m-0 rounded-xl bg-muted px-4 py-3 text-[14px] leading-[21px]" data-testid="ket-qua-het-han">
          Khoá đã hết hạn: ba mẹ vẫn xem được lịch sử kết quả, nhưng không xem lại nội dung bài.
        </p>
      ) : null}

      {bai.length === 0 ? (
        <div className="rounded-[18px] border-2 border-dashed border-border px-5 py-8 text-center" data-testid="ket-qua-trong">
          <div className="text-base font-bold">Khoá này chưa có bài kiểm tra nào</div>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {bai.map((b) => (
            <li key={b.stableId}>
              <article className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5" data-testid="ket-qua-bai">
                <div className="flex flex-col gap-0.5">
                  <h2 className="m-0 break-words text-[17px] font-bold leading-6">{b.title}</h2>
                  <span className="text-[12px] text-[var(--sr-ink-muted)]">{[b.chapterTitle, NHAN_LOAI_BAI[b.kind] ?? b.kind].join(" · ")}</span>
                </div>
                {b.trangThai === "chua-lam" ? (
                  <p className="m-0 text-[14px] text-[var(--sr-ink-muted)]" data-testid="ket-qua-chua-lam">
                    Con chưa làm bài này.
                  </p>
                ) : b.trangThai === "khong-xem-duoc" ? (
                  <p className="m-0 text-[14px] text-[var(--sr-ink-muted)]" data-testid="ket-qua-khong-xem">
                    {b.thongBao}
                  </p>
                ) : (
                  <ol className="m-0 flex list-none flex-col gap-2 p-0">
                    {b.luot.map((l) => (
                      <li key={l.soLuot} className="flex flex-col gap-1 rounded-xl bg-muted/60 px-3.5 py-2.5" data-testid="ket-qua-luot">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                          <span className="font-bold">Lượt {l.soLuot}</span>
                          <span className="text-[var(--sr-ink-muted)]">
                            {l.nhan}
                            {l.nopLuc ? ` · nộp ${l.nopLuc}` : ""}
                          </span>
                        </div>
                        {l.diem !== null ? (
                          <div className="flex flex-wrap items-baseline gap-x-3 text-[15px]">
                            <span className="text-[22px] font-extrabold tabular-nums">{l.diem}%</span>
                            {l.dat === true ? <span className="font-bold text-[var(--sr-success,#15803d)]">Đạt</span> : l.dat === false ? <span className="font-bold text-[var(--sr-danger,#b91c1c)]">Chưa đạt</span> : null}
                            {l.dungSai ? (
                              <span className="text-[13px] text-[var(--sr-ink-muted)]">
                                Đúng {l.dungSai.dung}/{l.dungSai.tong} câu
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                )}
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
