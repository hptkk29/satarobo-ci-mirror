import "server-only";
/**
 * Tên các BỘ QUÀ THẬT đang bật ở tính năng KHÁC — cho khối «Niềm vui chưa dừng lại ở đây!» trong email (HF4, Owner 02/12 mục 6–7:
 * «Không quảng bá quà không tồn tại»). Cùng phép với khu «Niềm vui» trên web (`app/(public)/goc-gia-dinh/qua/[nguon]/page.tsx`):
 * tính năng bật + lời mời còn mở + còn ít nhất một món (cấu hình quản trị đã áp). Lỗi đọc cấu hình ⇒ bỏ bộ đó (không hứa), không ném.
 */
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { NGUON_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";

const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };

export async function tenQuaKhacDangBat(nguon: NguonQua): Promise<string[]> {
  if (!isGocGiaDinhV2Enabled()) return [];
  const ten: string[] = [];
  for (const n of NGUON_QUA) {
    if (n === nguon || !CO_TINH_NANG[n]()) continue;
    const bo = await boQuaDeMoiVaCapMoi(n).catch(() => null);
    if (bo && bo.mon.length > 0) ten.push(bo.ten);
  }
  return ten;
}
