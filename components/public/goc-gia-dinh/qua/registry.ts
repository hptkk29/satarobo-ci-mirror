import type { NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import type { RendererMonQua } from "./kieu";
import { MON_QUA_DISC } from "./disc";
import { MON_QUA_SUC_KHOE } from "./suc-khoe";
import { MON_QUA_TU_SACH } from "./tu-sach";

export const RENDERER_QUA: Readonly<Record<NguonQua, Readonly<Record<string, RendererMonQua>>>> = {
  disc: MON_QUA_DISC,
  "suc-khoe": MON_QUA_SUC_KHOE,
  "tu-sach": MON_QUA_TU_SACH,
};
