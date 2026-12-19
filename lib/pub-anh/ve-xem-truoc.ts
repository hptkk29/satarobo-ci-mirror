import "server-only";
import { getSigningSecret } from "@/lib/security/signing-key";
import { docVe } from "./nhap-thuan";

/**
 * Vé XEM TRƯỚC còn hiệu lực = đúng chữ ký + còn hạn + NGƯỜI PHÁT còn sống trong DB (không khoá, không xoá mềm, tokenVersion
 * khớp lúc phát) — Owner 05/12 mục 4: tài khoản bị khoá giữa phiên thì cookie/vé đã phát cũng phải chết ngay.
 * Chỉ hỏi theo userId trong vé (KHÔNG đọc phiên đăng nhập: trên PROD trang công khai khác host, không có cookie admin).
 * Thứ tự: chữ ký trước (rẻ, chặn vé giả trước khi chạm DB) → DB. Thiếu khoá ký / lỗi DB ⇒ 0 (fail-closed).
 * Trả số giây còn lại (>0) hoặc 0.
 *
 * `checkSessionLiveness` nạp ĐỘNG, chỉ khi vé đã qua chữ ký: tệp này nằm trên đường dựng MỌI trang công khai (PubRoot →
 * `dangXemTruocAnh`), còn `lib/auth/live-session` kéo theo `@/lib/auth` (next-auth) — trang thường không cần nạp nó.
 * Vẫn MỘT nguồn luật «phiên sống» (không chép lại câu so isActive/deletedAt/tokenVersion).
 */
export async function veXemTruocConHieuLuc(ve: string | null | undefined, bayGioMs: number = Date.now()): Promise<number> {
  try {
    const v = docVe(ve, getSigningSecret(), bayGioMs);
    if (!v) return 0;
    const { checkSessionLiveness } = await import("@/lib/auth/live-session");
    const song = await checkSessionLiveness(v.uid, v.tv);
    return song.live ? v.con : 0;
  } catch {
    return 0;
  }
}
