"use client";

import Link from "next/link";
import { DUONG_TAO_TAI_KHOAN_GIA_DINH } from "@/lib/parents/cap-tai-khoan-thong-bao";
import { useKhachChuaDangNhapGocGiaDinh, useTrangGocGiaDinhV2 } from "./tin-hieu-v2";

/**
 * FA2 W1 — lời mời nhỏ «Tạo tài khoản gia đình» ở màn kết quả DISC / Sức khỏe / Tủ sách.
 * Hiện CHỈ KHI: trang đang ở khu Góc gia đình V2 (cờ bật) ∧ khách CHƯA đăng nhập (hai tín hiệu do layout máy chủ phát). Thiếu một ⇒ không vẽ gì.
 * Liên kết KHÔNG mang SĐT/email/kết quả nào trên URL — phụ huynh gõ lại SĐT và email ở trang tạo tài khoản (giới hạn đã được chấp thuận).
 */
export function TaoTaiKhoanCta() {
  const v2 = useTrangGocGiaDinhV2();
  const khach = useKhachChuaDangNhapGocGiaDinh();
  if (!v2 || !khach) return null;
  return (
    <aside data-testid="tao-tk-cta" className="mx-auto my-6 w-full max-w-xl rounded-lg border p-4 text-center">
      <p className="font-semibold">Lưu quà và hồ sơ của cả nhà</p>
      <p className="mt-1 text-sm text-muted-foreground break-words">Tạo tài khoản gia đình bằng số điện thoại và email để mở lại kho quà bất cứ lúc nào.</p>
      <Link href={DUONG_TAO_TAI_KHOAN_GIA_DINH} className="mt-3 inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
        Tạo tài khoản gia đình
      </Link>
    </aside>
  );
}
