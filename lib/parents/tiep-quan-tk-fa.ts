/**
 * FA W4 F6 — CHỦ SỐ THẬT lấy lại tài khoản gia đình bị người khác «chiếm tên đăng nhập» bằng SĐT của họ.
 *
 * Bối cảnh: luồng gia đình tạo `User(phone = SĐT người gõ)` chỉ bằng bằng chứng EMAIL; `phoneVerifiedAt` để NULL. Nếu người gõ không phải chủ số, chủ số thật
 * vào «Quên mật khẩu» bằng SĐT, nhận mã ZALO (bằng chứng giữ số). Khi ĐÃ CÓ bằng chứng Zalo tới đúng số đó, lượt đặt lại mật khẩu này đồng thời:
 *   · set `phoneVerifiedAt` (số này nay đã được chứng minh);
 *   · XOÁ `email` + `emailVerified` (email là của người chiếm, không còn đáng tin trên tài khoản của chủ số);
 *   · `tokenVersion + 1` (đã có sẵn ở đường đặt lại: đuổi mọi phiên cũ).
 * CHỈ áp cho: tài khoản có dấu FA ∧ `phoneVerifiedAt` NULL ∧ kênh là SĐT ∧ bằng chứng Zalo. Kênh email / mã đến từ email dự phòng / quầy ⇒ KHÔNG tiếp quản.
 * KHÔNG đặt trong `/portal/xac-minh-sdt` (đang đăng nhập = chưa chứng minh ai đang ngồi máy).
 */
export function canTiepQuanTkFa(p: { coDauFa: boolean; phoneVerifiedAt: Date | null; kenhLaSdt: boolean; coBangChungZalo: boolean }): boolean {
  return p.coDauFa && p.phoneVerifiedAt === null && p.kenhLaSdt && p.coBangChungZalo;
}

/** Phần dữ liệu cộng thêm vào `user.update` khi tiếp quản. */
export function duLieuTiepQuan(now: Date): { phoneVerifiedAt: Date; email: null; emailVerified: null } {
  return { phoneVerifiedAt: now, email: null, emailVerified: null };
}
