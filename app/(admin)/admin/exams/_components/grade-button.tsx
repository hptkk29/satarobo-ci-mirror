"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gavel } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CauChoChamDto } from "@/lib/lms/cham-tay";
import { gradeAttempt, layCauChoCham } from "../_actions";

type NhapDiem = { diem: string; ghiChu: string };

/** MOBILE-25 — chốt điểm một lượt: còn câu chờ thì người chấm nhập điểm từng câu; không có nút nào «tự chấm» câu đang chờ. */
export function GradeButton({ attemptId, trangThai }: { attemptId: string; trangThai: "IN_PROGRESS" | "SUBMITTED" | "GRADED" | "REVIEWED" }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [cauCho, setCauCho] = useState<CauChoChamDto[] | null>(null);
  const [nhap, setNhap] = useState<Record<string, NhapDiem>>({});
  const [loi, setLoi] = useState<string | null>(null);
  const choCham = trangThai === "SUBMITTED";

  async function chot(diem?: Parameters<typeof gradeAttempt>[1]) {
    const res = await gradeAttempt(attemptId, diem);
    if (!res.ok) {
      setLoi(res.error);
      toast.error(res.error);
      return;
    }
    setCauCho(null);
    toast.success("Đã chốt điểm");
    router.refresh();
  }

  function bam() {
    setLoi(null);
    startTransition(async () => {
      if (!choCham) return chot();
      const res = await layCauChoCham(attemptId);
      if (!res.ok) {
        setLoi(res.error);
        toast.error(res.error);
        return;
      }
      const ds = res.data ?? [];
      if (ds.length === 0) return chot();
      setNhap({});
      setCauCho(ds);
    });
  }

  function gui() {
    if (!cauCho) return;
    setLoi(null);
    const diem: { examQuestionId: string; diem: number; ghiChu: string }[] = [];
    for (const c of cauCho) {
      const chu = (nhap[c.examQuestionId]?.diem ?? "").trim().replace(",", ".");
      const so = Number(chu);
      // Ô để trống KHÔNG phải điểm 0: người chấm phải tự gõ.
      if (chu === "" || !(so >= 0 && so <= c.toiDa)) {
        setLoi(`Câu ${c.thuTu}: nhập điểm từ 0 đến ${c.toiDa}`);
        return;
      }
      diem.push({ examQuestionId: c.examQuestionId, diem: so, ghiChu: nhap[c.examQuestionId]?.ghiChu ?? "" });
    }
    startTransition(() => chot(diem));
  }

  const dat = (id: string, o: Partial<NhapDiem>) => setNhap((s) => ({ ...s, [id]: { ...(s[id] ?? { diem: "", ghiChu: "" }), ...o } }));

  return (
    <>
      <button
        type="button"
        onClick={bam}
        disabled={pending || trangThai === "IN_PROGRESS"}
        className="inline-flex items-center gap-1 rounded-md border border-primary bg-card px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary-soft disabled:opacity-40"
      >
        <Gavel className="h-3.5 w-3.5" />
        {pending ? "Đang xử lý..." : choCham || trangThai === "IN_PROGRESS" ? "Chấm & chốt điểm" : "Cộng lại điểm"}
      </button>
      {loi && !cauCho && (
        <span className="ml-2 text-xs text-state-danger-ink" title={loi}>
          (lỗi)
        </span>
      )}

      <Dialog open={cauCho !== null} onOpenChange={(o) => !o && !pending && setCauCho(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto text-left sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Chấm câu đang chờ ({cauCho?.length ?? 0})</DialogTitle>
            <DialogDescription>Nhập điểm cho mọi câu rồi chốt. Điểm các câu máy đã chấm giữ nguyên. Liên kết tệp và ảnh hết hạn sau vài phút — đóng rồi mở lại hộp này để lấy liên kết mới.</DialogDescription>
          </DialogHeader>
          <ol className="space-y-4">
            {cauCho?.map((c) => (
              <li key={c.examQuestionId} className="space-y-2 rounded-lg border border-border p-3">
                <p className="whitespace-pre-wrap break-words text-sm font-semibold text-foreground">
                  Câu {c.thuTu}. {c.deBai}
                </p>
                <p className="text-xs text-muted-foreground">{c.lyDo}</p>
                <p className="whitespace-pre-wrap break-words rounded-md bg-muted p-2 text-sm text-foreground">{c.traLoi}</p>
                {c.dapAn && (
                  <p className="whitespace-pre-wrap break-words text-xs text-muted-foreground">
                    <span className="font-semibold">Đáp án trong đề của lượt:</span>
                    {"\n"}
                    {c.dapAn}
                  </p>
                )}
                {c.lienKet.length > 0 && (
                  <ul className="space-y-1 text-sm">
                    {c.lienKet.map((k, i) => (
                      <li key={i} className="break-all">
                        {k.url ? (
                          <a href={k.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-primary underline">
                            {k.nhan}
                          </a>
                        ) : (
                          <span className="text-state-danger-ink">{k.nhan} — chưa mở được (kho tệp chưa sẵn sàng hoặc tệp không còn)</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    inputMode="decimal"
                    aria-label={`Điểm câu ${c.thuTu}`}
                    placeholder="Điểm"
                    value={nhap[c.examQuestionId]?.diem ?? ""}
                    onChange={(e) => dat(c.examQuestionId, { diem: e.target.value })}
                    className="w-24"
                    disabled={pending}
                  />
                  <span className="text-sm text-muted-foreground">/ {c.toiDa}</span>
                </div>
                <Textarea
                  aria-label={`Ghi chú câu ${c.thuTu}`}
                  placeholder="Ghi chú cho học viên (không bắt buộc)"
                  rows={2}
                  value={nhap[c.examQuestionId]?.ghiChu ?? ""}
                  onChange={(e) => dat(c.examQuestionId, { ghiChu: e.target.value })}
                  disabled={pending}
                />
              </li>
            ))}
          </ol>
          {loi && (
            <p role="alert" className="text-sm text-state-danger-ink">
              {loi}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCauCho(null)} disabled={pending}>
              Đóng
            </Button>
            <Button type="button" onClick={gui} disabled={pending}>
              Chốt điểm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
