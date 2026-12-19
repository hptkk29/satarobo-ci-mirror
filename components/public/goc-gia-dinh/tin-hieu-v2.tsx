"use client";
/**
 * TÍN HIỆU «đang đứng ở trang Góc gia đình bản V2» — nguồn DUY NHẤT để thành phần DÙNG CHUNG trong layout (cụm nút nổi, popup mời học,
 * fx.js, lối «Mở quà đã nhận» trong menu) biết cờ V2.
 *
 * 🔴 Vì sao không truyền cờ từ layout `(public)`: layout của trang TĨNH bị nướng cờ lúc BUILD (nhiều trang không bao giờ dựng lại) và
 * được GIỮ NGUYÊN khi khách chuyển trang trong trình duyệt ⇒ vào từ `/ve-chung-toi` rồi sang `/suc-khoe` là popup mời học đè lên trang.
 * Layout của bốn khu Góc gia đình thì luôn động, đọc cờ lúc CHẠY và gắn `<DanhDauGocGiaDinhV2 />` (`khung-trang.tsx`).
 * Cờ tắt thì không khu nào gắn ⇒ mọi thành phần dùng chung chạy y như cũ.
 *
 * Hai lớp: dấu `data-ggd-v2` nằm sẵn trong HTML máy chủ (CSS ở `pub-design/phan-bo-sung.css` ẩn nút nổi ngay lượt vẽ đầu, chưa cần JS);
 * kho đếm bên dưới cho phần JavaScript (không vẽ nút nổi, huỷ hẹn giờ popup).
 */
import { useLayoutEffect, useSyncExternalStore } from "react";

type CuaSoFx = Window & { __noBoot?: boolean };

let dangGan = 0;
const nguoiNghe = new Set<() => void>();
const bao = () => nguoiNghe.forEach((f) => f());
const dangKy = (f: () => void) => {
  nguoiNghe.add(f);
  return () => void nguoiNghe.delete(f);
};

/** `true` khi đang có trang Góc gia đình V2 trên màn. Lượt vẽ máy chủ và lượt hydrate luôn `false` (HTML khớp). */
export function useTrangGocGiaDinhV2(): boolean {
  return useSyncExternalStore(
    dangKy,
    () => dangGan > 0,
    () => false,
  );
}

// FA2-W1 — tín hiệu thứ hai «khách CHƯA đăng nhập» (do layout máy chủ phát, xem `khach-goc-gia-dinh.tsx`): CTA «Tạo tài khoản gia đình» chỉ hiện khi có cả hai.
// Không có phát ⇒ luôn `false` (mặc định an toàn: không hiện CTA, kể cả lượt vẽ máy chủ / hydrate).
let dangGanKhach = 0;
const nguoiNgheKhach = new Set<() => void>();
const dangKyKhach = (f: () => void) => {
  nguoiNgheKhach.add(f);
  return () => void nguoiNgheKhach.delete(f);
};
const baoKhach = () => nguoiNgheKhach.forEach((f) => f());

/** `true` khi layout máy chủ báo «đang ở khu V2 ∧ chưa đăng nhập». */
export function useKhachChuaDangNhapGocGiaDinh(): boolean {
  return useSyncExternalStore(
    dangKyKhach,
    () => dangGanKhach > 0,
    () => false,
  );
}

export function DanhDauKhachChuaDangNhap() {
  useLayoutEffect(() => {
    dangGanKhach += 1;
    baoKhach();
    return () => {
      dangGanKhach -= 1;
      baoKhach();
    };
  }, []);
  return <span data-ggd-khach="" hidden />;
}

export function DanhDauGocGiaDinhV2() {
  useLayoutEffect(() => {
    dangGan += 1;
    // fx.js xét cờ này MỘT lần lúc chạy: không phủ dải quét chuyển trang lên công cụ / kết quả / phiếu.
    (window as CuaSoFx).__noBoot = true;
    bao();
    return () => {
      dangGan -= 1;
      if (dangGan === 0) delete (window as CuaSoFx).__noBoot;
      bao();
    };
  }, []);
  return <span data-ggd-v2="" hidden />;
}
