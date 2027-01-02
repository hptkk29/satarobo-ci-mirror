import "server-only";
import { docKyLuatMoi } from "@/lib/phan-cong/ky-luat-db";
import { chamTheoPhanCong } from "./cham-theo-phan-cong";
import { docLoaiHopDong } from "./viec-ngay-db";

/** `chamTheoPhanCong` đã nạp sẵn loại hợp đồng + mốc luật: hỏi cho nhiều (người × ngày) bằng một lượt đọc. */
export async function docChamTheoPhanCong(userIds: readonly string[]): Promise<(userId: string, ngay: Date) => boolean> {
  const [loaiHd, tuKy] = await Promise.all([docLoaiHopDong(userIds), docKyLuatMoi()]);
  return (userId, ngay) => chamTheoPhanCong({ contractType: loaiHd.get(userId) ?? null, ngay: ngay.toISOString().slice(0, 10), tuKy });
}
