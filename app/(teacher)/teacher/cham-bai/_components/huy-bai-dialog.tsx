"use client";

// huy-bai-dialog.tsx — nút "Xoá bài" / "Huỷ giao" trên từng dòng bài đã giao (02/01/2027). Luật: lib/assignments/huy-bai-giao.ts.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { huyBaiDaGiaoAction } from "../_actions";

export function HuyBaiDialog({
  assignmentId,
  title,
  className,
  daNop,
}: {
  assignmentId: string;
  title: string;
  /** Tên lớp — hiện trong hộp xác nhận để GV không huỷ nhầm lớp. */
  className?: string;
  daNop: number;
}) {
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const [pending, start] = useTransition();
  const nhan = daNop > 0 ? "Huỷ giao" : "Xoá bài";

  function xacNhan() {
    start(async () => {
      const kq = await huyBaiDaGiaoAction({ assignmentId });
      if (!kq.ok) {
        toast.error(kq.error);
        return;
      }
      toast.success(kq.ket === "DA_XOA" ? "Đã xoá bài giao" : `Đã huỷ giao — giữ lại ${kq.soBaiNop} bài học viên đã nộp`);
      setMo(false);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setMo(true)}
        aria-label={`${nhan}: ${title}`}
        className="inline-flex items-center gap-1.5 rounded-sm text-sm font-semibold text-state-danger outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Trash2 className="h-4 w-4" aria-hidden />
        {nhan}
      </button>
      <Dialog open={mo} onOpenChange={(v) => !pending && setMo(v)}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{daNop > 0 ? "Huỷ giao bài này?" : "Xoá bài đã giao?"}</DialogTitle>
            <DialogDescription>
              {title}
              {className ? ` · ${className}` : ""}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-foreground">
            {daNop > 0
              ? `Đã có ${daNop} học viên nộp. Bài sẽ ẩn khỏi lớp và cổng phụ huynh; bài làm và điểm của các em đã nộp vẫn được giữ. Không mở lại được, nhưng bạn giao lại đề này được.`
              : "Chưa có học viên nào nộp. Bài sẽ biến mất khỏi lớp và cổng phụ huynh. Đầu bài trong kho vẫn còn, bạn giao lại được."}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMo(false)} disabled={pending}>
              Đóng
            </Button>
            <Button variant="destructive" onClick={xacNhan} disabled={pending}>
              {pending ? "Đang xử lý…" : nhan}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
