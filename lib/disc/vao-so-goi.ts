"use client";
/** PHÍA TRÌNH DUYỆT của «lưu bài vào Sổ gia đình» (hợp đồng `vao-so-hop-dong.ts`). Không ném; chỉ `ok:true` từ máy chủ mới được nói «đã lưu». */
import type { LoiVaoSo, PhanHoiDocSo, PhanHoiLuuVaoSo, YeuCauVaoSo } from "./vao-so-hop-dong";

/** Đường dẫn TƯƠNG ĐỐI viết thẳng (lưới [BM-NGUON-03] soi chuỗi này); bằng `DUONG_DAN_API_VAO_SO` (test khoá). */
const API = "/api/disc/vao-so";

const hong = (thongBao: string): LoiVaoSo => ({ ok: false, ma: "CHUA_GHI_DUOC", thongBao });

async function goi<T extends { ok: true }>(than: YeuCauVaoSo): Promise<T | LoiVaoSo> {
  try {
    const r = await fetch(API, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(than) });
    if (r.status === 404) return hong("Tính năng lưu vào Sổ gia đình đang tạm tắt. Bài vẫn còn trong tab này.");
    const b = (await r.json().catch(() => null)) as { ok?: unknown; thongBao?: unknown } | null;
    if (r.ok && b?.ok === true) return b as T;
    if (b?.ok === false && typeof b.thongBao === "string") return b as LoiVaoSo;
    return hong("Hệ thống đang bận, chưa xác nhận được là đã lưu. Bài vẫn còn trong tab này, ba mẹ thử lại nhé.");
  } catch {
    return hong("Chưa kết nối được tới máy chủ. Bài vẫn còn trong tab này, có mạng thì ba mẹ thử lại nhé.");
  }
}

export const docSoCuaToi = () => goi<Extract<PhanHoiDocSo, { ok: true }>>({ viec: "doc" });
export const luuBaiVaoSo = (than: Extract<YeuCauVaoSo, { viec: "luu" }>) => goi<Extract<PhanHoiLuuVaoSo, { ok: true }>>(than);
