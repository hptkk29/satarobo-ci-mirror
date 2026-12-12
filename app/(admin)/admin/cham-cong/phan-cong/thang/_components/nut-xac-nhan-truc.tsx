"use client";

// Xác nhận một ca trực KÈM số ca được tính. Hệ thống chỉ ĐỀ XUẤT (xac-nhan-cong.ts); QLCS chọn số ca cuối cùng, thấp hơn đủ ca thì
// bắt buộc ghi lý do (máy chủ kiểm lại). Chốt 11/12/2026.
import { useState } from "react";
import { NutQuyet } from "./nut-quyet";
import { xetXacNhanTruc } from "@/lib/parttime/xac-nhan-cong";

const hhmmPhut = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
const gio = (p: number | null) => (p == null ? "—" : `${String(Math.floor(p / 60)).padStart(2, "0")}:${String(p % 60).padStart(2, "0")}`);

export function NutXacNhanTruc({
  dutyId,
  phienBanDaXem,
  dauVanDaXem,
  donViTra,
  khung,
  luotVao,
  luotRa,
  canLyDoSan,
}: {
  dutyId: string;
  phienBanDaXem: number;
  dauVanDaXem: string;
  donViTra: number;
  khung: { tu: string; den: string } | null;
  luotVao: number | null;
  luotRa: number | null;
  canLyDoSan: boolean;
}) {
  const de = khung ? xetXacNhanTruc({ ca: { tu: hhmmPhut(khung.tu), den: hhmmPhut(khung.den) }, vao: luotVao, ra: luotRa, duocDenLuc: null, duocVeLuc: null }) : null;
  const goiY = Math.max(0, donViTra - (de?.truDeXuat ?? 0));
  const [soCa, setSoCa] = useState(goiY);
  const muc = [0, 0.25, 0.5, 0.75, 1].filter((x) => x <= donViTra);
  return (
    <span className="inline-flex flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">
        Quét {gio(luotVao)}–{gio(luotRa)} · ca {khung ? `${khung.tu}–${khung.den}` : "?"}
        {de && de.trangThai !== "DU" ? ` · đề xuất: ${de.lyDo}, tính ${goiY} ca` : ""}
      </span>
      <label className="flex items-center gap-2 text-xs">
        Số ca được tính
        <select className="h-8 rounded-md border border-input bg-background px-2 text-sm" value={soCa} onChange={(e) => setSoCa(Number(e.target.value))}>
          {muc.map((x) => (
            <option key={x} value={x}>
              {String(x).replace(".", ",")}
            </option>
          ))}
        </select>
      </label>
      <NutQuyet
        nhan="Xác nhận"
        bien="default"
        canLyDo={canLyDoSan || soCa < donViTra}
        lenh={{ loai: "truc", dutyId, phienBanDaXem, dauVanDaXem, quyetDinh: "CONFIRMED", soCaQuyet: soCa }}
      />
    </span>
  );
}
