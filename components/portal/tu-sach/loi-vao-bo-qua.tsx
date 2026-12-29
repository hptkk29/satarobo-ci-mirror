import Link from "next/link";
import { ChevronRight, Gift } from "lucide-react";
import { DUONG_KHO_QUA, type BoTrongKho } from "@/lib/portal/kho-qua/hop-dong";

/**
 * Lối từ Tủ sách sang bộ quà Tủ sách (câu đố, trò chơi…) trong kho quà. Đã nhận ⇒ mở thẳng từng món; chưa ⇒ chỉ nêu tên món và dẫn tới kho để nhận.
 * KHÔNG vẽ tiến độ chơi: trò chơi chỉ nhớ màn đã qua trong localStorage của từng trình duyệt, máy chủ không biết.
 */
export function LoiVaoBoQua({ bo }: { bo: BoTrongKho }) {
  const coTroChoi = bo.mon.some((m) => m.loai === "choi");
  return (
    <section aria-labelledby="bo-qua-tu-sach" className="flex flex-col gap-4 rounded-[22px] border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="flex size-11 flex-none items-center justify-center rounded-2xl bg-[var(--sr-tint-orange,#ffe3c4)] text-[var(--sr-orange-text,#a5561a)]">
          <Gift className="size-6" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="bo-qua-tu-sach" className="text-xl font-bold leading-7">
              Câu đố và trò chơi: {bo.ten}
            </h2>
            <span className="rounded-full bg-[var(--sr-tint-purple,#f3eaf8)] px-2.5 py-1 text-xs font-bold text-[var(--sr-purple-text)]">{bo.duocCap ? "Đã nhận" : "Chưa nhận"}</span>
          </div>
          <p className="text-sm leading-[22px] text-[var(--sr-ink-muted)]">{bo.moTa}</p>
        </div>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(240px,100%),1fr))] gap-2">
        {bo.mon.map((m) => {
          const chu = (
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="text-sm leading-5">{m.ten}</b>
              <span className="text-xs text-[var(--sr-ink-muted)]">{m.quyMo}</span>
            </span>
          );
          return (
            <li key={m.id}>
              {bo.duocCap ? (
                <Link href={m.href} className="flex min-h-14 items-center gap-2 rounded-2xl border border-border px-3 py-2 text-foreground no-underline hover:bg-[var(--sr-tint-purple,#f3eaf8)]">
                  {chu}
                  <ChevronRight className="size-4 flex-none text-[var(--sr-purple-text)]" aria-hidden="true" />
                </Link>
              ) : (
                <div className="flex min-h-14 items-center rounded-2xl border border-dashed border-border px-3 py-2">{chu}</div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href={DUONG_KHO_QUA} className="inline-flex min-h-11 items-center rounded-xl bg-[var(--sr-purple,#620c8b)] px-4 text-sm font-bold text-white no-underline">
          {bo.duocCap ? "Mở kho quà" : bo.duongNhan ? "Nhận trong kho quà" : "Xem trong kho quà"}
        </Link>
        {bo.duocCap && coTroChoi ? (
          <span className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">Màn chơi đã qua được nhớ trên trình duyệt đang dùng, chưa theo tài khoản sang máy khác.</span>
        ) : null}
        {!bo.duocCap && !bo.duongNhan ? <span className="text-[13px] leading-5 text-[var(--sr-ink-muted)]">Bộ quà này đang tạm dừng nhận mới.</span> : null}
      </div>
    </section>
  );
}
