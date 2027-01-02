/**
 * Tên trường «Ghi nhớ đăng nhập» dùng chung cho biểu mẫu (client), POST thuần `/api/dang-nhap` và `authorize` — KHÔNG import gì phía server
 * (biểu mẫu là "use client"). Logic cookie / băm ở `lib/auth/phien-tam.ts`.
 */
/** Biểu mẫu có ô «Ghi nhớ» thì gửi kèm `coChonGhiNho=1` (ô bỏ tích không được trình duyệt gửi đi ⇒ cần cờ này để phân biệt với biểu mẫu cũ). */
export const TRUONG_CO_CHON = "coChonGhiNho";
export const TRUONG_GHI_NHO = "ghiNho";

/** Có đòi phiên tạm không — CHỈ khi biểu mẫu có ô và ô bỏ tích. Vắng cờ (biểu mẫu V2, client cũ) ⇒ ghi nhớ như cũ. */
export function laPhienTam(credentials: Partial<Record<string, unknown>> | undefined): boolean {
  return credentials?.[TRUONG_CO_CHON] === "1" && credentials?.[TRUONG_GHI_NHO] !== "1";
}
