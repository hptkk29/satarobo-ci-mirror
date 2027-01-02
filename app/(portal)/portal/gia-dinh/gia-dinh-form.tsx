"use client";

import { useRouter } from "next/navigation";
import { HoSoGiaDinh, type KhoiTaoHoSoGiaDinh } from "@/components/portal/onboarding/ho-so-gia-dinh";
import { luuHoSoGiaDinhAction } from "./_actions";

/** Owner 03/12: «Lưu và tiếp tục» LUÔN về kho quà (không theo `tiep`). «Để sau» vẫn theo `dich` của trang. */
export const DICH_SAU_KHI_LUU = "/portal/qua-tang";

/** Nối form thuần với action thật. `dich` do TRANG tính (đã lọc `dichCongSauDangNhap`) — chỉ dùng cho «Để sau»; form không tự dựng URL khác. */
export function GiaDinhForm({ khoiTao, dich }: { khoiTao: KhoiTaoHoSoGiaDinh; dich: string }) {
  const router = useRouter();
  return <HoSoGiaDinh khoiTao={khoiTao} luu={(i) => luuHoSoGiaDinhAction(i)} khiXong={() => router.push(DICH_SAU_KHI_LUU)} boQuaHref={dich} />;
}
