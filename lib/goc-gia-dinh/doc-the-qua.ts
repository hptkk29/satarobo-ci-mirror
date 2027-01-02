import "server-only";
import { cookies } from "next/headers";
import { getSigningSecret } from "@/lib/security/signing-key";
import type { NguonQua } from "./hop-dong";
import { COOKIE_QUA, docTheQua, type BoTrongThe } from "./the-qua";

/** Các bộ quà người đang xem đã nhận, kèm hạn. Thiếu secret ký ⇒ coi như chưa nhận (cổng đóng, trang không sập). */
export async function theQuaDaNhan(bayGio: Date = new Date()): Promise<BoTrongThe[]> {
  try {
    const the = (await cookies()).get(COOKIE_QUA)?.value;
    return docTheQua(the, { bayGio, khoa: getSigningSecret() });
  } catch {
    return [];
  }
}

export async function boQuaDaNhan(bayGio: Date = new Date()): Promise<NguonQua[]> {
  return (await theQuaDaNhan(bayGio)).map((x) => x.nguon);
}
