/**
 * NGUỒN TẢI các món bộ «tu-sach» trong kho quà Cổng PH — tệp CỦA W3 (HF6). Hợp đồng: `lib/portal/kho-qua/hop-dong.ts` (`NguonTaiMon`).
 * Chạy SAU cổng auth()+quyền của route `/api/portal/qua-tang/tai/...`. Không bucket hoá đơn, không bucket mới, không URL công khai đoán được.
 */
import "server-only";
import type { NguonTaiMon } from "@/lib/portal/kho-qua/hop-dong";

/**
 * HIỆN RỖNG CÓ CHỦ ĐÍCH (HF6 W3): 5 món quà Tủ sách là tài liệu XEM/IN trên trang (30 thử thách, 21 STEM, Robot giấy, Lập trình không máy tính,
 * Màn Robot nâng cao) — KHÔNG có tệp nào do máy chủ giữ để tải. «Tải» ở đây = nút «In» (window.print) trong khung kho (`components/portal/qua-tu-sach`),
 * sau cổng quyền của trang chi tiết. Rỗng ⇒ `quyen.tai === false`. Muốn có tệp PDF thật thì cần quyết định riêng (KHÔNG bucket hoá đơn, KHÔNG bucket mới).
 */
export const TAI_TU_SACH: Readonly<Record<string, NguonTaiMon>> = {};
