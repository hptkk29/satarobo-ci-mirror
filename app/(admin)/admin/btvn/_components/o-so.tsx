export const TH =
  "whitespace-nowrap px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground";

export function DaySo({ so }: { so: { nhan: string; gia: string; phu?: string; canhBao?: boolean }[] }) {
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {so.map((s) => (
        <div key={s.nhan} className="rounded-xl border border-border bg-card p-3">
          <div className="text-xs text-muted-foreground">{s.nhan}</div>
          <div className={`text-xl font-bold tabular-nums ${s.canhBao ? "text-state-warning-ink" : "text-foreground"}`}>
            {s.gia}
          </div>
          {s.phu && <div className="text-xs text-muted-foreground">{s.phu}</div>}
        </div>
      ))}
    </div>
  );
}

/** "12/20" kèm vạch tiến độ. Mẫu số 0 ⇒ gạch ngang, không vẽ 0% như thể có bài mà không ai làm. */
export function TiLe({ tu, mau }: { tu: number; mau: number }) {
  if (mau === 0) return <span className="text-sm text-muted-foreground">—</span>;
  const pt = Math.round((tu / mau) * 100);
  return (
    <div className="w-28">
      <div className="flex justify-between text-xs tabular-nums">
        <span className="font-semibold text-foreground">
          {tu}/{mau}
        </span>
        <span className="text-muted-foreground">{pt}%</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pt}%` }} />
      </div>
    </div>
  );
}

export const phanTram = (tu: number, mau: number) => (mau > 0 ? `${Math.round((tu / mau) * 100)}%` : "—");
