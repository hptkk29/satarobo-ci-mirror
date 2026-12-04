import "server-only";
/**
 * PQN-04 — cổng PIN PHÍA MÁY CHỦ cho mọi đường ĐỌC/GHI sổ DISC gia đình đi qua «Hồ sơ gia đình» (FA W5).
 * Dùng `kiemQuyen` của mo-khoa (một nguồn): cờ `DISC_PIN_ENFORCE_ENABLED` tắt ⇒ cho qua; sổ chưa có / chưa đặt PIN ⇒ cho qua; sổ ĐÃ có PIN ⇒ cần phiên mở khoá còn hiệu lực + đủ phạm vi.
 * Lỗi bất kỳ ⇒ TỪ CHỐI (fail-closed). Token mở khoá đọc từ cookie HttpOnly (cùng nguồn với cổng /portal/disc).
 */
import { docTokenMoKhoaWeb } from "@/app/(portal)/portal/disc/_lib/phien-disc";
import { kiemQuyen } from "@/lib/disc/so-gia-dinh/mo-khoa";

export async function choPhepSoGiaDinh(userId: string, phamVi: "DOC" | "GHI"): Promise<boolean> {
  try {
    const k = await kiemQuyen({ userId, kenh: "WEB", phienDangNhapId: null, tokenWeb: await docTokenMoKhoaWeb(), hocSinhId: null }, { phamVi });
    return k.ok;
  } catch {
    return false;
  }
}
