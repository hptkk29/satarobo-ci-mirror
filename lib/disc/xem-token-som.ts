/**
 * LẤY TOKEN HỒ SƠ KHỎI THANH ĐỊA CHỈ NGAY LÚC TẢI (client). Client-safe: không import gì từ máy chủ.
 *
 * `/disc/xem#<token>`: token bearer nằm ở FRAGMENT. Sentry (`instrumentation-client.ts`) chụp `location.href` vào MỌI sự kiện/transaction/Replay; nếu để fragment tới khi React
 * hydrate xong thì cửa sổ rò còn mở (và lúc lỗi mạng/429 trước đây còn GIỮ fragment để thử lại). Nên: `instrumentation-client.ts` gọi `giuTokenXemSom()` TRƯỚC `Sentry.init`
 * — đọc `location.hash` trên đường `/disc/xem`, cất token vào BIẾN TRONG BỘ NHỚ, rồi `history.replaceState` xoá fragment. Từ đó token chỉ còn trong biến; mọi lần thử lại dùng biến này.
 * Nếu hàm này chưa được gọi sớm (điều hướng SPA vào `/disc/xem#…`, hoặc không có instrumentation) thì thành phần trang gọi lại — idempotent.
 *
 * Không lưu token ở storage/cookie/window; chỉ module-scope. `quenTokenXem()` khi kết quả đã dứt khoát (hồ sơ mở được / liên kết không dùng được).
 */
const DUONG_TRANG = "/disc/xem";
const HINH_DANG_TOKEN = /^[A-Za-z0-9_.-]{20,200}$/;

let token: string | null = null;

type Vi = { pathname: string; search: string; hash: string };
type LichSu = {
  state: unknown;
  replaceState: (
    state: unknown,
    unused: string,
    url?: string | URL | null,
  ) => void;
};

/** Trên `/disc/xem` có fragment ⇒ cất token hợp lệ vào biến + XOÁ fragment (kể cả khi token hỏng hình dạng: không để rác trên URL). Nơi khác: không làm gì. */
export function giuTokenXemSom(
  vi: Vi = window.location,
  ls: LichSu = window.history,
): void {
  if (vi.pathname.replace(/\/+$/, "") !== DUONG_TRANG) return;
  if (!vi.hash || vi.hash === "#") return;
  const h = vi.hash.replace(/^#/, "");
  if (HINH_DANG_TOKEN.test(h)) token = h;
  try {
    ls.replaceState(ls.state, "", `${vi.pathname}${vi.search}`);
  } catch {
    /* trình duyệt chặn replaceState: token vẫn nằm trong biến */
  }
}

/** Token đang giữ trong bộ nhớ (hoặc null). */
export function layTokenXem(): string | null {
  return token;
}

export function quenTokenXem(): void {
  token = null;
}
