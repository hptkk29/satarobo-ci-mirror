"use client";
/** PHÍA TRÌNH DUYỆT của «bộ quà thuộc về tài khoản» (hợp đồng `qua-tai-khoan-hop-dong.ts`). Không gửi gì ngoài mã bộ quà; cookie phiên do trình duyệt tự kèm. */
import type { NguonQua } from "./hop-dong";
import type { MaLoiQuaTaiKhoan, PhanHoiQuaTaiKhoan, YeuCauQuaTaiKhoan } from "./qua-tai-khoan-hop-dong";

/** Đường dẫn TƯƠNG ĐỐI viết thẳng (lưới [BM-NGUON-03] soi chuỗi này); bằng `DUONG_DAN_API_QUA_TAI_KHOAN` (test khoá). */
const API = "/api/goc-gia-dinh/tai-khoan";

const goi = (than: YeuCauQuaTaiKhoan) =>
  fetch(API, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(than) });

export type KetQuaNhanVaoTaiKhoan = { ok: true } | { ok: false; ma: MaLoiQuaTaiKhoan | "TAM_NGUNG" | "MAT_MANG"; thongBao: string };

/** Nhận một bộ quà vào tài khoản đang đăng nhập. Không ném. Chỉ `ok:true` mới được nói «đã nhận». */
export async function nhanQuaVaoTaiKhoan(loai: NguonQua): Promise<KetQuaNhanVaoTaiKhoan> {
  try {
    const r = await goi({ viec: "nhan", loai });
    if (r.status === 404) return { ok: false, ma: "TAM_NGUNG", thongBao: "Sata Robo đang tạm ngừng tặng bộ quà này." };
    const b = (await r.json().catch(() => null)) as PhanHoiQuaTaiKhoan | null;
    if (r.ok && b?.ok) return { ok: true };
    if (b && !b.ok) return b;
    return { ok: false, ma: "CHUA_GHI_DUOC", thongBao: "Hệ thống đang bận, ba mẹ thử lại giúp Sata Robo nhé." };
  } catch {
    return { ok: false, ma: "MAT_MANG", thongBao: "Chưa kết nối được. Ba mẹ kiểm tra mạng rồi thử lại nhé." };
  }
}

/** Gắn các bộ trong thẻ của máy này vào tài khoản vừa đăng nhập. Chạy ngầm: hỏng thì lần vào sau gắn lại, thẻ trên máy vẫn mở được quà. */
export async function ganTheVaoTaiKhoan(): Promise<void> {
  await goi({ viec: "gan-the" }).catch(() => undefined);
}
