/** Registry NGUỒN TẢI của kho quà Cổng PH (HF6 W5). KHÔNG sửa để thêm món — sửa `./<nguon>.ts` của bộ mình. */
import "server-only";
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import type { NguonTaiMon } from "@/lib/portal/kho-qua/hop-dong";
import { TAI_DISC } from "./disc";
import { TAI_SUC_KHOE } from "./suc-khoe";
import { TAI_TU_SACH } from "./tu-sach";

export const TAI_KHO_QUA: Readonly<Record<NguonQua, Readonly<Record<string, NguonTaiMon>>>> = {
  disc: TAI_DISC,
  "suc-khoe": TAI_SUC_KHOE,
  "tu-sach": TAI_TU_SACH,
};

export function nguonTaiMon(nguon: NguonQua, id: string): NguonTaiMon | null {
  return Object.hasOwn(TAI_KHO_QUA[nguon], id) ? (TAI_KHO_QUA[nguon][id] ?? null) : null;
}
