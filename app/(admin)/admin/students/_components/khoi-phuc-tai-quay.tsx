"use client";

import { useState, useTransition } from "react";
import { LifeBuoy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { DIEU_KIEN_XAC_MINH, PHUONG_THUC_XAC_MINH, LY_DO_TOI_THIEU, type PhuongThucXacMinh } from "@/lib/parents/khoi-phuc-tai-quay";
import { NUT_CHINH, NUT_VIEN, O_VAN_BAN } from "./ho-so/o-nhap";
import { issueCounterPasswordResetCode } from "../_actions";

/**
 * 16/12/2026 — KHÔI PHỤC MẬT KHẨU TẠI QUẦY cho phụ huynh ĐÃ kích hoạt khi Zalo không gửi được.
 * Chỉ vẽ khi trang đã hỏi cờ + quyền (prop của `ParentAccountSection`). Mã hiện MỘT lần trong state, không lưu ở đâu;
 * phụ huynh tự đặt mật khẩu ở /quen-mat-khau («Tôi đã có mã từ trung tâm Sata Robo»).
 */
export function KhoiPhucTaiQuay({ studentId }: { studentId: string }) {
  const [pending, startTransition] = useTransition();
  const [mo, setMo] = useState(false);
  const [phuongThuc, setPhuongThuc] = useState<PhuongThucXacMinh | "">("");
  const [lyDo, setLyDo] = useState("");
  const [daXacNhan, setDaXacNhan] = useState(false);
  const [ma, setMa] = useState<{ code: string; hetHan: string } | null>(null);

  function cap() {
    if (!phuongThuc || !daXacNhan) return;
    startTransition(async () => {
      const res = await issueCounterPasswordResetCode({ studentId, phuongThuc, reason: lyDo, daXacNhanDieuKien: daXacNhan });
      if (res.ok && res.code && res.expiresAt) {
        setMa({ code: res.code, hetHan: new Date(res.expiresAt).toLocaleTimeString("vi-VN", { hour12: false }) });
        setLyDo("");
        setDaXacNhan(false);
        toast.success("Đã cấp mã khôi phục — đọc cho phụ huynh, mã chỉ hiện một lần.");
      } else toast.error(res.error ?? "Không cấp được mã");
    });
  }

  return (
    <div className="mt-3 space-y-2" data-testid="khoi-phuc-tai-quay">
      <button type="button" onClick={() => setMo((v) => !v)} aria-expanded={mo} className={NUT_VIEN}>
        <LifeBuoy className="size-4" aria-hidden />
        Khôi phục mật khẩu tại quầy
      </button>
      {mo && (
        <div className="space-y-2 rounded-lg border border-border bg-card p-3 text-sm">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Dùng khi phụ huynh <b>đã kích hoạt</b> nhưng quên mật khẩu và <b>Zalo không gửi được mã</b>. Hệ thống cấp một <b>mã dùng một lần, hết
            hạn sau vài phút</b>; mã cũ (nếu có) mất hiệu lực ngay. Nhân viên <b>không</b> đặt hay xem mật khẩu — phụ huynh tự đặt ở trang «Quên mật
            khẩu» → «Tôi đã có mã từ trung tâm Sata Robo». Thao tác được ghi nhật ký kèm người cấp, cách xác minh và lý do.
          </p>
          <fieldset className="space-y-1.5">
            <legend className="mb-1 text-xs font-semibold text-foreground">Đã xác minh danh tính phụ huynh bằng cách *</legend>
            {(Object.keys(PHUONG_THUC_XAC_MINH) as PhuongThucXacMinh[]).map((k) => (
              <label key={k} className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed">
                <input
                  type="radio"
                  name={`ptxm-${studentId}`}
                  value={k}
                  checked={phuongThuc === k}
                  onChange={() => {
                    setPhuongThuc(k);
                    setDaXacNhan(false); // đổi phương thức ⇒ điều kiện khác ⇒ xác nhận lại
                  }}
                  className="mt-0.5"
                />
                <span>{PHUONG_THUC_XAC_MINH[k]}</span>
              </label>
            ))}
          </fieldset>
          {phuongThuc && (
            <div className="space-y-1.5 rounded-md border border-border bg-muted/40 p-2.5">
              <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-foreground">
                {DIEU_KIEN_XAC_MINH[phuongThuc].map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                <input type="checkbox" checked={daXacNhan} onChange={(e) => setDaXacNhan(e.target.checked)} className="size-4" />
                Tôi xác nhận đã làm đủ các điều kiện trên *
              </label>
            </div>
          )}
          <label htmlFor={`ly-do-kp-${studentId}`} className="sr-only">
            Lý do cấp mã khôi phục
          </label>
          <textarea
            id={`ly-do-kp-${studentId}`}
            value={lyDo}
            onChange={(e) => setLyDo(e.target.value)}
            rows={2}
            placeholder={`Lý do (bắt buộc, ≥ ${LY_DO_TOI_THIEU} ký tự) — vd: phụ huynh quên mật khẩu, Zalo không nhận được mã`}
            className={O_VAN_BAN}
          />
          <button type="button" onClick={cap} disabled={pending || !phuongThuc || !daXacNhan || lyDo.trim().length < LY_DO_TOI_THIEU} className={NUT_CHINH}>
            {pending ? "Đang cấp…" : "Cấp mã khôi phục"}
          </button>
          {ma && (
            <div className="rounded-lg bg-muted p-3 text-center">
              <div className="text-xs font-medium text-foreground">Đọc mã này cho phụ huynh (hết hạn lúc {ma.hetHan}):</div>
              <div className={cn("mt-1 font-mono text-2xl font-bold tracking-[0.3em] text-foreground")}>{ma.code}</div>
              <button type="button" onClick={() => setMa(null)} className="mt-2 inline-flex h-8 items-center text-xs font-semibold underline">
                Ẩn mã
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
