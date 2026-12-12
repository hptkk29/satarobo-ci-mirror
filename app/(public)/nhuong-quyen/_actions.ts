"use server";

/**
 * Form «Nhận hồ sơ hợp tác» /nhuong-quyen → hồ sơ đối tác nhượng quyền (Owner 10/12/2026: TÁCH khỏi /api/leads — không tạo Lead tuyển sinh).
 * Cửa CÔNG KHAI (khách ẩn danh) ⇒ không auth; chống lạm dụng = honeypot + thời gian trên trang + trần theo IP + eventId (lib/doi-tac-nhuong-quyen/tiep-nhan.ts).
 * Phản hồi chỉ `{ ok }` — không cho biết SĐT đã có hồ sơ hay chưa.
 * Trang /nhuong-quyen CHƯA công khai (cờ route V3): cờ tắt ⇒ cửa ghi này cũng ĐÓNG — kiểm ở `tiepNhanHoSoNhuongQuyen` (lib), vì luật ADR-PS-03 §4.3
 * chỉ cho đọc cờ route trong page.tsx ở `app/`.
 */
import { getRequestMetadata } from "@/lib/audit/headers";
import { tiepNhanHoSoNhuongQuyen, type KetQuaTiepNhan } from "@/lib/doi-tac-nhuong-quyen/tiep-nhan";

export async function guiHoSoNhuongQuyenAction(input: unknown): Promise<KetQuaTiepNhan> {
  const { ip } = await getRequestMetadata();
  try {
    return (await tiepNhanHoSoNhuongQuyen(input, ip ?? null)).ketQua;
  } catch {
    return { ok: false, error: "Hệ thống đang bận — vui lòng thử lại sau ít phút hoặc gọi hotline." };
  }
}
