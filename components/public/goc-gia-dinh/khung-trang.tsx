/**
 * Khung (máy chủ) của bốn khu Góc gia đình: `/disc`, `/suc-khoe`, `/tu-sach`, `/goc-gia-dinh`. Cờ V2 đọc lúc CHẠY ⇒ chỉ được dùng trong
 * layout khu `force-dynamic`. Xem `tin-hieu-v2.tsx`.
 */
import { isGocGiaDinhV2Enabled } from "@/lib/flags";
import { DanhDauGocGiaDinhV2 } from "./tin-hieu-v2";

export function KhungTrangGocGiaDinh({ children }: { children: React.ReactNode }) {
  return (
    <>
      {isGocGiaDinhV2Enabled() ? <DanhDauGocGiaDinhV2 /> : null}
      {children}
    </>
  );
}
