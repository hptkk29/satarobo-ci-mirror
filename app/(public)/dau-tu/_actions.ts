"use server";

import { after } from "next/server";
import { getRequestMetadata } from "@/lib/audit/headers";
import { tiepNhanDangKyDauTu, type KetQuaDauTu } from "@/lib/dau-tu/tiep-nhan";
import { xuLySauDangKy } from "@/lib/dau-tu/gui-thu";

export async function guiDangKyDauTuAction(input: unknown): Promise<KetQuaDauTu> {
  const { ip } = await getRequestMetadata();
  try {
    const { ketQua, sau } = await tiepNhanDangKyDauTu(input, ip ?? null);
    // Gửi thư sau khi đã trả lời: người đăng ký không phải chờ, lỗi thư không làm mất hồ sơ.
    if (sau) after(() => xuLySauDangKy(sau.hoSo, { moi: sau.moi, eventId: sau.eventId }));
    return ketQua;
  } catch {
    return { ok: false, error: "Hệ thống đang bận — vui lòng thử lại sau ít phút hoặc nhắn Zalo cho Sata Robo." };
  }
}
