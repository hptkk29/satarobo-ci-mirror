/**
 * Registry MÀN XEM của kho quà Cổng PH (HF6 W5). KHÔNG sửa tệp này để thêm món — sửa `./bo/<nguon>.tsx` (xem `lib/portal/kho-qua/hop-dong.ts`).
 * Thứ tự ưu tiên: màn riêng của Cổng PH (nhận quyền qua props) → món trong `MON_CAN_MAN_CONG` ⇒ «đang chuyển vào cổng» →
 * renderer công khai (chỉ xem) → `null` (trang chi tiết 404).
 */
import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { MON_CAN_MAN_CONG, type RendererMonQuaCong } from "@/lib/portal/kho-qua/hop-dong";
import type { RendererMonQua } from "@/components/public/goc-gia-dinh/qua/kieu";
import { RENDERER_QUA } from "@/components/public/goc-gia-dinh/qua/registry";
import { KHO_QUA_DISC } from "./bo/disc";
import { KHO_QUA_SUC_KHOE } from "./bo/suc-khoe";
import { KHO_QUA_TU_SACH } from "./bo/tu-sach";

export const KHO_QUA_CONG: Readonly<Record<NguonQua, Readonly<Record<string, RendererMonQuaCong>>>> = {
  disc: KHO_QUA_DISC,
  "suc-khoe": KHO_QUA_SUC_KHOE,
  "tu-sach": KHO_QUA_TU_SACH,
};

export type ManMonKho = { loai: "cong"; R: RendererMonQuaCong } | { loai: "cong-khai"; R: RendererMonQua } | { loai: "dang-chuyen" };

export function manMonKho(nguon: NguonQua, id: string): ManMonKho | null {
  const cong = Object.hasOwn(KHO_QUA_CONG[nguon], id) ? KHO_QUA_CONG[nguon][id] : undefined;
  if (cong) return { loai: "cong", R: cong };
  const congKhai = Object.hasOwn(RENDERER_QUA[nguon], id) ? RENDERER_QUA[nguon][id] : undefined;
  if (!congKhai) return null;
  return MON_CAN_MAN_CONG.includes(`${nguon}/${id}`) ? { loai: "dang-chuyen" } : { loai: "cong-khai", R: congKhai };
}
