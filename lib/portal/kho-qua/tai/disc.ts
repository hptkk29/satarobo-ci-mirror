/**
 * NGUỒN TẢI các món bộ «disc» trong kho quà Cổng PH — tệp CỦA W1 (HF6). Hợp đồng: `lib/portal/kho-qua/hop-dong.ts` (`NguonTaiMon`).
 * Chạy SAU cổng auth()+quyền của route `/api/portal/qua-tang/tai/...` (W5). Không bucket hoá đơn, không bucket mới, không URL công khai đoán được.
 *
 * Chỉ HAI món có tải: `the-suu-tam` (ảnh Robot làm nguyên liệu vẽ thẻ) và `hinh-nen` (ảnh Robot + 12 sticker). Hồ sơ Robot, cẩm nang, 14 thử thách: chỉ xem.
 * Nói thật: ảnh Robot/sticker là tệp công khai của thương hiệu trong `public/` (Public Site vẫn xem trước chúng) — route cổng HÀNH ĐỘNG tải, không giấu byte.
 */
import "server-only";
import type { NguonTaiMon } from "@/lib/portal/kho-qua/hop-dong";
import { TEP_TAI_DISC, phanGiaiTepDisc, tenTaiDisc } from "@/lib/goc-gia-dinh/qua/disc-tai";
import { docTepTaiDisc } from "@/lib/goc-gia-dinh/qua/disc-tai-tep";

async function phucVu(tep: string) {
  const dich = phanGiaiTepDisc(tep);
  if (!dich) return null;
  const f = await docTepTaiDisc(dich);
  return f ? { duLieu: new Uint8Array(f.byte), contentType: f.kieu, tenTai: tenTaiDisc(dich) } : null;
}

export const TAI_DISC: Readonly<Record<string, NguonTaiMon>> = {
  "the-suu-tam": { tep: TEP_TAI_DISC["the-suu-tam"], phucVu },
  "hinh-nen": { tep: TEP_TAI_DISC["hinh-nen"], phucVu },
};
