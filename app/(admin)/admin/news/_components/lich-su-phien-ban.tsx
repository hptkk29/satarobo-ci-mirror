"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { khoiPhucPhienBan } from "../_actions";

export type PhienBanRow = { version: number; title: string; changeNote: string | null; createdAt: string; by: string };

export function LichSuPhienBan({ id, rows, current, duocKhoiPhuc }: { id: string; rows: PhienBanRow[]; current: number; duocKhoiPhuc: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [loi, setLoi] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      {loi && <p className="text-sm text-state-danger-ink">{loi}</p>}
      <ul className="divide-y divide-border rounded-lg border border-border text-sm">
        {rows.map((r) => (
          <li key={r.version} className="flex items-center justify-between gap-2 p-2">
            <span>
              <b>v{r.version}</b>
              {r.version === current ? " (hiện tại)" : ""} · {r.createdAt} · {r.by}
              {r.changeNote ? <span className="text-muted-foreground"> — {r.changeNote}</span> : null}
            </span>
            {duocKhoiPhuc && r.version !== current && (
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const kq = await khoiPhucPhienBan(id, r.version);
                    if (!kq.ok) setLoi(kq.error);
                    else router.refresh();
                  })
                }
                className="rounded border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-50"
              >
                Khôi phục
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
