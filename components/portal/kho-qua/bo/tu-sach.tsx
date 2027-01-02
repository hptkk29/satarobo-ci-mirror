/**
 * MÀN XEM các món bộ «tu-sach» («Nhà phát minh nhí») trong kho quà Cổng PH — tệp CỦA W3 (HF6). Hợp đồng: `lib/portal/kho-qua/hop-dong.ts`.
 * Dùng lại NGUYÊN renderer của Public Site (`components/public/goc-gia-dinh/qua/tu-sach`, thuần props, không cookie) — không thiết kế lại tài liệu;
 * chỉ bọc trong khung `.page` để CSS quà (phạm vi dưới `.page`) có hiệu lực bên trong Cổng. Quyền do TRANG CHI TIẾT quyết trước khi dựng.
 * Đủ 5 món của catalog `lib/goc-gia-dinh/qua/tu-sach.ts` (test `kho-qua-tu-sach.test.tsx` canh). Món loại `in` (4/5) có nút «In» + CSS in A4 trong khung Cổng (HF6, Owner 02/12); không có tệp tải: xem `tai/tu-sach.ts`.
 */
import type { RendererMonQua } from "@/components/public/goc-gia-dinh/qua/kieu";
import { MON_QUA_TU_SACH } from "@/components/public/goc-gia-dinh/qua/tu-sach";
import { KhungQuaTuSachCong } from "@/components/portal/qua-tu-sach/khung-qua-tu-sach";
import type { RendererMonQuaCong } from "@/lib/portal/kho-qua/hop-dong";

function trongKhung(R: RendererMonQua): RendererMonQuaCong {
  return function ManTuSachTrongCong({ mon }) {
    return (
      <KhungQuaTuSachCong coNutIn={mon.loai === "in"}>
        <R mon={mon} />
      </KhungQuaTuSachCong>
    );
  };
}

export const KHO_QUA_TU_SACH: Readonly<Record<string, RendererMonQuaCong>> = Object.fromEntries(
  Object.entries(MON_QUA_TU_SACH).map(([id, R]) => [id, trongKhung(R)]),
);
