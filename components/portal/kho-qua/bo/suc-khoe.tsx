/**
 * MÀN XEM các món bộ «suc-khoe» trong kho quà Cổng PH — tệp CỦA W2 (HF6). Hợp đồng: `lib/portal/kho-qua/hop-dong.ts`.
 * Thêm `"<id món>": Component` (kiểu `RendererMonQuaCong`, nhận quyền qua props, KHÔNG đọc cookie/DB). Món chưa có ở đây ⇒ kho dùng
 * renderer công khai (chỉ xem). Id phải có trong catalog `lib/goc-gia-dinh/qua/suc-khoe.ts` (test registry canh).
 *
 * Cả 5 món là TÀI LIỆU IN/XEM dựng bằng mã (không có tệp tải riêng): «tải» = in ngay trên trang chi tiết (hợp đồng mục 3), nên `lib/portal/kho-qua/tai/suc-khoe.ts`
 * để trống. Bản dựng thuần dùng chung với Public (`mon-thuan`); CSS in + thước 10 cm ở `components/portal/qua-suc-khoe/suc-khoe-qua-cong.css`.
 */
import type { RendererMonQuaCong } from "@/lib/portal/kho-qua/hop-dong";
import { MON_SUC_KHOE_CONG, KhungSucKhoeCong } from "@/components/portal/qua-suc-khoe/suc-khoe-mon-cong";

function manCuaMon(id: string): RendererMonQuaCong {
  const Mon = MON_SUC_KHOE_CONG[id]!;
  return function ManSucKhoe() {
    return (
      <KhungSucKhoeCong>
        <Mon />
      </KhungSucKhoeCong>
    );
  };
}

export const KHO_QUA_SUC_KHOE: Readonly<Record<string, RendererMonQuaCong>> = Object.fromEntries(Object.keys(MON_SUC_KHOE_CONG).map((id) => [id, manCuaMon(id)]));
