/**
 * Yêu cầu GHI của biểu mẫu công khai có xuất phát từ CHÍNH TRANG của mình không (chống rửa đồng ý qua trang lạ — kiểm toán W13/F1, F3).
 * THUẦN, chỉ đọc header.
 *
 * «Của mình» = cùng nguồn gốc với chính yêu cầu, nên host nào app đang phục vụ (prod, test, preview, máy dev) đều đúng mà không cần
 * danh sách riêng phải nhớ cập nhật:
 *  - trình duyệt có gửi `Sec-Fetch-Site` (trình duyệt đặt, trang web không giả được) ⇒ chỉ nhận `same-origin`; `same-site` (subdomain
 *    anh em) cũng từ chối;
 *  - không có ⇒ so `Origin` với `Host` (hoặc phần tử CUỐI của `X-Forwarded-Host` — phần do proxy của mình nối);
 *  - thiếu cả hai ⇒ từ chối (fail-closed): trình duyệt luôn gửi `Origin` với POST bằng fetch.
 *
 * ⚠️ Đây là chống CSRF, KHÔNG phải xác thực chủ số: kẻ dùng script tự đặt header vẫn qua được. Muốn đóng nốt cần OTP/ZNS (Owner quyết).
 */
export type LyDoKhacNguon = "KHAC_NGUON_THEO_TRINH_DUYET" | "THIEU_ORIGIN" | "ORIGIN_KHONG_KHOP";

export function lyDoKhongCungNguon(h: Headers): LyDoKhacNguon | null {
  const sfs = h.get("sec-fetch-site");
  if (sfs) return sfs === "same-origin" ? null : "KHAC_NGUON_THEO_TRINH_DUYET";
  const origin = h.get("origin");
  if (!origin) return "THIEU_ORIGIN";
  let hostOrigin: string;
  try {
    hostOrigin = new URL(origin).host;
  } catch {
    return "ORIGIN_KHONG_KHOP"; // gồm chuỗi «null» của khung cách ly
  }
  const chuyenTiep = (h.get("x-forwarded-host") ?? "").split(",").at(-1)?.trim() ?? "";
  return hostOrigin !== "" && (hostOrigin === h.get("host") || hostOrigin === chuyenTiep) ? null : "ORIGIN_KHONG_KHOP";
}

/** `application/json` (được kèm tham số như `charset`). Ba kiểu «đơn giản» của form HTML không qua được ⇒ trang lạ buộc phải preflight. */
export function laNoiDungJson(h: Headers): boolean {
  return (h.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase() === "application/json";
}

/**
 * Cổng của route công khai CHỈ do giao diện của mình gọi. null = cho đi tiếp. Gọi sau phép kiểm cờ, TRƯỚC bộ đếm tần suất và trước khi
 * đọc thân yêu cầu (yêu cầu bị từ chối không đốt lượt của nạn nhân). Lý do vào log (không dữ liệu cá nhân) để còn lần ra khi chặn nhầm.
 */
export function chanYeuCauNgoaiTrang(h: Headers, nhanLog: string): { status: 415 | 403 } | null {
  const lyDo = !laNoiDungJson(h) ? "KHONG_PHAI_JSON" : lyDoKhongCungNguon(h);
  if (!lyDo) return null;
  console.warn(`[${nhanLog}] từ chối yêu cầu: ${lyDo}`);
  return { status: lyDo === "KHONG_PHAI_JSON" ? 415 : 403 };
}
