"use client";

// Nút "Chốt thiếu ảnh" — chỉ Quản trị tối cao thấy, và chỉ ở buổi còn thiếu ĐÚNG ảnh (`lib/lms/chot-thieu-anh.ts`).
// Máy chủ kiểm lại cả quyền lẫn lý do trong `chotBuoi`.
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { LY_DO_THIEU_ANH_TOI_THIEU, lyDoThieuAnhHopLe } from "@/lib/lms/chot-thieu-anh";
import { completeAttendanceSessionAction } from "../_actions";

export function ChotThieuAnhButton({
  sessionId,
  tenBuoi,
  soAnh,
  onXong,
}: {
  sessionId: string;
  tenBuoi: string;
  /** "0/6 bé" */
  soAnh: string;
  onXong: () => void;
}) {
  const [mo, setMo] = useState(false);
  const [lyDo, setLyDo] = useState("");
  const [pending, start] = useTransition();

  return (
    <>
      <Button size="sm" onClick={() => setMo(true)}>
        Chốt thiếu ảnh
      </Button>
      <Dialog open={mo} onOpenChange={(v) => !pending && setMo(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Chốt buổi khi chưa đủ ảnh</DialogTitle>
            <DialogDescription>
              {tenBuoi}: điểm danh và nhận xét đã đủ, ảnh/video mới có {soAnh}. Chốt xong vẫn tải ảnh bổ sung được.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <label htmlFor={`ly-do-${sessionId}`} className="text-sm font-medium">
              Lý do thiếu ảnh
            </label>
            <Textarea
              id={`ly-do-${sessionId}`}
              value={lyDo}
              onChange={(e) => setLyDo(e.target.value)}
              placeholder="Ví dụ: buổi cũ, giáo viên không chụp ảnh"
              maxLength={300}
              rows={3}
            />
            <p className="text-xs text-muted-foreground">Ít nhất {LY_DO_THIEU_ANH_TOI_THIEU} ký tự, được lưu vào nhật ký.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setMo(false)}>
              Đóng
            </Button>
            <Button
              disabled={pending || !lyDoThieuAnhHopLe(lyDo)}
              onClick={() =>
                start(async () => {
                  const res = await completeAttendanceSessionAction(sessionId, lyDo.trim());
                  if (!res.ok) {
                    toast.error(res.error ?? "Chốt buổi thất bại");
                    return;
                  }
                  toast.success(res.alreadyCompleted ? "Buổi này đã chốt từ trước" : "Đã chốt buổi");
                  setMo(false);
                  onXong();
                })
              }
            >
              {pending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
              Chốt buổi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
