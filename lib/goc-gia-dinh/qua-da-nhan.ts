/**
 * Bộ quà người đang xem MỞ LẠI ĐƯỢC: thẻ `sr_qua` hợp lệ có bộ đó (đọc ở máy chủ), tính năng còn bật, và còn ít nhất một món chưa bị gỡ.
 * Dùng phép «người ĐÃ NHẬN» nên KHÔNG bị ẩn khi quản trị tắt lời mời. Chỉ trả mã bộ quà, không dữ liệu cá nhân.
 * ⚠️ Đọc cookie: chỉ gọi ở trang đã động hoặc ở API. KHÔNG gọi trong layout nhóm `(public)` / `not-found` — các route ISR sẽ lỗi 500.
 */
import "server-only";
import { isDiscEnabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { boQuaChoNguoiDaNhan } from "./cau-hinh";
import { boQuaDaNhan } from "./doc-the-qua";
import { NGUON_QUA, type NguonQua } from "./hop-dong";

const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };

export async function cacBoQuaMoLaiDuoc(): Promise<NguonQua[]> {
  const trongThe = await boQuaDaNhan();
  const ung = NGUON_QUA.filter((n) => trongThe.includes(n) && CO_TINH_NANG[n]());
  const conMon = await Promise.all(ung.map(async (n) => ((await boQuaChoNguoiDaNhan(n)) ? n : null)));
  return conMon.filter((n): n is NguonQua => n !== null);
}
