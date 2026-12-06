/**
 * MÀN XEM các món bộ «disc» trong kho quà Cổng PH — tệp CỦA W1 (HF6). Hợp đồng: `lib/portal/kho-qua/hop-dong.ts`.
 * Nhận quyền qua props (`quyen`), KHÔNG đọc cookie/DB. Id phải có trong catalog `lib/goc-gia-dinh/qua/disc.ts` (test registry canh).
 *   ho-so-robot · cam-nang · 14-thu-thach   chỉ XEM (không nút tải/In — quyết định HF6 W1, chờ Owner nếu cần in);
 *   the-suu-tam · hinh-nen                  XEM + TẢI qua route chung của W5 (`quyen.tai` + `quyen.duongTaiGoc`).
 * Cổng PH dựng trong khung `.page` riêng (`KhungQuaDiscCong`) vì CSS quà DISC đặt phạm vi dưới `.page`.
 */
import type { PropsMonQuaCong, RendererMonQuaCong } from "@/lib/portal/kho-qua/hop-dong";
import { MonQuaDiscCong } from "@/components/portal/qua-disc/mon-qua-disc";

function manDisc(monId: string): RendererMonQuaCong {
  return function ManDisc({ quyen }: PropsMonQuaCong) {
    return <MonQuaDiscCong monId={monId} duongTaiGoc={quyen.tai ? quyen.duongTaiGoc : null} />;
  };
}

export const KHO_QUA_DISC: Readonly<Record<string, RendererMonQuaCong>> = {
  "ho-so-robot": manDisc("ho-so-robot"),
  "cam-nang": manDisc("cam-nang"),
  "the-suu-tam": manDisc("the-suu-tam"),
  "hinh-nen": manDisc("hinh-nen"),
  "14-thu-thach": manDisc("14-thu-thach"),
};
