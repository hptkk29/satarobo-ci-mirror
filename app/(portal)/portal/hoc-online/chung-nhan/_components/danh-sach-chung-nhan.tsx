import Link from "next/link";
import { Award, ChevronLeft, Download } from "lucide-react";
import { SATA_ROBO_PHONE } from "@/lib/locations";
import type { ChungNhanView } from "@/lib/portal/hoc-online-thuan";

/**
 * «Chứng nhận của con» — chứng nhận Online đã cấp. Chỉ bản CÒN HIỆU LỰC có nút tải PDF (route PDF sẵn có, chỉ trả cho phụ huynh CỦA CHÍNH học viên đó);
 * bản đã thu hồi hiện nhãn, không có đường tải. Không có chứng nhận ⇒ khối «chưa có» thật.
 */
export function DanhSachChungNhan({ tenCon, ds, taiDuoc }: { tenCon: string; ds: readonly ChungNhanView[]; taiDuoc: boolean }) {
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4">
      <Link href="/portal/hoc-online" className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-[var(--sr-purple-text)] hover:underline">
        <ChevronLeft className="size-4" aria-hidden="true" />
        Khoá học online
      </Link>
      <header className="flex flex-col gap-1.5">
        <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--sr-orange-text)]">Học online</span>
        <h1 className="font-display text-[28px] font-extrabold leading-[34px]">Chứng nhận của {tenCon || "con"}</h1>
      </header>

      {ds.length === 0 ? (
        <div className="rounded-[18px] border-2 border-dashed border-border px-5 py-8 text-center" data-testid="chung-nhan-trong">
          <div className="text-base font-bold">Con chưa có chứng nhận nào</div>
          <div className="mt-1.5 text-[13px] leading-[19px] text-[var(--sr-ink-muted)]">
            Chứng nhận được cấp khi con hoàn thành khoá đủ điều kiện. Ba mẹ cần hỗ trợ xin gọi{" "}
            <a href={`tel:${SATA_ROBO_PHONE.tho}`} className="font-bold text-[var(--sr-purple-text)]">
              {SATA_ROBO_PHONE.hien}
            </a>
            .
          </div>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {ds.map((c) => (
            <li key={c.code}>
              <article className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-5" data-testid="chung-nhan">
                <div className="flex items-start gap-3">
                  <span aria-hidden="true" className="flex size-11 flex-none items-center justify-center rounded-xl bg-[#fff1e4] text-[#c2570c]">
                    <Award className="size-5" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <h2 className="m-0 break-words text-[17px] font-bold leading-6">{c.tenKhoa}</h2>
                    <span className="text-[12px] text-[var(--sr-ink-muted)]">
                      Mã chứng nhận {c.maHienThi} · cấp {c.capLuc}
                      {c.diem !== null ? ` · điểm ${c.diem}` : ""}
                    </span>
                  </div>
                </div>
                {c.duongTai && !taiDuoc ? (
                  <p className="m-0 text-[13px] font-semibold text-[var(--sr-ink-muted)]" data-testid="chung-nhan-pdf-tam-tat">
                    Bản PDF chưa tải được lúc này. Ba mẹ liên hệ trung tâm để nhận bản chứng nhận.
                  </p>
                ) : c.duongTai ? (
                  <a
                    href={c.duongTai}
                    data-testid="chung-nhan-tai"
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--sr-orange)] px-5 text-[15px] font-bold text-[var(--sr-on-orange)] no-underline hover:opacity-90 sm:w-fit"
                  >
                    <Download className="size-4" aria-hidden="true" />
                    Tải chứng nhận (PDF)
                  </a>
                ) : (
                  <p className="m-0 text-[13px] font-semibold text-[var(--sr-ink-muted)]" data-testid="chung-nhan-thu-hoi">
                    Chứng nhận này đã được thu hồi nên không còn giá trị. Ba mẹ liên hệ trung tâm để biết thêm.
                  </p>
                )}
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
