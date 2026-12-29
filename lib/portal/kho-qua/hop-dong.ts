/**
 * HỢP ĐỒNG KHO QUÀ CỔNG PHỤ HUYNH (`/portal/qua-tang`) — HF6 W5 (Owner P0 02/12, §2). THUẦN: client + server cùng import.
 *
 * ── Kho quà là gì ──────────────────────────────────────────────────────────────────────────────────────────────────────────
 *  - Danh mục = ĐÚNG catalog công khai `lib/goc-gia-dinh/qua/catalog.ts` (15 món: DISC 5 · Sức khỏe 5 · Tủ sách 5). KHÔNG thêm quà ở đây.
 *  - `/portal/qua-tang` liệt kê đủ món, nhóm theo bộ. `/portal/qua-tang/<nguon>/<mon>` = trang chi tiết: XEM + TẢI đúng quyền.
 *  - Quyền theo BỘ (không theo món): bộ `nguon` được cấp ⇔ thẻ `sr_qua` hợp lệ trên máy này CÓ bộ đó, HOẶC lead mang SĐT ĐÃ XÁC MINH (OTP)
 *    của tài khoản có bộ đó trong `Lead.familyGifts`. Máy chủ tính (`lib/portal/kho-qua/quyen.ts`); component KHÔNG tự đọc cookie/DB.
 *
 * ── Cách MỖI BỘ QUÀ cắm màn hình vào kho (W1 = disc · W2 = suc-khoe · W3 = tu-sach) ─────────────────────────────────────────────
 *  1. MÀN XEM: sửa ĐÚNG tệp của bộ mình — `components/portal/kho-qua/bo/<nguon>.tsx` — thêm `{ "<id món>": ComponentCuaMon }` vào map.
 *     Component có kiểu `RendererMonQuaCong` (props `PropsMonQuaCong` bên dưới), được dựng BÊN TRONG layout Cổng PH (không header/footer
 *     của Public Site, không `KhoiMoTrongCong`). Component có thể là client component: props chỉ là dữ liệu tuần tự hoá được (không hàm).
 *     QUYỀN đến qua props — component KHÔNG tự tính quyền và KHÔNG đọc cookie `sr_qua`/`sr_disc_*`. Dữ liệu RIÊNG của gia đình (vd hồ sơ
 *     DISC cho «Hồ sơ Robot») chỉ được đọc trong server component qua reader ĐÃ có cổng phiên/ownership (vd `lib/disc/portal-doc.ts`,
 *     `userId` từ `auth()`), không bao giờ theo SĐT/phoneKey/URL.
 *     Món CHƯA đăng ký ⇒ kho dùng tạm renderer công khai `RENDERER_QUA[nguon][id]` (chỉ xem, không tải) — TRỪ các món trong
 *     `MON_CAN_MAN_CONG` (renderer công khai không dùng được trong cổng, vd khối «Mở trong Cổng PH» vòng lại): món đó hiện «đang chuyển vào
 *     cổng» cho tới khi bộ đăng ký màn riêng (màn cổng luôn thắng; id còn trong danh sách sau khi đăng ký là vô hại, xoá khi tiện).
 *  2. TẢI: sửa ĐÚNG tệp `lib/portal/kho-qua/tai/<nguon>.ts` — thêm `{ "<id món>": NguonTaiMon }`. Route tải DUY NHẤT
 *     `GET /api/portal/qua-tang/tai/<nguon>/<mon>/<tep>` đã làm `auth()` + vai PARENT + quyền bộ + kiểm tên tệp TRƯỚC khi gọi `phucVu`;
 *     `phucVu` chỉ việc trả nội dung (hoặc `null` ⇒ 404). Không tạo URL công khai đoán được, không link bucket trần, không bucket hoá đơn.
 *     Nút tải trong component: `<a href={duongTaiKho(quyen.duongTaiGoc, "<tep>")}>` — CHỈ khi `quyen.tai === true`.
 *  3. In (A4/thước 10 cm…): in ngay trên trang chi tiết (`window.print()` + khối `ggd-trang-in`), trang đã nằm sau cổng quyền.
 *  Không sửa tệp của bộ khác, không sửa `registry.ts`/route/tệp này — cần đổi hợp đồng ⇒ nhắn W5/Coordinator.
 */
