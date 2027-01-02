// FA2 W3b (F2) — route phản hồi ĐƯỢC CDN lưu công khai (`Cache-Control: public, s-maxage`) thì KHÔNG được kèm `Set-Cookie`.
//
// Đo (TEST 03/12): `GET /api/tu-sach/trang/2/3` ⇒ `302` + `Cache-Control: public, max-age=3600, s-maxage=86400` + `Set-Cookie: __Host-authjs.csrf-token…` + `__Secure-authjs.callback-url…`.
// Nguồn: `proxy.ts` bọc handler bằng Auth.js `auth()` — nó NỐI cookie csrf/callback (người ẩn danh) và cookie PHIÊN (người đã đăng nhập, xem cookie-phien-nen.ts) vào MỌI phản hồi đi
// qua proxy, kể cả 302/404 của route tĩnh. Route đọc thử không đặt cookie nào; cookie là của NGƯỜI GỬI yêu cầu ⇒ nếu CDN (Cloudflare «Cache Everything») giữ nguyên cả Set-Cookie
// thì người sau nhận cookie của người trước (lẫn phiên). Cách chữa: lột MỌI Set-Cookie khỏi đúng các route này ở vỏ `proxy()`. Phiên vẫn trượt hạn ở mỗi lần tải trang.
//
// Chỉ liệt kê route CÔNG KHAI ĐỒNG NHẤT cho mọi người (cùng phản hồi cho mọi người gửi). KHÔNG thêm route có phản hồi theo người (trang khoá, tải về, /api/auth/*).
// Hàm thuần — test ở `tuyen-khong-dat-cookie.test.ts`.

const TUYEN_KHONG_DAT_COOKIE: readonly RegExp[] = [
  // Ảnh trang ebook: 302 tới ảnh R2 công khai (trang đọc thử). Trang khoá trả 401/200 riêng nhưng cùng đường dẫn ⇒ cũng không cần cookie từ proxy.
  /^\/api\/tu-sach\/trang\/\d{1,3}\/\d{1,4}$/,
];

/** Đường này có phải route phản hồi-công-khai mà proxy KHÔNG được gắn `Set-Cookie` không? */
export function laTuyenKhongDatCookie(pathname: string): boolean {
  return typeof pathname === "string" && TUYEN_KHONG_DAT_COOKIE.some((re) => re.test(pathname));
}
