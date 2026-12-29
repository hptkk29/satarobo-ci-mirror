/**
 * NGUỒN TẢI các món bộ «suc-khoe» trong kho quà Cổng PH — tệp CỦA W2 (HF6). Hợp đồng: `lib/portal/kho-qua/hop-dong.ts` (`NguonTaiMon`).
 * Chạy SAU cổng auth()+quyền của route `/api/portal/qua-tang/tai/...`. Không bucket hoá đơn, không bucket mới, không URL công khai đoán được.
 */
import "server-only";
import type { NguonTaiMon } from "@/lib/portal/kho-qua/hop-dong";

export const TAI_SUC_KHOE: Readonly<Record<string, NguonTaiMon>> = {};
