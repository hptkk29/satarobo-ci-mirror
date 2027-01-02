// Hẹn giờ popup đặt buổi học thử. Gốc artifact (Main.dc.html): `schedulePopup(20000)`; `closePopup → schedulePopup(60000)`.
// [Owner 18/12/2026] giãn nhịp hiện lại: đóng lần 1 và lần 2 ⇒ 2 phút sau hiện lại; từ lần đóng thứ 3 trở đi ⇒ 5 phút mỗi lần.
// Lần hiện ĐẦU giữ 20 giây. Đã gửi form thì không hiện nữa. Tách thuần để test bằng đồng hồ giả.

/** Lần đầu: hiện sau 20 giây kể từ lúc vào trang. */
export const POPUP_LAN_DAU_MS = 20_000;
/** Đóng rồi (nút ×, "Để sau", bấm nền, Esc) — hai lần đầu: 2 phút sau hiện lại. */
export const POPUP_SAU_KHI_DONG_MS = 2 * 60_000;
/** Từ lần đóng thứ (SO_LAN_DONG_NHIP_NGAN + 1) trở đi: 5 phút mỗi lần. */
export const POPUP_SAU_KHI_DONG_NHIEU_MS = 5 * 60_000;
/** Số lần đóng còn dùng nhịp 2 phút. */
export const SO_LAN_DONG_NHIP_NGAN = 2;
/** Đã GỬI form (ở bất kỳ nơi nào của popup) thì không hiện nữa — lưu localStorage. */
export const POPUP_DA_GUI_KEY = "satarobo-popup-hoc-thu-da-gui";

type KhoLuu = Pick<Storage, "getItem" | "setItem">;

export function docDaGui(kho: KhoLuu | null | undefined): boolean {
  try {
    return kho?.getItem(POPUP_DA_GUI_KEY) === "1";
  } catch {
    return false;
  }
}

export function ghiDaGui(kho: KhoLuu | null | undefined): void {
  try {
    kho?.setItem(POPUP_DA_GUI_KEY, "1");
  } catch {
    /* chế độ riêng tư: lần sau popup có thể hiện lại, chấp nhận */
  }
}

/** Số lần đã đóng popup trong THẺ trình duyệt này (sessionStorage) — tải lại trang không đưa nhịp về đầu. Chỉ một con số, không PII. */
export const POPUP_SO_LAN_DONG_KEY = "satarobo-popup-hoc-thu-so-lan-dong";

export function docSoLanDong(kho: KhoLuu | null | undefined): number {
  try {
    const n = Number(kho?.getItem(POPUP_SO_LAN_DONG_KEY));
    return Number.isInteger(n) && n > 0 ? Math.min(n, 1000) : 0;
  } catch {
    return 0;
  }
}

export function ghiSoLanDong(kho: KhoLuu | null | undefined, n: number): void {
  try {
    kho?.setItem(POPUP_SO_LAN_DONG_KEY, String(n));
  } catch {
    /* chế độ riêng tư: nhịp chỉ còn trong trang */
  }
}

/**
 * Độ trễ tới lần hiện kế tiếp; `null` = không hẹn nữa (đã gửi).
 * `soLanDong` = số lần khách đã ĐÓNG popup tính tới lúc này (gồm cả lần vừa đóng). BẮT BUỘC để mọi chỗ gọi tự khai.
 * Vào trang khi CHƯA đóng lần nào ⇒ 20 giây; đã đóng rồi (tải lại / quay lại từ trang làm việc) ⇒ theo nhịp đóng, không bật lại sau 20 giây.
 */
export function doTreKeTiep(luc: "vao-trang" | "dong", daGui: boolean, soLanDong: number): number | null {
  if (daGui) return null;
  if (luc === "vao-trang" && soLanDong <= 0) return POPUP_LAN_DAU_MS;
  return soLanDong > SO_LAN_DONG_NHIP_NGAN ? POPUP_SAU_KHI_DONG_NHIEU_MS : POPUP_SAU_KHI_DONG_MS;
}
