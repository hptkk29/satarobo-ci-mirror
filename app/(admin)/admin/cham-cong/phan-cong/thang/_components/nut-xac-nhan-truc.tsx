"use client";

// Quyết một ca trực muộn / sớm bằng SỐ TIỀN TRỪ (Owner 24/12/2026 — GV parttime trừ theo tiền, không trừ theo công). Ô điền sẵn số máy chủ
// gợi ý (`DongTruc.tienTruGoiY`); QLCS sửa ngay trên ô thành số bất kỳ. Có trừ thì bắt buộc lý do — máy chủ kiểm lại.
import { useId, useState } from "react";
import { MoneyInput } from "@/components/ui/money-input";
import { NutQuyet } from "./nut-quyet";
import type { KetQuaXacNhanTruc } from "@/lib/parttime/xac-nhan-cong";

const gio = (p: number | null) => (p == null ? "—" : `${String(Math.floor(p / 60)).padStart(2, "0")}:${String(p % 60).padStart(2, "0")}`);
const dong = (n: number) => `${n.toLocaleString("vi-VN")}đ`;

export function NutXacNhanTruc({
  dutyId,
  phienBanDaXem,
  dauVanDaXem,
  tienCa,
  tienTruGoiY,
  khung,
  luotVao,
  luotRa,
  deXuat,
  canLyDoSan,
}: {
  dutyId: string;
  phienBanDaXem: number;
  dauVanDaXem: string;
  /** Tiền ca khi không trừ; null = máy chủ chưa tính được ca này. */
  tienCa: number | null;
  tienTruGoiY: number | null;
  khung: { tu: string; den: string } | null;
  luotVao: number | null;
  luotRa: number | null;
  /** Đề xuất của máy chủ — đã trừ giờ đơn muộn/sớm đã duyệt; KHÔNG tính lại ở trình duyệt (luật 12b). */
  deXuat: KetQuaXacNhanTruc | null;
  canLyDoSan: boolean;
}) {
  const id = useId();
  const [tru, setTru] = useState<number | null>(tienTruGoiY ?? 0);
  const quaMuc = tienCa != null && tru != null && tru > tienCa;
  return (
    <span className="inline-flex flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">
        Quét {gio(luotVao)}–{gio(luotRa)} · ca {khung ? `${khung.tu}–${khung.den}` : "?"}
        {deXuat && deXuat.trangThai !== "DU" ? ` · ${deXuat.lyDo}` : ""}
        {tienTruGoiY ? ` · gợi ý trừ ${dong(tienTruGoiY)}` : ""}
      </span>
      <label htmlFor={id} className="text-xs">
        Số tiền trừ
      </label>
      <MoneyInput id={id} name="tienTru" value={tru} onValueChange={setTru} min={0} max={tienCa ?? undefined} className="h-8 w-full sm:w-40" />
      {tienCa != null && (
        <span className={quaMuc ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
          {quaMuc ? `Không trừ quá tiền ca ${dong(tienCa)}.` : tru == null ? "Nhập số tiền trừ (0 nếu không trừ)." : `Tiền ca ${dong(tienCa)} − trừ ${dong(tru)} = trả ${dong(tienCa - tru)}`}
        </span>
      )}
      <NutQuyet
        nhan="Xác nhận"
        bien="default"
        canLyDo={canLyDoSan || (tru ?? 0) > 0}
        lenh={{ loai: "truc", dutyId, phienBanDaXem, dauVanDaXem, quyetDinh: "CONFIRMED", tienTru: tru ?? undefined }}
      />
    </span>
  );
}