import type { ComponentType } from "react";
import type { LoaiMonQua, MonQua, NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { NGUON_QUA } from "@/lib/goc-gia-dinh/hop-dong";

export const DUONG_KHO_QUA = "/portal/qua-tang";
export const duongMonKho = (nguon: NguonQua, id: string): string => `${DUONG_KHO_QUA}/${nguon}/${encodeURIComponent(id)}`;

/** Gốc route tải của MỘT món (chưa có tên tệp). */
export const duongTaiGocKho = (nguon: NguonQua, id: string): string => `/api/portal/qua-tang/tai/${nguon}/${encodeURIComponent(id)}`;

/** Tên tệp hợp lệ trong URL tải: chữ thường/số/gạch, tuỳ chọn một đuôi. Không `/`, không `..`, không `%`. */
export const TEP_TAI_HOP_LE = /^[a-z0-9][a-z0-9-]{0,62}(\.[a-z0-9]{2,5})?$/;
export const laTenTepHopLe = (tep: string): boolean => TEP_TAI_HOP_LE.test(tep);

/** URL tải một tệp của món. Ném nếu tên tệp sai khuôn (lỗi lập trình, không phải lỗi người dùng). */
export function duongTaiKho(duongTaiGoc: string, tep: string): string {
  if (!laTenTepHopLe(tep)) throw new Error("kho-qua: ten tep tai khong hop le");
  return `${duongTaiGoc}/${tep}`;
}

/** Quyền của người đang xem với MỘT món. Component chỉ được dựng khi `xem === true` (trang chi tiết đã chặn trước). */
export type QuyenMonQua = {
  xem: true;
  /** Có route tải cho món này VÀ người xem có quyền bộ ⇒ hiện nút tải. */
  tai: boolean;
  /** `null` khi `tai === false`. Dùng với `duongTaiKho`. */
  duongTaiGoc: string | null;
};

export type PropsMonQuaCong = { nguon: NguonQua; mon: MonQua; quyen: QuyenMonQua };

/** Component màn xem của một món trong kho (props tuần tự hoá được ⇒ dùng được cả client component). */
export type RendererMonQuaCong = ComponentType<PropsMonQuaCong>;

/**
 * Kết quả tải. `noi-dung`: route trả byte với `Content-Disposition: attachment` + `Cache-Control: private, no-store`.
 * `chuyen-huong`: URL ký sẵn NGẮN HẠN (≤ 5 phút, ép tải) của kho riêng tư hiện có (vd R2 như `lib/tu-sach/tai.ts`) — route 302 tới đó;
 * KHÔNG trả link bucket công khai/vĩnh viễn, KHÔNG bucket hoá đơn.
 */
export type TepTai =
  | { loai?: "noi-dung"; duLieu: Uint8Array | ReadableStream<Uint8Array>; contentType: string; tenTai: string }
  | { loai: "chuyen-huong"; url: string };

/** Chỉ nhận URL ký https (không `javascript:`/http/đường tương đối) cho nhánh chuyển hướng. */
export function laUrlTaiKyHopLe(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.username === "" && u.password === "";
  } catch {
    return false;
  }
}

/**
 * Nguồn tải của MỘT món (phía máy chủ). `tep` = danh sách tên tệp cho phép (whitelist; route 404 tên ngoài danh sách TRƯỚC khi gọi `phucVu`).
 * `phucVu` chạy SAU cổng quyền; trả `null` ⇒ 404. Không log PII/token.
 */
export type NguonTaiMon = { tep: readonly string[]; phucVu: (tep: string) => Promise<TepTai | null> };

/**
 * Món có renderer công khai KHÔNG dùng được trong cổng: `hinh-nen`/`the-suu-tam` vẽ khối «Mở trong Cổng PH» (vòng lại); `ho-so-robot` công khai chỉ
 * là tóm tắt chung + lối «làm khảo sát nhận qua email» (cổng phải hiện hồ sơ của gia đình). Màn cổng đã đăng ký luôn thắng danh sách này.
 * Khoá = `<nguon>/<id>`.
 */
export const MON_CAN_MAN_CONG: readonly string[] = ["disc/ho-so-robot", "disc/hinh-nen", "disc/the-suu-tam"];

