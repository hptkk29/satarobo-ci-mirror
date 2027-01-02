"use client";
/**
 * Lối DUY NHẤT trên giao diện để đưa một lead «mới nhận quà» quay lại tuyển sinh bằng tay (OD-04): nhân viên KHAI TƯỜNG MINH rằng chính
 * phụ huynh đã yêu cầu được tư vấn — kênh + lý do. Không tích sẵn, không mặc định kênh. Máy chủ (`ghiNhanYeuCauTuVanAction`) kiểm lại
 * quyền, cơ sở, chủ lead và ba ô khai; audit ghi người khai.
 */
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ghiNhanYeuCauTuVanAction } from "@/app/(admin)/admin/leads/yeu-cau-tu-van-actions";
import { KENH_NHAN_VIEN_GHI_NHAN, yeuCauTuVanSchema } from "@/lib/lead/yeu-cau-tu-van";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function GhiNhanYeuCauTuVan({ leadId }: { leadId: string }) {
  const id = useId();
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const [xacNhan, setXacNhan] = useState(false);
  const [kenh, setKenh] = useState("");
  const [lyDo, setLyDo] = useState("");
  const [loi, setLoi] = useState<string | null>(null);
  const [dangGui, batDau] = useTransition();

  if (!mo) {
    return (
      <Button type="button" variant="outline" size="sm" className="mt-3 min-h-11 bg-card" onClick={() => setMo(true)}>
        Ghi nhận phụ huynh yêu cầu tư vấn
      </Button>
    );
  }

  function gui(e: React.FormEvent) {
    e.preventDefault();
    const khai = yeuCauTuVanSchema.safeParse({ phuHuynhTrucTiepYeuCau: xacNhan, kenh, lyDo });
    if (!khai.success) return setLoi(khai.error.issues[0]?.message ?? "Dữ liệu chưa đúng");
    setLoi(null);
    batDau(async () => {
      const kq = await ghiNhanYeuCauTuVanAction(leadId, khai.data);
      if (!kq.ok) return setLoi(kq.error ?? "Không ghi nhận được");
      toast.success("Đã ghi nhận. Lead được phép tư vấn và chia theo quy tắc cơ sở.");
      setMo(false);
      router.refresh();
    });
  }

  return (
    <form onSubmit={gui} className="mt-3 max-w-xl space-y-3 rounded-lg border border-border bg-card p-3 text-foreground" noValidate>
      <label className="flex min-h-11 items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1 h-4 w-4" checked={xacNhan} onChange={(e) => setXacNhan(e.target.checked)} />
        <span>Tôi xác nhận chính phụ huynh đã trực tiếp yêu cầu được tư vấn (không phải do tôi chủ động liên hệ trước).</span>
      </label>
      <div>
        <label htmlFor={`${id}-kenh`} className="block text-sm font-medium">
          Phụ huynh liên hệ qua đâu
        </label>
        <select id={`${id}-kenh`} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm" value={kenh} onChange={(e) => setKenh(e.target.value)}>
          <option value="">— Chọn kênh —</option>
          {Object.entries(KENH_NHAN_VIEN_GHI_NHAN).map(([ma, nhan]) => (
            <option key={ma} value={ma}>
              {nhan.charAt(0).toUpperCase() + nhan.slice(1)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-lydo`} className="block text-sm font-medium">
          Phụ huynh yêu cầu gì (ít nhất 10 ký tự)
        </label>
        <Textarea id={`${id}-lydo`} className="mt-1" rows={3} maxLength={500} value={lyDo} onChange={(e) => setLyDo(e.target.value)} />
      </div>
      {loi && (
        <p role="alert" className="text-sm font-medium text-state-danger-ink">
          {loi}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" className="min-h-11" disabled={dangGui}>
          {dangGui ? "Đang ghi…" : "Ghi nhận yêu cầu"}
        </Button>
        <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setMo(false)}>
          Huỷ
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Ghi vào nhật ký kèm tên người ghi, thời điểm, kênh và lý do.</p>
    </form>
  );
}
