import type { CaiDatHocTap } from "./cai-dat-hoc-tap";
import { tinhTienDoKhoa, type BaiTrongBan, type TienDoBai } from "./tien-do";

/**
 * E-LEARNING ONLINE — THỜI ĐIỂM KHOÁ ĐẠT ĐIỀU KIỆN HOÀN THÀNH (hàm THUẦN). Bảng quyền KHÔNG lưu «hoàn thành lúc»; con số này SUY từ `completedAt`
 * của từng bài, theo đúng luật `tinhTienDoKhoa` (một nguồn quyết «đã hoàn thành chưa»): thời điểm bài bắt buộc thứ ⌈ngưỡng% × tổng⌉ xong, và —
 * khi khoá bật thi cuối — không sớm hơn lúc đạt thi cuối.
 *
 * `null` khi: khoá CHƯA hoàn thành theo bản đang chạy · hoặc thiếu mốc `completedAt` của một bài cần để tính (không đoán).
 * Lưu ý: tính theo BẢN ĐANG CHẠY — phát hành bản mới đổi tập bài thì mốc suy ra theo tập mới.
 */
export function thoiDiemHoanThanhKhoa(
  bai: readonly BaiTrongBan[],
  dong: ReadonlyArray<{ lessonStableId: string; status: string; completedAt: Date | null }>,
  cd: Pick<CaiDatHocTap, "khoaHoanThanhPhanTramBaiBatBuoc" | "thiCuoiKhoa">,
): Date | null {
  const td: TienDoBai = Object.fromEntries(dong.map((d) => [d.lessonStableId, d.status as TienDoBai[string]]));
  const tienDo = tinhTienDoKhoa(bai, td, cd);
  if (!tienDo.hoanThanh) return null;

  const mocXong = new Map(dong.filter((d) => d.status === "COMPLETED").map((d) => [d.lessonStableId, d.completedAt]));
  const mocBatBuoc: number[] = [];
  for (const b of bai) {
    if (b.hidden || !b.required || b.kind === "FINAL_EXAM" || td[b.stableId] !== "COMPLETED") continue;
    const luc = mocXong.get(b.stableId);
    if (!luc) return null;
    mocBatBuoc.push(luc.getTime());
  }
  const can = Math.ceil((cd.khoaHoanThanhPhanTramBaiBatBuoc * tienDo.tongBaiBatBuoc) / 100);
  if (can < 1 || mocBatBuoc.length < can) return null;
  mocBatBuoc.sort((a, b) => a - b);
  let moc = mocBatBuoc[can - 1]!;

  if (cd.thiCuoiKhoa.bat) {
    const thi = bai.find((b) => !b.hidden && b.kind === "FINAL_EXAM");
    const lucThi = thi ? mocXong.get(thi.stableId) : null;
    if (!lucThi) return null;
    moc = Math.max(moc, lucThi.getTime());
  }
  return new Date(moc);
}
