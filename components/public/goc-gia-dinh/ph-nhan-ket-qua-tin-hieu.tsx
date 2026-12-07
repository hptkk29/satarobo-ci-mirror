"use client";
/**
 * L5-B T1 — TÍN HIỆU DƯƠNG «phiên này đủ điều kiện nhận thư kết quả thật» (PH đã đăng nhập ∧ có email đã xác minh), do layout MÁY CHỦ phát (`ph-nhan-ket-qua-goc-gia-dinh.tsx`).
 * MẶC ĐỊNH `false` — kể cả lượt vẽ máy chủ, lượt hydrate, lỗi, khách: không có phát ⇒ trình duyệt KHÔNG được gửi đáp án/số đo của trẻ lên máy chủ.
 * (Đối xứng ngược với `useKhachChuaDangNhapGocGiaDinh`: cái đó mặc định `false` = «không mời»; cái này mặc định `false` = «không gửi dữ liệu».)
 * Chỉ là một dấu rỗng: không mang email, id hay dữ liệu người dùng.
 */
import { useLayoutEffect, useSyncExternalStore } from "react";

let dangGan = 0;
const nguoiNghe = new Set<() => void>();
const dangKy = (f: () => void) => {
  nguoiNghe.add(f);
  return () => void nguoiNghe.delete(f);
};
const bao = () => nguoiNghe.forEach((f) => f());

/** `true` CHỈ khi layout máy chủ đã phát dấu «PH đủ điều kiện nhận kết quả». */
export function usePhNhanDuocKetQuaQuaEmail(): boolean {
  return useSyncExternalStore(
    dangKy,
    () => dangGan > 0,
    () => false,
  );
}

export function DanhDauPhNhanDuocKetQua() {
  useLayoutEffect(() => {
    dangGan += 1;
    bao();
    return () => {
      dangGan -= 1;
      bao();
    };
  }, []);
  return <span data-ggd-ph-kq="" hidden />;
}