// ── Quyền ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Nguồn của quyền một bộ: thẻ `sr_qua` trên máy này / tài khoản (lead cùng SĐT đã xác minh). */
export type NguonQuyen = "the-qua" | "tai-khoan";

export type QuyenKhoQua = {
  /** Bộ được cấp, theo thứ tự `NGUON_QUA`, đã lọc cờ tính năng + bộ còn món. */
  duocCap: readonly NguonQua[];
  /** Tài khoản có SĐT đã xác minh OTP (điều kiện để quà theo SĐT đồng bộ vào tài khoản). */
  daXacMinhSdt: boolean;
};

/** Route «Xác minh SĐT để nhận quà» trong Cổng (W4 HF6 @973c8625d), gác `isXacMinhSdtQuaEnabled()` = GOC_GIA_DINH_V2_ENABLED ∧ (DISC ∨ Sức khỏe ∨ Tủ sách) — xem `lib/flags.ts`. */
export const DUONG_XAC_MINH_SDT = "/portal/xac-minh-sdt";

/**
 * Link xác minh SĐT, quay về `veLai` (đường trong `/portal`) sau khi xong. `coBat = false` (cờ route tắt) ⇒ `null`: chỉ hiện chữ, KHÔNG link chết.
 * `veLai` ngoài `/portal` ⇒ về kho (route W4 cũng chỉ nhận đích trong `/portal`).
 */
export function duongXacMinhSdt(coBat: boolean, veLai: string = DUONG_KHO_QUA): string | null {
  if (!coBat) return null;
  const dich = veLai === "/portal" || veLai.startsWith("/portal/") ? veLai : DUONG_KHO_QUA;
  return `${DUONG_XAC_MINH_SDT}?callbackUrl=${encodeURIComponent(dich)}`;
}

export const QUYEN_TRONG: QuyenKhoQua = { duocCap: [], daXacMinhSdt: false };

/** `Lead.familyGifts` (chuỗi tự do trong DB) ⇒ mã bộ hợp lệ, bỏ rác. */
export function nguonTuFamilyGifts(raw: readonly string[] | null | undefined): NguonQua[] {
  const co = new Set(raw ?? []);
  return NGUON_QUA.filter((n) => co.has(n));
}

/**
 * Gộp quyền (THUẦN). Hợp của ba nguồn — PH đã nhận quà ở máy này, theo SĐT hoặc vào tài khoản KHÔNG bao giờ mất quyền vì nguồn kia trống.
 * Bộ tắt cờ / không còn món (quản trị gỡ hết) ⇒ loại.
 */
export function gopQuyenKhoQua(p: {
  theQua: readonly NguonQua[];
  taiKhoan: readonly NguonQua[];
  /** Ghi thẳng cho tài khoản (`FamilyGiftEntitlement`). */
  daCap: readonly NguonQua[];
  dangMo: (nguon: NguonQua) => boolean;
}): NguonQua[] {
  const co = new Set<NguonQua>([...p.theQua, ...p.taiKhoan, ...p.daCap]);
  return NGUON_QUA.filter((n) => co.has(n) && p.dangMo(n));
}

/** Quyền của một món từ quyền kho (THUẦN). */
export function quyenMon(quyen: QuyenKhoQua, nguon: NguonQua, id: string, coNguonTai: boolean): QuyenMonQua | null {
  if (!quyen.duocCap.includes(nguon)) return null;
  return coNguonTai ? { xem: true, tai: true, duongTaiGoc: duongTaiGocKho(nguon, id) } : { xem: true, tai: false, duongTaiGoc: null };
}

// ── Dữ liệu màn danh sách ────────────────────────────────────────────────────────────────────────────────────────────

export type MonTrongKho = { id: string; ten: string; moTa: string; loai: LoaiMonQua; quyMo: string; href: string };
export type BoTrongKho = {
  nguon: NguonQua;
  ten: string;
  moTa: string;
  duocCap: boolean;
  mon: readonly MonTrongKho[];
  /** Chưa được cấp: đường tới phiếu nhận quà ĐANG MỞ (null ⇒ lời mời đang tắt: chỉ hiện chữ, không link tới màn không có quà). */
  duongNhan: string | null;
};
