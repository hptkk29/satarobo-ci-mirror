// THUẦN: tìm hội thoại 1-1 của người nhận theo số điện thoại trong danh sách ZaloCRM trả về.

import { canonicalPhone } from "@/lib/phone";
import type { HoiThoaiZalocrm } from "@/lib/integrations/zalocrm/client";

export function timHoiThoaiTheoSo(
  ds: readonly HoiThoaiZalocrm[],
  so: string,
  nickId: string,
): { threadId: string; nickId: string } | null {
  const chuan = canonicalPhone(so);
  if (!chuan) return null;
  const h = ds.find(
    (c) =>
      c.threadType !== "group" &&
      Boolean(c.externalThreadId) &&
      canonicalPhone(c.contact?.phone) === chuan &&
      (!c.zaloAccountId || !nickId || c.zaloAccountId === nickId),
  );
  return h ? { threadId: h.externalThreadId as string, nickId: h.zaloAccountId ?? nickId } : null;
}
