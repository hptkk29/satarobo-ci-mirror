"use client";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertTriangle, Clock } from "lucide-react";
import { NUT_CHINH, NUT_PHU } from "../../_components/ui/dieu-khien";

/**
 * Hộp xác nhận nộp bài thi: đã trả lời n/m, liệt kê câu CHƯA làm kèm "Mở câu N", đồng hồ còn lại, "Làm tiếp / Nộp bài".
 * Chỉ XÁC NHẬN — không chặn: nộp thiếu vẫn được (câu trống tính 0 điểm). Mọi nghiệp vụ nộp vẫn ở `nopBaiAction` (server là đồng hồ).
 */
export function HopXacNhanNop({
  mo,
  doiMo,
  soDaLam,
  tong,
  cauChuaLam,
  conLaiChu,
  dangNop,
  hetGio = false,
  moCau,
  nop,
}: {
  mo: boolean;
  doiMo: (mo: boolean) => void;
  soDaLam: number;
  tong: number;
  /** Số thứ tự (1-based) các câu chưa làm. */
  cauChuaLam: readonly number[];
  /** "14:20" — đồng hồ còn lại. */
  conLaiChu: string;
  dangNop: boolean;
  /**
   * Đồng hồ về 0: máy chủ chỉ còn nhận ÂN HẠN ngắn rồi từ chối lưu câu mới (`HET_GIO`) ⇒ KHÔNG mời "Mở câu N"/"Làm tiếp" (mời sửa
   * thứ máy chủ sẽ từ chối); chỉ còn nộp.
   */
  hetGio?: boolean;
  /** Đóng hộp và đưa người thi tới câu N. */
  moCau: (soThuTu: number) => void;
  nop: () => void;
}) {
  // Figma 308:6804 — đúng MỘT câu trống thì nói thẳng "Câu 7 còn trống" + nút "Về câu 7"; nhiều câu thì giữ danh sách "Mở câu N" + "Làm tiếp".
  const motCauTrong = !hetGio && cauChuaLam.length === 1 ? cauChuaLam[0]! : null;
  return (
    <Dialog open={mo} onOpenChange={doiMo}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Nộp bài?</DialogTitle>
          <DialogDescription className="text-sm text-foreground">
            Bạn đã trả lời <strong>{soDaLam}</strong> trên <strong>{tong}</strong> câu.
            {motCauTrong != null ? ` Câu ${motCauTrong} còn trống.` : ""}
          </DialogDescription>
        </DialogHeader>
        {hetGio ? (
          <p role="alert" className="text-sm font-medium">
            Đã hết giờ — chỉ còn nộp bài. {cauChuaLam.length > 0 ? "Câu chưa làm sẽ tính 0 điểm." : ""}
          </p>
        ) : cauChuaLam.length > 1 ? (
          <div className="space-y-2 text-sm">
            <p className="text-muted-foreground">Câu chưa làm sẽ tính 0 điểm:</p>
            <ul aria-label="Câu chưa làm" className="flex flex-wrap gap-2">
              {cauChuaLam.map((n) => (
                <li key={n}>
                  <button
                    type="button"
                    onClick={() => moCau(n)}
                    className="inline-flex min-h-9 items-center rounded-lg border border-input bg-card px-3 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Mở câu {n}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex items-center gap-2 rounded-[10px] bg-state-warning-soft p-3 text-[13px] font-semibold leading-5 text-state-warning-ink">
          <AlertTriangle aria-hidden className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">Nộp rồi thì không sửa được.</span>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-xs font-medium tabular-nums">
            <Clock aria-hidden className="h-4 w-4" />
            <span aria-label={"Còn " + conLaiChu}>{conLaiChu}</span>
          </span>
        </div>
        <DialogFooter className="grid grid-cols-2 gap-2.5 sm:flex-none">
          {hetGio ? null : motCauTrong != null ? (
            <button type="button" className={NUT_PHU + " h-12"} onClick={() => moCau(motCauTrong)}>
              Về câu {motCauTrong}
            </button>
          ) : (
            <button type="button" className={NUT_PHU + " h-12"} onClick={() => doiMo(false)}>
              Làm tiếp
            </button>
          )}
          <button type="button" className={NUT_CHINH + " h-12" + (hetGio ? " col-span-2" : "")} disabled={dangNop} onClick={nop}>
            {dangNop ? "Đang nộp…" : "Nộp bài"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
