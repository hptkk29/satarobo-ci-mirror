/**
 * MÁY CHỦ: danh sách bộ quà THẬT của các công cụ KHÁC đang bật và còn mời được (cấu hình quản trị + cờ tính năng đã áp), cho `KhoiKhamPhaQua`.
 * Trước đây mỗi trang tự viết một bản (`disc/bat-dau`, `goc-gia-dinh/qua/[nguon]`) — nay một nơi, ba công cụ cùng gọi.
 * Cờ V2 của Góc gia đình tắt ⇒ `[]` (hub trả 404, không nêu quà, không dẫn tới trang không có).
 */
import "server-only";
import { isDiscEnabled, isGocGiaDinhV2Enabled, isSucKhoeEnabled, isTuSachEnabled } from "@/lib/flags";
import { boQuaDeMoiVaCapMoi } from "@/lib/goc-gia-dinh/cau-hinh";
import { NGUON_QUA, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import type { BoKhac } from "./niem-vui-tiep-theo";
import { anhNhoCuaMon, monBatDau } from "./mon-bat-dau";

const CO_TINH_NANG: Record<NguonQua, () => boolean> = { disc: isDiscEnabled, "suc-khoe": isSucKhoeEnabled, "tu-sach": isTuSachEnabled };

export async function boKhacDangBat(nguon: NguonQua): Promise<BoKhac[]> {
  if (!isGocGiaDinhV2Enabled()) return [];
  const kq: BoKhac[] = [];
  for (const n of NGUON_QUA) {
    if (n === nguon || !CO_TINH_NANG[n]()) continue;
    const b = await boQuaDeMoiVaCapMoi(n);
    const dau = b ? monBatDau(b) : undefined;
    if (!b || !dau) continue;
    kq.push({ nguon: n, ten: b.ten, soMon: b.mon.length, anh: anhNhoCuaMon(n, dau.id) });
  }
  return kq;
}

/** Hub `/goc-gia-dinh` có mở được không (nút «Khám phá bộ quà tặng» chỉ nên hiện khi có). */
export function hubQuaDangMo(): boolean {
  return isGocGiaDinhV2Enabled() && NGUON_QUA.some((n) => CO_TINH_NANG[n]());
}
