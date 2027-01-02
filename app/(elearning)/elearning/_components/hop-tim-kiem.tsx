"use client";

import { useRef, useState, useTransition } from "react";
import { Award, BookOpen, FileText, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { coTheTim, danhDauKhop, lamSachTuKhoa, TAB_TIM_KIEM, theoTab, type LoaiKetQua, type TabTim } from "@/lib/elearning/tim-kiem-pure";
import { timKiemNhanhAction, type KetQuaTimNhanh } from "../tim-kiem/_actions";
import { LienKet } from "./lien-ket";

/**
 * HỘP TÌM KIẾM NHANH (Figma 311:4252): kính lúp ở thanh trên mở hộp thoại, gõ ≥ 2 chữ thì tìm khoá · bài học · chứng nhận CỦA MÌNH, chia tab,
 * ↑/↓ chọn dòng, Enter mở, Esc đóng. Dữ liệu đến từ MỘT Server Action chỉ-đọc dùng chung nguồn với trang `/elearning/tim-kiem` (xem `_actions.ts`).
 *
 * Mỗi kết quả là liên kết THẬT (`LienKet`): ở trang một bài (`toanTrang`) nó là `<a href>` tải trang đầy đủ để bộ đo đọc/xem kịp gửi nhịp cuối —
 * không dùng `router.push`. Nút kính lúp luôn có đường dự phòng: «Xem tất cả kết quả» sang trang đầy đủ.
 * Không có `useEffect` lấy dữ liệu: tìm chạy trong trình xử lý gõ phím (có chờ 250 ms), kết quả đến sau KHÔNG đè kết quả mới hơn.
 */
const ICON: Record<LoaiKetQua, typeof BookOpen> = { khoa: BookOpen, bai: FileText, "chung-nhan": Award };
const NHAN_LOAI: Record<LoaiKetQua, string> = { khoa: "Khoá", bai: "Bài học", "chung-nhan": "Chứng nhận" };
export const CHO_GO_MS = 250;

export function HopTimKiem({ toanTrang = false, className }: { toanTrang?: boolean; className?: string }) {
  const [mo, setMo] = useState(false);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<TabTim>("tat-ca");
  const [kq, setKq] = useState<Extract<KetQuaTimNhanh, { ok: true }> | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangTim, chuyen] = useTransition();
  const [chon, setChon] = useState(0);
  const hen = useRef<ReturnType<typeof setTimeout> | null>(null);
  const luot = useRef(0);
  const danhSach = useRef<HTMLUListElement | null>(null);

  const datLai = () => {
    if (hen.current) clearTimeout(hen.current);
    luot.current += 1;
    setQ("");
    setTab("tat-ca");
    setKq(null);
    setLoi(null);
    setChon(0);
  };

  const gõ = (v: string) => {
    setQ(v);
    setChon(0);
    if (hen.current) clearTimeout(hen.current);
    const sach = lamSachTuKhoa(v);
    const toi = ++luot.current;
    if (!coTheTim(sach)) {
      setKq(null);
      setLoi(null);
      return;
    }
    hen.current = setTimeout(() => {
      chuyen(async () => {
        const r = await timKiemNhanhAction({ q: sach });
        if (toi !== luot.current) return; // đã gõ tiếp ⇒ bỏ kết quả cũ
        if (r.ok) {
          setKq(r);
          setLoi(null);
        } else {
          setKq(null);
          setLoi(r.loi);
        }
      });
    }, CHO_GO_MS);
  };

  const hien = kq ? theoTab(kq.ds, tab) : [];
  const batDau = lamSachTuKhoa(q);
  const duDai = coTheTim(batDau);

  const phim = (e: React.KeyboardEvent) => {
    if (hien.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setChon((c) => (c + 1) % hien.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setChon((c) => (c - 1 + hien.length) % hien.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      danhSach.current?.querySelectorAll<HTMLAnchorElement>("a")[Math.min(chon, hien.length - 1)]?.click();
    }
  };

  return (
    <Dialog
      open={mo}
      onOpenChange={(v) => {
        setMo(v);
        if (!v) datLai();
      }}
    >
      <DialogTrigger
        aria-label="Tìm trong khoá của tôi"
        className={cn(
          "inline-flex size-10 items-center justify-center rounded-[10px] text-[color:var(--el-text2)] outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <Search className="size-5" strokeWidth={1.5} aria-hidden />
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="top-[12vh] -translate-y-0 grid-cols-[minmax(0,1fr)] gap-0 rounded-2xl p-4 sm:max-w-[560px]"
      >
        <DialogTitle className="sr-only">Tìm kiếm</DialogTitle>
        <DialogDescription className="sr-only">Tìm khoá, bài học và chứng nhận của bạn. Dùng phím mũi tên để chọn, Enter để mở, Esc để đóng.</DialogDescription>

        <div className="flex h-11 items-center gap-2.5 rounded-xl border-[1.5px] border-primary bg-card px-3">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            autoFocus
            value={q}
            onChange={(e) => gõ(e.target.value)}
            onKeyDown={phim}
            type="search"
            aria-controls="hop-tim-kq"
            aria-activedescendant={hien.length > 0 ? `hop-tim-${Math.min(chon, hien.length - 1)}` : undefined}
            aria-label="Tìm khoá, bài học, chứng nhận"
            placeholder="Tìm khoá, bài học, chứng nhận"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
          <kbd className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">Esc</kbd>
        </div>

        {duDai && kq ? (
          <div role="tablist" aria-label="Loại kết quả" className="mt-3 flex gap-1 overflow-x-auto border-b border-border">
            {TAB_TIM_KIEM.map((t) => {
              const dang = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={dang}
                  onClick={() => {
                    setTab(t.id);
                    setChon(0);
                  }}
                  className={cn(
                    "-mb-px inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    dang ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.nhan}
                  <span className="rounded-full bg-muted px-1.5 text-[11px] tabular-nums">{kq.dem[t.id]}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="mt-2 min-h-[72px]" aria-live="polite">
          {loi ? (
            <p role="alert" className="px-2 py-6 text-center text-sm text-state-danger-ink">{loi}</p>
          ) : !duDai ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              {batDau === "" ? "Gõ ít nhất 2 chữ để tìm theo tên khoá, bài học hoặc chứng nhận." : "Từ khoá quá ngắn — gõ ít nhất 2 chữ."}
            </p>
          ) : !kq ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">{dangTim ? "Đang tìm…" : "Đang chờ bạn gõ xong…"}</p>
          ) : hien.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">Không tìm thấy “{kq.q}” trong khoá, bài học hay chứng nhận của bạn.</p>
          ) : (
            <>
              <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Tìm trong khoá của tôi</p>
              <ul id="hop-tim-kq" ref={danhSach} aria-label="Kết quả" className="max-h-[360px] overflow-y-auto">
                {hien.map((k, i) => {
                  const Icon = ICON[k.loai];
                  return (
                    <li key={k.id}>
                      <LienKet
                        id={`hop-tim-${i}`}
                        aria-current={i === chon ? "true" : undefined}
                        href={k.href}
                        toanTrang={toanTrang}
                        onMouseEnter={() => setChon(i)}
                        className={cn(
                          "flex min-h-14 items-center gap-3 rounded-lg px-2.5 py-2 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                          i === chon ? "bg-primary-soft" : "hover:bg-muted",
                        )}
                      >
                        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-ink">
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-foreground">
                            {danhDauKhop(k.tieuDe, kq.q).map((d, j) =>
                              d.khop ? (
                                <mark key={j} className="rounded-sm bg-state-warning-soft px-0.5 text-state-warning-ink">
                                  {d.chu}
                                </mark>
                              ) : (
                                <span key={j}>{d.chu}</span>
                              ),
                            )}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {NHAN_LOAI[k.loai]}
                            {k.nguCanh ? ` · ${k.nguCanh}` : ""}
                          </span>
                        </span>
                      </LienKet>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>Chỉ tìm trong khoá được giao cho bạn.</span>
          {duDai ? (
            <LienKet
              href={`/elearning/tim-kiem?q=${encodeURIComponent(batDau)}`}
              toanTrang={toanTrang}
              className="rounded font-medium text-primary-ink underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              Xem tất cả kết quả
            </LienKet>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
