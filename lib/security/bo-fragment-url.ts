/**
 * BỎ PHẦN `#fragment` KHỎI MỌI URL trong một sự kiện/span/bản ghi Replay trước khi rời trình duyệt sang Sentry. THUẦN, client-safe, không phụ thuộc gì.
 *
 * Vì sao (W6 02/12): hồ sơ DISC mở bằng `/disc/xem#<token>` (token bearer ở FRAGMENT). SDK trình duyệt của Sentry gắn `request.url = location.href` (và `url.full`
 * ở span pageload/navigation) cho MỌI sự kiện — kể cả transaction — nên fragment đi theo. `cheBiMat`/`cheSauBiMat` che `#token` bằng mẫu chữ; hàm này là lớp thứ hai,
 * KHÔNG phụ thuộc mẫu: bỏ cả đuôi `#…` của mọi chuỗi trông như URL/đường dẫn (`https://…#x`, `/path#x`, `GET /path#x`). Chuỗi không phải URL (câu thông báo, nhãn «Mục #1») giữ nguyên.
 *
 * Không đổi cấu trúc: trả CHÍNH đối tượng vào (sửa tại chỗ, như `locSuKienSentry`); chống vòng tham chiếu; trần độ sâu — sâu hơn thì GIỮ NGUYÊN nhánh đó
 * (khác bộ che theo mẫu: ở đây không có gì để «fail closed» ngoài URL, và bộ che mẫu vẫn chạy sau).
 */
const MAU_URL_CO_FRAGMENT = /^(?:[A-Z]{3,7}\s+)?(?:https?:\/\/|\/)[^\s#]*#/;
const DO_SAU_TOI_DA = 24;

/** Bỏ `#…` nếu chuỗi trông như URL/đường dẫn (có thể có tiền tố phương thức HTTP); ngược lại trả nguyên. */
export function boFragmentChuoi(s: string): string {
  if (!s.includes("#") || !MAU_URL_CO_FRAGMENT.test(s)) return s;
  return s.slice(0, s.indexOf("#"));
}

function di(x: unknown, doSau: number, daQua: WeakSet<object>): unknown {
  if (typeof x === "string") return boFragmentChuoi(x);
  if (x === null || typeof x !== "object" || x instanceof Date) return x;
  if (doSau >= DO_SAU_TOI_DA || daQua.has(x)) return x;
  daQua.add(x);
  if (Array.isArray(x)) {
    for (let i = 0; i < x.length; i++) x[i] = di(x[i], doSau + 1, daQua);
    return x;
  }
  const o = x as Record<string, unknown>;
  for (const k of Object.keys(o)) {
    let v: unknown;
    try {
      v = o[k];
    } catch {
      continue; // getter ném: bỏ qua
    }
    const moi = di(v, doSau + 1, daQua);
    if (moi !== v) {
      try {
        o[k] = moi;
      } catch {
        /* thuộc tính chỉ-đọc: bỏ qua */
      }
    }
  }
  return x;
}

/** Sự kiện Sentry (error/transaction), span (`beforeSendSpan`), bản ghi Replay (`beforeAddRecordingEvent`): bỏ `#…` của mọi URL trong đó. */
export function boFragmentTrongSuKien<T>(x: T): T {
  return di(x, 0, new WeakSet()) as T;
}
