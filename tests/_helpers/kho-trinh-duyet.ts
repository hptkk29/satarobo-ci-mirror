/**
 * Thay `window.localStorage` bằng một vỏ bọc để SOI lời gọi `setItem` hoặc giả lập «máy không cho lưu».
 *
 * 🔴 ĐỪNG `vi.spyOn(window.localStorage, "setItem")`: trên `Storage` THẬT của jsdom (CI chạy Node 22) phép gán lên instance không thay
 * được phương thức — spy được gọi 0 lần và dữ liệu vẫn ghi. Ca «không ghi gì» khi đó XANH RỖNG, ca «ghi bị chặn» thì đỏ. Máy dev
 * Node mới không thấy vì `tests/setup.ts` thay kho hỏng của Node bằng object thường (đo 30/11/2026, `[SK-V2-03]` đỏ ở CI gương).
 * Tái hiện đúng môi trường CI ở máy: `NODE_OPTIONS=--no-experimental-webstorage pnpm exec vitest run <tệp>`.
 */
import { vi } from "vitest";

export function boKhoDeSoi(tuyChon: { chanGhi?: boolean; ten?: "localStorage" | "sessionStorage" } = {}) {
  const ten = tuyChon.ten ?? "localStorage";
  const that = window[ten];
  const moTaCu = Object.getOwnPropertyDescriptor(window, ten);
  const setItem = vi.fn((k: string, v: string) => {
    if (tuyChon.chanGhi) throw new DOMException("đầy", "QuotaExceededError");
    that.setItem(k, v);
  });
  Object.defineProperty(window, ten, {
    configurable: true,
    value: {
      get length() {
        return that.length;
      },
      clear: () => that.clear(),
      getItem: (k: string) => that.getItem(k),
      key: (i: number) => that.key(i),
      removeItem: (k: string) => that.removeItem(k),
      setItem,
    },
  });
  return {
    setItem,
    traLai: () => {
      if (moTaCu) Object.defineProperty(window, ten, moTaCu);
      else delete (window as unknown as Partial<Record<typeof ten, Storage>>)[ten];
    },
  };
}
