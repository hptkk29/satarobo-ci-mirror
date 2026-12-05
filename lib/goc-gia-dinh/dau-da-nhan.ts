/**
 * «Máy này đã nhận những bộ nào» — CHỈ mã bộ quà trong localStorage, không dữ liệu cá nhân. Chạy ở trình duyệt.
 * Chỉ là GỢI Ý giao diện (hiện nút mở lại, quyết có hỏi máy chủ không). Thẻ thật là cookie httpOnly `sr_qua`, máy chủ kiểm.
 */
import type { NguonQua } from "./hop-dong";

export const KHOA_DA_NHAN = "sata:ggd-qua-da-nhan:v1";

export function docDaNhan(): string[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(KHOA_DA_NHAN) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function ghiDaNhan(nguon: NguonQua): void {
  try {
    window.localStorage.setItem(KHOA_DA_NHAN, JSON.stringify([...new Set([...docDaNhan(), nguon])]));
  } catch {
    /* tiện ích: máy chặn kho thì lần sau hiện lại lời mời */
  }
}
