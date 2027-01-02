"use client";

import { toast } from "sonner";
import type { KetQua } from "../_actions";

export function baoKetQua(kq: KetQua) {
  if (kq.ok) toast.success(kq.ghiChu ?? "Xong");
  else toast.error(kq.loi ?? "Thất bại");
}

export const LOP_O = "mt-1 w-full min-h-12 rounded-md border border-border bg-card px-3 py-2 text-base";
export const LOP_NUT = "min-h-12 rounded-md bg-neutral-900 px-4 text-sm font-medium text-white disabled:opacity-50";
export const LOP_NUT_PHU = "min-h-12 rounded-md border border-border px-4 text-sm font-medium disabled:opacity-50";
